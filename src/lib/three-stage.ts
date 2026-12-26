import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface StageOptions {
    reducedMotion: boolean;
    fov?: number;
    distance?: number;
    /** The scene asks for shadow redraws itself, instead of every other frame. */
    ownShadows?: boolean;
    /** Moves everything for this frame. `still` means jump straight to the end state. */
    update: (dt: number, still: boolean) => void;
}

/** What a page's scene must offer for useScene to drive it. */
export interface RunnableScene {
    /** Resolves once the first frame can be drawn without a stall. */
    ready: Promise<void>;
    /** Called when even the lowest quality cannot keep up. */
    onTooSlow(fn: () => void): void;
    setRunning(on: boolean): void;
    dispose(): void;
}

// Sharp enough on a 4K screen, without asking for four times the work of 1080p.
const MAX_PIXELS = 2_200_000;
const MIN_QUALITY = 0.5;
/** Frames closer together than this are skipped, so a 144 Hz screen draws 72. */
const MIN_FRAME_MS = 9.5;
const SLOW_MS = 21;
const TOO_SLOW_MS = 90;
/** `?quality=full` keeps slow machines, such as CI, at full detail. */
const pinned = () => new URLSearchParams(window.location.search).get('quality') === 'full';

// The parts every project scene shares: a transparent renderer that fills its
// canvas, one loop that can pause, and cleanup. With reduced motion there is no
// loop, so call invalidate() after any change to draw a single frame. If frames
// run late, the loop lowers the resolution until they don't.
export function createStage(canvas: HTMLCanvasElement, options: StageOptions) {
    const { reducedMotion, update } = options;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(options.fov ?? 26, 1, 0.1, 60);
    camera.position.z = options.distance ?? 9;

    let running = false;
    let raf = 0;
    let queued = 0;
    let last = 0;
    let quality = 1;
    let count = 0;
    let samples: number[] = [];
    let giveUp = () => {};
    const governed = !reducedMotion && !pinned();

    const frame = (dt: number) => {
        // Soft shadows at half the frame rate look the same and cost half as much.
        if (!options.ownShadows && (reducedMotion || count++ % 2 === 0)) renderer.shadowMap.needsUpdate = true;
        update(dt, reducedMotion);
        renderer.render(scene, camera);
    };
    const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        const gap = t - last;
        if (gap < MIN_FRAME_MS) return;
        last = t;
        frame(Math.min(0.05, gap / 1000));
        if (governed) govern(gap);
    };
    const govern = (gap: number) => {
        samples.push(gap);
        if (samples.length < 24) return;
        // The median ignores a single hitch from something else on the page.
        const typical = samples.sort((a, b) => a - b)[12];
        samples = [];
        if (typical < SLOW_MS) return;
        if (quality > MIN_QUALITY) {
            quality = Math.max(MIN_QUALITY, quality * (typical > SLOW_MS * 2 ? 0.6 : 0.8));
            resize();
        } else if (typical > TOO_SLOW_MS) giveUp();
    };
    const invalidate = () => {
        if (!reducedMotion || queued) return;
        queued = requestAnimationFrame(() => { queued = 0; frame(0); });
    };

    const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        const budget = Math.sqrt(MAX_PIXELS / (w * h));
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, budget) * quality);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        // Resizing clears the canvas, so redraw before the browser paints it.
        if (running && !reducedMotion) frame(0);
        else invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    return {
        renderer,
        scene,
        camera,
        invalidate,
        onTooSlow(fn: () => void) { giveUp = fn; },
        /** Compiles shaders off the main path. Call once everything is in the scene. */
        async prepare() {
            await renderer.compileAsync(scene, camera);
        },
        /** World size of the view at a distance from the camera. */
        viewSize(distance = camera.position.z) {
            const h = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            return { w: h * camera.aspect, h };
        },
        setRunning(on: boolean) {
            if (on !== running) {
                running = on;
                cancelAnimationFrame(raf);
                if (on && !reducedMotion) { last = performance.now(); samples = []; raf = requestAnimationFrame(loop); }
            }
            if (on) invalidate();
        },
        /** Frees every mesh, material and texture in the scene, plus any extras. */
        dispose(...extras: { dispose(): void }[]) {
            cancelAnimationFrame(raf);
            cancelAnimationFrame(queued);
            observer.disconnect();
            const seen = new Set<{ dispose(): void }>(extras);
            scene.traverse((o) => {
                const { geometry, material } = o as THREE.Mesh;
                if (geometry) seen.add(geometry);
                for (const m of material ? [material].flat() : []) {
                    seen.add(m);
                    for (const v of Object.values(m)) if (v instanceof THREE.Texture) seen.add(v);
                }
                if (o instanceof THREE.Light) seen.add(o);
            });
            if (scene.environment) seen.add(scene.environment);
            seen.forEach((r) => r.dispose());
            renderer.dispose();
        },
    };
}

// Joins a group's meshes into one per material, which cuts draw calls.
export function mergeByMaterial(group: THREE.Group) {
    const sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const o of [...group.children] as THREE.Mesh[]) {
        o.updateMatrix();
        const flat = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        flat.applyMatrix4(o.matrix);
        const m = o.material as THREE.Material;
        sets.set(m, [...(sets.get(m) ?? []), flat]);
        group.remove(o);
    }
    for (const [material, geometries] of sets) {
        const merged = new THREE.Mesh(mergeGeometries(geometries), material);
        merged.castShadow = merged.receiveShadow = true;
        group.add(merged);
    }
}

export interface Softbox { at: [number, number, number]; size: [number, number]; color?: string; power: number }

// Bakes a dark studio with glowing panels into an environment map, so glossy
// things reflect believable lamps and windows. Panels face the origin.
export function bakeStudio(renderer: THREE.WebGLRenderer, wall: string, panels: Softbox[]) {
    const studio = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide }));
    studio.add(room);
    const plane = new THREE.PlaneGeometry(1, 1);
    const mats = panels.map(({ at, size, color = '#ffffff', power }) => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
        const p = new THREE.Mesh(plane, m);
        p.position.set(...at);
        p.scale.set(size[0], size[1], 1);
        p.lookAt(0, 0, 0);
        studio.add(p);
        return m;
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    const { texture } = pmrem.fromScene(studio, 0.01);
    pmrem.dispose();
    [room.geometry, room.material, plane, ...mats].forEach((r) => r.dispose());
    return texture;
}

export const damp = (rate: number, dt: number, still: boolean) => (still ? 1 : 1 - Math.exp(-rate * dt));
export const smoothstep = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
