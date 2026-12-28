import {
    Color,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    PointLight,
    Scene,
    WebGLRenderer,
    type WebGLRenderTarget,
} from "three";
import { GlassPane, type GlassLook } from "./pane";
import { connectPanes, roomLight, type GlassPaneOptions } from "./registry";
import { Room, type Theme } from "./room";
import { connectTable, table } from "@/worlds/state";
import type { Table } from "@/worlds/table";
import { isArrived } from "@/boot/boot";

// The WebGL stage: the room, the panes in front of it, and the light. The
// camera is set so that the plane z = 0 lines up with the page, one unit to
// one CSS pixel, which is what lets a mesh sit exactly under a DOM element.

const CAMERA_DISTANCE = 1400;
/** Distance between panes in a stack. */
const STACK_GAP = 14;
const ROOM_DEPTH = 420;
/** Radius of the frosting, in CSS px. */
const FROST_BLUR = 34;
const MAX_TILT = 0.016;
/** Ceiling on drawn pixels, so 4K screens do not melt integrated graphics. */
const MAX_PIXELS = 2560 * 1440;

interface ThemeLight {
    glass: GlassLook;
    environment: number;
    pointer: Color;
    pointerPower: number;
}

// The face matches the glass window in Apple's visionOS design guidelines, whose
// example shows this same room by day and by night. Measured there, the day
// glass is a mid grey that is close to the room, and the night glass is lighter
// than the room. Text is white on both.
const LIGHT: Record<Theme, ThemeLight> = {
    day: {
        glass: {
            gain: new Color(0.82, 0.77, 0.75),
            lift: new Color(0.054, 0.052, 0.044),
            ceiling: 0.2,
            rim: 0.1,
            sidebar: 0.68,
            shadow: 0.42,
            caustic: new Color(0.06, 0.055, 0.045),
        },
        environment: 0.45,
        pointer: new Color(0xfff4e2),
        pointerPower: 0.4,
    },
    night: {
        glass: {
            gain: new Color(1.04, 0.99, 0.92),
            lift: new Color(0.036, 0.032, 0.027),
            ceiling: 0.16,
            rim: 0.05,
            sidebar: 0.55,
            shadow: 0.7,
            caustic: new Color(0.03, 0.024, 0.016),
        },
        environment: 0.5,
        pointer: new Color(0xffe3bd),
        pointerPower: 0.4,
    },
};

export interface StageOptions {
    canvas: HTMLCanvasElement;
    theme: Theme;
    /** Draws still glass with no tilt, drift or entrance. */
    still: boolean;
    /** Accepts a software renderer. For testing only. */
    force: boolean;
    onReady(): void;
    /** The GPU is gone or too slow, so the page should return to CSS glass. */
    onFail(): void;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** Browsers do not always report these as a performance caveat. */
function isSoftwareRenderer(renderer: WebGLRenderer) {
    const gl = renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return /swiftshader|llvmpipe|basic render/i.test(name);
}

export class GlassStage {
    private readonly renderer: WebGLRenderer;
    private readonly scene = new Scene();
    private readonly camera = new PerspectiveCamera(50, 1, 100, 4000);
    private readonly room = new Room();
    private readonly panes = new Map<HTMLElement, GlassPane>();
    private readonly pointerLight = new PointLight(0xffffff, 0, 0, 0);
    private readonly sweepLight = new PointLight(0xffffff, 0, 0, 0);
    private readonly environments: Record<Theme, WebGLRenderTarget>;
    private readonly observer: ResizeObserver;
    private readonly look: GlassLook = {
        gain: new Color(),
        lift: new Color(),
        ceiling: 1,
        rim: 0,
        sidebar: 1,
        shadow: 0,
        caustic: new Color(),
    };
    private readonly teardown: (() => void)[] = [];

    private width = 1;
    private height = 1;
    private quality = 1;
    private frame = 0;
    private last = 0;
    private paused = true;
    private ready = false;
    private slowFrames: number[] = [];

    private night: number;
    private nightTarget: number;
    private readonly pointer = { x: 0, y: 0, tx: 0, ty: 0, glow: 0, glowTarget: 0, press: 0 };
    private scroll = 0;
    private scrollTarget = 0;
    private sweep = 1;
    private table: Table | null = null;
    private tableOpen = false;

    constructor(private readonly options: StageOptions) {
        this.renderer = new WebGLRenderer({
            canvas: options.canvas,
            antialias: true,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: !options.force,
        });
        if (!options.force && isSoftwareRenderer(this.renderer)) {
            this.renderer.dispose();
            throw new Error("Only a software renderer is available.");
        }
        this.renderer.transmissionResolutionScale = 0.6;
        this.night = this.nightTarget = options.theme === "night" ? 1 : 0;
        this.environments = this.createEnvironments();

        this.room.mesh.position.z = -ROOM_DEPTH;
        this.camera.position.z = CAMERA_DISTANCE;
        this.scene.add(this.room.mesh, this.pointerLight, this.sweepLight);

        this.observer = new ResizeObserver(() => this.invalidate());
        this.teardown.push(
            connectPanes({
                add: (el, pane) => this.addPane(el, pane),
                remove: (el) => this.removePane(el),
            }),
            connectTable((open) => this.setTable(open)),
        );
        table.wake = () => this.invalidate();
        this.listen();
        this.resize();
    }

    /** Loads the current room, draws the first frame, then fetches the other. */
    async start() {
        const [now, later]: Theme[] = this.nightTarget ? ["night", "day"] : ["day", "night"];
        await this.room.load(now);
        // Compile off the main path, so Windows drivers do not stall the page.
        await this.renderer.compileAsync(this.scene, this.camera);
        this.ready = true;
        if (!this.paused) this.draw(performance.now());
        this.options.onReady();
        this.invalidate();
        this.room.load(later).then(() => this.invalidate(), () => {});
        if (!this.options.still) this.room.loadDepth().then(() => this.invalidate());
    }

    /** The worlds on the coffee table load only when the home page wants them. */
    private async setTable(open: boolean) {
        this.tableOpen = open;
        if (open && !this.table) {
            const { Table } = await import("@/worlds/table");
            if (this.tableOpen && !this.table) {
                this.table = new Table(this.renderer, this.options.still, () => this.invalidate());
            }
        } else if (!open && this.table) {
            this.table.dispose();
            this.table = null;
        }
        this.invalidate();
    }

    async setTheme(theme: Theme) {
        await this.room.load(theme).catch(() => {});
        this.nightTarget = theme === "night" ? 1 : 0;
        if (this.options.still) this.night = this.nightTarget;
        this.invalidate();
    }

    /** Runs a band of light across the glass, used when the page changes. */
    glint() {
        if (this.options.still) return;
        this.sweep = 0;
        this.invalidate();
    }

    pause() {
        this.paused = true;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.panes.forEach((pane) => {
            pane.bornAt = -1;
        });
    }

    resume() {
        this.paused = false;
        this.invalidate();
    }

    dispose() {
        this.pause();
        this.observer.disconnect();
        this.teardown.forEach((fn) => fn());
        this.panes.forEach((pane) => pane.dispose());
        table.wake = () => {};
        this.table?.dispose();
        this.room.dispose();
        this.environments.day.dispose();
        this.environments.night.dispose();
        this.renderer.dispose();
    }

    /** Asks for a frame. The loop stops by itself once nothing is moving. */
    private invalidate() {
        if (this.frame || this.paused || !this.ready) return;
        this.last = 0;
        this.frame = requestAnimationFrame(this.tick);
    }

    private readonly tick = (now: number) => {
        this.frame = 0;
        const delta = this.last ? now - this.last : 0;
        this.last = now;
        const moving = this.draw(now, Math.min(delta || 16, 50) / 1000);
        if (this.paused) return;
        if (delta) this.govern(delta);
        if (moving) this.frame = requestAnimationFrame(this.tick);
    };

    private draw(now: number, dt = 0.016): boolean {
        const { pointer, options } = this;
        const ease = (rate: number) => 1 - Math.exp(-dt * rate);

        this.night += (this.nightTarget - this.night) * ease(5);
        pointer.x += (pointer.tx - pointer.x) * ease(7);
        pointer.y += (pointer.ty - pointer.y) * ease(7);
        pointer.glow += (pointer.glowTarget - pointer.glow) * ease(6);
        pointer.press *= 1 - ease(4);
        this.scroll += (this.scrollTarget - this.scroll) * ease(6);
        this.sweep = Math.min(1, this.sweep + dt / 1.3);

        let moving =
            Math.abs(this.nightTarget - this.night) > 0.002 ||
            Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y) > 0.0008 ||
            Math.abs(pointer.glowTarget - pointer.glow) > 0.004 ||
            Math.abs(this.scrollTarget - this.scroll) > 0.0008 ||
            pointer.press > 0.004 ||
            this.sweep < 1;

        const dimmer = this.room.mesh.material.uniforms.dim;
        dimmer.value = options.still ? roomLight.dim : dimmer.value + (roomLight.dim - dimmer.value) * ease(4);
        if (Math.abs(roomLight.dim - dimmer.value) > 0.002) moving = true;

        this.light();
        for (const pane of this.panes.values()) {
            if (this.placePane(pane, now, ease(8))) moving = true;
        }
        if (!options.still) {
            // The visitor's head moves with the pointer: the walls barely shift,
            // the table slides past them.
            this.room.mesh.position.x = -pointer.x * 5;
            this.room.mesh.position.y = pointer.y * 3;
            this.room.lean(-pointer.x * 0.022, pointer.y * 0.012);
        }
        const { width, height } = this;
        const worlds = this.table;
        if (worlds) {
            if (worlds.update(now, dt, smooth(clamp01(this.night)), this.scene.environment)) moving = true;
            if (worlds.mix > 0) {
                const near = CAMERA_DISTANCE / (CAMERA_DISTANCE + ROOM_DEPTH);
                const { x, y } = this.room.mesh.position;
                worlds.render(this.room.view(width, height, x * near, -y * near), width, height);
            }
        }
        this.room.show(worlds);
        this.renderer.render(this.scene, this.camera);
        return moving;
    }

    private light() {
        const { day, night } = LIGHT;
        const { look, pointer } = this;
        const n = smooth(clamp01(this.night));
        const lerp = (a: number, b: number) => a + (b - a) * n;

        this.room.mixNight = n;
        look.gain.lerpColors(day.glass.gain, night.glass.gain, n);
        look.lift.lerpColors(day.glass.lift, night.glass.lift, n);
        look.caustic.lerpColors(day.glass.caustic, night.glass.caustic, n);
        look.ceiling = lerp(day.glass.ceiling, night.glass.ceiling);
        look.rim = lerp(day.glass.rim, night.glass.rim);
        look.sidebar = lerp(day.glass.sidebar, night.glass.sidebar);
        look.shadow = lerp(day.glass.shadow, night.glass.shadow);

        // Reflections cannot be blended, so they dim, swap, and come back.
        this.scene.environment = this.environments[n > 0.5 ? "night" : "day"].texture;
        this.scene.environmentIntensity =
            lerp(day.environment, night.environment) * Math.abs(n - 0.5) * 2;
        // Turning the reflected world makes highlights travel along the edges. It
        // turns mostly around the view axis, which keeps lamps off the face.
        this.scene.environmentRotation.set(
            pointer.y * 0.12,
            pointer.x * 0.15,
            pointer.x * 0.3 + this.scroll,
        );

        const power = lerp(day.pointerPower, night.pointerPower);
        const color = this.pointerLight.color.lerpColors(day.pointer, night.pointer, n);
        this.aim(this.pointerLight, (pointer.x * this.width) / 2, (-pointer.y * this.height) / 2, 260);
        this.pointerLight.intensity = power * (pointer.glow + pointer.press * 1.4);

        const s = this.sweep;
        this.sweepLight.color.copy(color);
        this.aim(this.sweepLight, (easeOut(s) * 2.6 - 1.3) * (this.width / 2), this.height * 0.2, 200);
        this.sweepLight.intensity = power * 2.2 * Math.sin(Math.PI * s);
    }

    /** Puts a light where its reflection shows at (x, y) on the glass. */
    private aim(light: PointLight, x: number, y: number, distance: number) {
        const k = 1 + distance / CAMERA_DISTANCE;
        light.position.set(x * k, y * k, distance);
    }

    private placePane(pane: GlassPane, now: number, ease: number): boolean {
        const { still } = this.options;
        const { pointer, width, height } = this;
        const rect = pane.element.getBoundingClientRect();
        pane.layout(rect.width, rect.height);

        // Behind the loading screen a pane is drawn whole, so that its shaders are
        // ready. It arrives once the visitor can see it.
        const hidden = !isArrived.value;
        if (pane.bornAt < 0 && !hidden) {
            pane.bornAt = still ? -Infinity : now + this.birthDelay(rect);
        }
        const born = hidden ? 1 : easeOut(clamp01((now - pane.bornAt) / 1100));
        // A pane squeezed to nothing (the sidebar closing) thins to clear air.
        const room = smooth(clamp01((rect.width - 40) / 140));
        // A pane can also be told to melt away while its element stays.
        const wanted = "glassOff" in pane.element.dataset ? 0 : 1;
        pane.solid = still ? wanted : pane.solid + (wanted - pane.solid) * ease;
        if (Math.abs(wanted - pane.solid) < 0.004) pane.solid = wanted;
        pane.presence = born * room * pane.solid;

        const cx = rect.left + rect.width / 2 - width / 2;
        const cy = height / 2 - rect.top - rect.height / 2;
        // Stacked panes say how many places back they are, so the front one hides
        // the rest. Growing by the same amount keeps each one over its element.
        const back = Number(pane.element.dataset.glassBack ?? 0) * STACK_GAP;
        const k = 1 + back / CAMERA_DISTANCE;
        pane.group.position.set(cx * k, cy * k, (born - 1) * 90 - back);
        pane.group.scale.setScalar(k);

        // Lean toward the pointer, further the closer it is to the pane.
        let tx = 0;
        let ty = 0;
        if (!still && rect.width > 0) {
            const px = ((pointer.x * width) / 2 - cx) / (rect.width / 2);
            const py = ((-pointer.y * height) / 2 - cy) / (rect.height / 2);
            const near = clamp01(1.6 - Math.max(Math.abs(px), Math.abs(py))) * pointer.glow;
            const size = Math.min(1, 700 / rect.width);
            ty = Math.max(-1, Math.min(1, px)) * MAX_TILT * near * size;
            tx = -Math.max(-1, Math.min(1, py)) * MAX_TILT * near * size;
        }
        pane.tiltX += (tx - pane.tiltX) * ease;
        pane.tiltY += (ty - pane.tiltY) * ease;
        pane.group.rotation.set(pane.tiltX + (1 - born) * -0.12, pane.tiltY, 0);

        pane.shade(this.look, this.frost(), pointer.x);
        return born < 1 || pane.solid !== wanted || Math.abs(tx - pane.tiltX) + Math.abs(ty - pane.tiltY) > 0.0001;
    }

    /** Panes arrive left to right. */
    private birthDelay(rect: DOMRect) {
        return 120 + clamp01(rect.left / this.width) * 260;
    }

    /**
     * three.js picks a blurred copy of the room by roughness and by the size
     * of its buffer. This solves for the roughness that gives the same blur in
     * CSS pixels on every screen.
     */
    private frost() {
        const buffer =
            this.width * this.renderer.getPixelRatio() * this.renderer.transmissionResolutionScale;
        return clamp01(Math.log2((FROST_BLUR * buffer) / this.width) / Math.log2(buffer));
    }

    private addPane(el: HTMLElement, options: GlassPaneOptions) {
        const radius = options.radius ?? (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
        const pane = new GlassPane(el, Math.min(radius, 400), options.bevel ?? 5, options.sidebar ?? false);
        if ("glassOff" in el.dataset) pane.solid = 0;
        this.panes.set(el, pane);
        this.scene.add(pane.group);
        this.observer.observe(el);
        this.invalidate();
    }

    private removePane(el: HTMLElement) {
        const pane = this.panes.get(el);
        if (!pane) return;
        this.observer.unobserve(el);
        this.scene.remove(pane.group);
        pane.dispose();
        this.panes.delete(el);
        this.invalidate();
    }

    private resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        const { width, height } = this;
        const budget = Math.sqrt(MAX_PIXELS / (width * height));
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, budget) * this.quality);
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.fov = (Math.atan(height / 2 / CAMERA_DISTANCE) * 360) / Math.PI;
        this.camera.updateProjectionMatrix();
        const spread = (CAMERA_DISTANCE + ROOM_DEPTH) / CAMERA_DISTANCE;
        this.room.resize(width * spread, height * spread);
        this.invalidate();
    }

    /** Trades sharpness for frame rate, and gives up if that is not enough. */
    private govern(delta: number) {
        // Longer gaps are a stalled tab or a page load, not slow drawing.
        if (delta > 400 || this.options.force) return;
        this.slowFrames.push(delta);
        if (this.slowFrames.length < 45) return;
        const median = this.slowFrames.sort((a, b) => a - b)[22];
        this.slowFrames = [];
        if (median < 26 || this.table?.simplify()) return;
        if (this.quality > 0.5) {
            this.quality = Math.max(0.5, this.quality - 0.2);
            this.resize();
        } else if (median > 55) {
            this.options.onFail();
        }
    }

    private listen() {
        const on = <T extends Event>(
            target: EventTarget,
            type: string,
            handler: (event: T) => void,
            capture = false,
        ) => {
            const listener = handler as EventListener;
            target.addEventListener(type, listener, { passive: true, capture });
            this.teardown.push(() => target.removeEventListener(type, listener, { capture }));
        };

        on(window, "resize", () => this.resize());
        // Panes moved by an animation that doesn't resize them.
        on(document, "glass-move", () => this.invalidate());
        on(this.options.canvas, "webglcontextlost", () => this.options.onFail());
        if (this.options.still) return;

        // Scrolling happens inside panels, so listen on the way down.
        on(
            document,
            "scroll",
            (event) => {
                const el = event.target;
                if (!(el instanceof HTMLElement) || !el.matches("[data-glass-pane]")) return;
                this.scrollTarget = Math.sin(el.scrollTop / 900) * 0.45;
                this.invalidate();
            },
            true,
        );

        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        on<PointerEvent>(window, "pointermove", (event) => {
            this.pointer.tx = (event.clientX / this.width) * 2 - 1;
            this.pointer.ty = (event.clientY / this.height) * 2 - 1;
            this.pointer.glowTarget = 1;
            this.table?.point(this.pointer.tx, this.pointer.ty);
            this.invalidate();
        });
        on(window, "pointerdown", () => {
            this.pointer.press = 1;
            this.invalidate();
        });
        on(document.documentElement, "pointerleave", () => {
            this.pointer.glowTarget = 0;
            this.invalidate();
        });
    }

    /**
     * What the glass reflects: a dark room with a few soft lights around the
     * viewer. The long strips are what draw the bright lines along the edges.
     */
    private createEnvironments(): Record<Theme, WebGLRenderTarget> {
        const generator = new PMREMGenerator(this.renderer);
        const build = (base: number, panels: [number, number, number, number, number, number, number][]) => {
            const scene = new Scene();
            scene.background = new Color(base);
            const geometry = new PlaneGeometry(1, 1);
            const materials = panels.map(([x, y, z, w, h, color, power]) => {
                const material = new MeshBasicMaterial({ color });
                material.color.multiplyScalar(power);
                const mesh = new Mesh(geometry, material);
                mesh.position.set(x, y, z);
                mesh.scale.set(w, h, 1);
                mesh.lookAt(0, 0, 0);
                scene.add(mesh);
                return material;
            });
            const target = generator.fromScene(scene, 0.015);
            geometry.dispose();
            materials.forEach((material) => material.dispose());
            return target;
        };

        const environments = {
            day: build(0x55524c, [
                [6, 7, 3, 9, 2.2, 0xffffff, 9], // window, high on the right
                [-8, 2, 2, 1.2, 9, 0xe8f0ff, 5], // sky through the far door
                [2, -8, 2, 10, 1.2, 0xffe2bd, 2.4], // sun on the floor
            ]),
            night: build(0x0b0a0a, [
                [-4, 8, 3, 9, 0.9, 0xffc98a, 11], // ceiling strip
                [8, 1.5, 2, 0.8, 7, 0xffb066, 7], // lamp
                [-8, -2, 1, 0.8, 6, 0x7f9dff, 3], // moonlight
            ]),
        };
        generator.dispose();
        return environments;
    }
}
