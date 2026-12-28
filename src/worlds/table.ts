import {
    Color,
    DirectionalLight,
    Group,
    HalfFloatType,
    HemisphereLight,
    LinearFilter,
    LinearMipmapLinearFilter,
    MathUtils,
    MeshStandardMaterial,
    PCFShadowMap,
    PerspectiveCamera,
    PointLight,
    Raycaster,
    Scene,
    Texture,
    Vector2,
    Vector3,
    WebGLRenderTarget,
    type WebGLRenderer,
} from "three";
import { FontLoader, type Font, type FontData } from "three/addons/loaders/FontLoader.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { RoomView } from "@/glass/room";
import { Court } from "./court";
import { approach, clamp01, lerp, ramp } from "./ease";
import { Garage } from "./garage";
import { breath, warmUp } from "./warm";
import { Gym } from "./gym";
import { DEPTH, PLACES, PLOT_LIFT } from "./map";
import { PHOTO, RoomModel, TABLE } from "./room";
import { isArrived } from "@/boot/boot";
import { markTableSettled, onLabel, table, WORLD_KEYS, type WorldKey } from "./state";
import { Town } from "./town";
import { Weather } from "./weather";
import type { World } from "./world";

// The coffee table and the town on it. The visitor starts in their chair, seeing
// the room exactly as pictured, then stands up and looks down over the table.
// All of it is drawn to a texture that the glass stage uses as its backdrop, so
// the glass bends the town like anything else behind it.

/** Room metres to one metre in town. The whole map fits on the tabletop. */
const SCALE = 0.0155;
/** Middle of each stop's plot, in town. The plots are 9.2 by 4.7. */
const plot = (key: WorldKey) => new Vector3(PLACES[key].x, PLOT_LIFT, PLACES[key].z);
const PLOTS: Record<WorldKey, Vector3> = { garage: plot("garage"), gym: plot("gym"), court: plot("court") };
const MAKERS = { garage: Garage, gym: Gym, court: Court };
const LAST = WORLD_KEYS.length;
/** Phones and tablets get fewer pixels and a smaller shadow map. */
const LITE = window.matchMedia("(pointer: coarse)").matches;
/** How sharp the town is drawn, from what a device starts with down to the least. */
const DETAIL = LITE ? [0.8, 0.65, 0.5] : [1, 0.8, 0.65, 0.5];
/** Focal length over screen height, for a 34 degree view from above. */
const LENS = 0.5 / Math.tan((17 * Math.PI) / 180);

interface Shot {
    /** What it looks at, in town metres. */
    x: number;
    y: number;
    z: number;
    /** Town metres across the screen at that point. */
    across: number;
    /** How far down it looks, in radians. */
    pitch: number;
    /** Which way round it stands, in radians. */
    yaw: number;
}

export class Table {
    private readonly scene = new Scene();
    private readonly camera = new PerspectiveCamera();
    private readonly board = new Group();
    /** Everything that grows on the board. Hidden until all of it is ready. */
    private readonly cast = new Group();
    private readonly room: RoomModel;
    private readonly weather = new Weather();
    private town: Town | null = null;
    private readonly worlds: Partial<Record<WorldKey, World>> = {};
    private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    private readonly sky = new HemisphereLight(0xffffff, 0xa89a80, 1);
    private readonly key = new DirectionalLight(0xffffff, 1);
    private readonly lamps = [new PointLight(0xffd9a0, 0, 9 * SCALE, 1.6), new PointLight(0xffd9a0, 0, 9 * SCALE, 1.6)];
    private readonly text = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, roughness: 0.35 });
    private readonly edge = new MeshStandardMaterial({ color: 0x8d97a6, roughness: 0.4 });
    private readonly accent = new MeshStandardMaterial({ color: 0xf0a02c, emissive: 0xf0a02c, emissiveIntensity: 0.5, roughness: 0.4 });
    private readonly target = new WebGLRenderTarget(1, 1, {
        type: HalfFloatType,
        samples: 4,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
    });
    private readonly raycaster = new Raycaster();
    private readonly cursor = new Vector2();
    private cursorMoved = false;
    private started = false;
    private yaw = 0;
    private progress = 0;
    private growth = 0;
    private disposed = false;
    private detail = 0;
    private step = 0;
    private readonly size = new Vector2();
    private readonly screen = new Vector2();

    constructor(
        private readonly renderer: WebGLRenderer,
        private readonly still: boolean,
        private readonly wake: () => void,
    ) {
        this.camera.matrixAutoUpdate = false;
        this.room = new RoomModel(wake);
        this.board.position.copy(TABLE).y += DEPTH * SCALE;
        this.board.scale.setScalar(SCALE);
        this.cast.visible = false;
        this.cast.add(this.weather.group);
        this.board.add(this.cast, ...this.lamps);

        const { key } = this;
        key.castShadow = true;
        key.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
        key.shadow.radius = 3;
        key.shadow.bias = -0.0004;
        key.shadow.normalBias = 0.07 * SCALE;
        this.scene.add(this.room.group, this.board, this.sky, key, key.target);
    }

    /**
     * Everything on the table. It downloads together, then gets ready in small
     * steps while the visitor reads, so nothing is left to do when they scroll.
     */
    private async load() {
        const names = ["town", "traffic", "people", "shells", ...WORLD_KEYS];
        const files = names.map((name) => fetch(`/worlds/${name}.glb`).then((response) => response.arrayBuffer()));
        const letters = fetch("/worlds/inter.json").then((response) => response.json() as Promise<FontData>);
        try {
            const buffers = await Promise.all(files);
            const font: Font = new FontLoader().parse(await letters);
            // Let the page arrive first, unless it is still behind the loading
            // screen or they are already on their way.
            for (let wait = 0; wait < 10 && isArrived.value && this.progress < 0.02 && !this.still; wait++) await breath(100);
            const models: Record<string, GLTF> = {};
            for (const [i, name] of names.entries()) {
                models[name] = await this.loader.parseAsync(buffers[i], "");
                await breath();
                if (this.disposed) return;
            }
            const { town, traffic, people, shells } = models;
            const place = new Town(town, traffic, people, LITE);
            this.cast.add(place.group);
            place.light(shells.scene);
            const made: [WorldKey, World][] = [];
            for (const key of WORLD_KEYS) {
                await breath();
                if (this.disposed) return;
                const world = new MAKERS[key](models[key].scene);
                world.addWords(font, { text: [this.text, this.edge], accent: this.accent });
                const shell = shells.scene.getObjectByName(`${key}_shell`);
                if (shell) world.cover(shell);
                world.root.position.copy(PLOTS[key]);
                world.root.rotation.y = PLACES[key].turn;
                this.cast.add(world.root);
                made.push([key, world]);
            }
            await this.room.loaded;
            for (const picture of this.room.pictures) {
                await breath();
                if (this.disposed) return;
                this.renderer.initTexture(picture);
            }
            await warmUp(this.renderer, this.scene, this.target, () => this.disposed);
            if (this.disposed) return;
            this.town = place;
            made.forEach(([key, world]) => (this.worlds[key] = world));
            this.cast.visible = true;
            this.wake();
        } catch (error) {
            console.warn("The town could not load.", error);
        } finally {
            markTableSettled();
        }
    }

    /** Draws the town with fewer pixels. False when it is already at the least. */
    simplify(): boolean {
        if (this.mix <= 0 || this.detail >= DETAIL.length - 1) return false;
        this.detail++;
        return true;
    }

    /** How much of the backdrop is this scene, not the picture of the room. */
    get mix() {
        const p = this.progress;
        return ramp(p, 0.01, 0.1) * (1 - ramp(p, LAST + 0.88, LAST + 0.98));
    }

    get texture() {
        return this.target.texture;
    }

    /** How strongly the edges fall out of focus, as they do with small things. */
    get soft() {
        return ramp(this.progress, 0.6, 0.98) * (1 - ramp(this.progress, LAST + 0.3, LAST + 0.8));
    }

    /** Moves everything on by one frame. Returns true while it needs more. */
    update(now: number, dt: number, night: number, environment: Texture | null): boolean {
        const time = this.still ? 20 : now / 1000;
        const step = (this.step = this.still ? 0 : dt);
        const target = this.still ? Math.round(table.progress) : table.progress;
        this.progress = this.still ? target : approach(this.progress, target, 9, dt);
        const p = this.progress;
        this.scene.environment = environment;
        if (!this.started) {
            this.started = true;
            this.load();
        }
        // The town follows the hand, so the camera swings the other way.
        this.yaw = this.still ? -table.yaw : approach(this.yaw, -table.yaw, 8, dt);

        const settling = Math.abs(target - p) > 0.0004 || Math.abs(table.yaw + this.yaw) > 0.001;
        if (this.mix <= 0) return settling;

        // The town waits until it has loaded, then grows as the visitor stands. All
        // of it is there for a moment before the camera goes down to the first stop.
        const wanted = this.town ? ramp(p, 0.12, 0.6) * (1 - ramp(p, LAST + 0.36, LAST + 0.84)) : 0;
        this.growth = this.still ? wanted : approach(this.growth, wanted, 14, dt);
        this.town?.update(time, step, this.growth, night);
        this.weather.update(time, p, ramp(this.growth, 0.75, 1), night);
        this.room.night = night;
        this.light(night);
        this.pick();

        const { pitch, yaw } = this.shot(1);
        WORLD_KEYS.forEach((key, i) => {
            const world = this.worlds[key];
            if (!world) return;
            const w = this.still ? p - (i + 1) : MathUtils.clamp(p - (i + 1), -1, 1);
            const size = ramp(this.growth, 0.55, 0.9);
            world.root.visible = size > 0.01;
            world.root.scale.setScalar(Math.max(size, 0.001));
            if (!world.root.visible) return;
            world.update(
                { w, time, dt: step, night, hold: table.hold, presses: table.presses, pointer: table.pointer },
                this.yaw + yaw - PLACES[key].turn,
                pitch,
            );
            const near = ramp(Math.abs(w), 0.4, 0.15);
            if (near <= 0) return;
            world.lamps.forEach((at, n) => {
                this.lamps[n].position.copy(at).applyAxisAngle(UP, PLACES[key].turn).add(PLOTS[key]);
                this.lamps[n].intensity = world.lampPower * night * near * 24 * SCALE ** 1.6;
            });
        });
        // Someone is always walking or driving, so the town keeps drawing.
        return settling || !this.still;
    }

    private light(night: number) {
        const { sky, key } = this;
        const gloom = this.weather.gloom;
        this.scene.environmentIntensity = lerp(0.42, 0.22, night);
        sky.intensity = lerp(lerp(1.45, 1.3, gloom), 0.95, night);
        sky.color.set(0xffffff).lerp(OVERCAST, gloom).lerp(NIGHT_SKY, night);
        // By day light falls from the windows on the left. At night it is the moon.
        key.color.set(0xfff0d8).lerp(OVERCAST, gloom * 0.7).lerp(MOON, night);
        key.intensity = lerp(lerp(2.9, 1.5, gloom), 1.35, night);
        this.text.emissiveIntensity = lerp(0.4, 0.6, night);
    }

    /** Where the camera is along its flight, for this scroll position. */
    private shot(aspect: number): Shot {
        const p = this.progress;
        const tall = clamp01((1.15 - aspect) / 0.5);
        const whole: Shot = { x: 0, y: 0, z: 1, across: lerp(122, 78, tall), pitch: 0.78, yaw: 0 };
        const from = Math.min(LAST, Math.max(1, Math.floor(p)));
        const to = Math.min(LAST, from + 1);
        const t = clamp01(p - from);
        const glide = ramp(t, 0.12, 0.88);
        const rise = Math.sin(Math.PI * glide) ** 2;
        const a = PLOTS[WORLD_KEYS[from - 1]];
        const b = PLOTS[WORLD_KEYS[to - 1]];
        const near: Shot = {
            x: lerp(a.x, b.x, glide),
            y: 1.2,
            z: lerp(a.z, b.z, glide) - 0.4,
            across: lerp(23, 11.5, tall) + rise * lerp(26, 16, tall),
            pitch: 0.53 + rise * 0.14,
            // It turns on the way, so each place has a view of its own.
            yaw: lerp(PLACES[WORLD_KEYS[from - 1]].turn, PLACES[WORLD_KEYS[to - 1]].turn, glide),
        };
        const away = (1 - ramp(p, 0.64, 1)) + ramp(p, LAST + 0.02, LAST + 0.5);
        const mix = (from: number, to: number) => lerp(from, to, away);
        return {
            x: mix(near.x, whole.x),
            y: mix(near.y, whole.y),
            z: mix(near.z, whole.z),
            // Zooming feels even when it multiplies.
            across: Math.exp(mix(Math.log(near.across), Math.log(whole.across))),
            pitch: mix(near.pitch, whole.pitch),
            yaw: mix(near.yaw, whole.yaw),
        };
    }

    /** Draws the town for the backdrop, starting from the picture's own view. */
    render(view: RoomView, width: number, height: number) {
        const { camera, renderer, target } = this;
        const p = this.progress;
        const seated = 1 - ramp(p, 0.02, 0.5) * (1 - ramp(p, LAST + 0.42, LAST + 0.96));
        const shot = this.shot(width / height);
        const narrow = width / height < 0.8;

        // Standing: orbit the point of interest.
        const focal = LENS * height;
        const distance = (shot.across * SCALE * focal) / width;
        eye.set(0, Math.sin(shot.pitch), Math.cos(shot.pitch)).multiplyScalar(distance);
        const yaw = shot.yaw + this.yaw;
        eye.applyAxisAngle(UP, yaw);
        look.set(shot.x, shot.y, shot.z).multiplyScalar(SCALE).add(this.board.position);
        eye.add(look);

        // Seated: exactly where the picture was taken, looking level.
        eye.lerp(SEAT, seated);
        this.room.risen = 1 - seated;
        camera.position.copy(eye);
        camera.rotation.set(-shot.pitch * (1 - seated), yaw * (1 - seated), 0, "YXZ");
        camera.updateMatrix();
        camera.updateMatrixWorld();

        const near = 0.02;
        const f = lerp(focal, PHOTO.focal * view.width, seated);
        const x = lerp(width * (narrow ? 0.5 : 0.53), view.left + view.width * 0.5, seated);
        const y = lerp(height * (narrow ? 0.66 : 0.6), view.top + view.height * PHOTO.horizon, seated);
        camera.projectionMatrix.makePerspective(
            (-x / f) * near,
            ((width - x) / f) * near,
            (y / f) * near,
            (-(height - y) / f) * near,
            near,
            14,
        );
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

        // Shadows are sharpest on what is in view.
        const { key } = this;
        const reach = Math.min(1.5, Math.max(14 * SCALE, shot.across * SCALE * 0.75));
        key.target.position.copy(look);
        key.position.copy(look).add(SUN);
        const box = key.shadow.camera;
        box.left = box.bottom = -reach;
        box.right = box.top = reach;
        box.near = 0.2;
        box.far = 3.6;
        box.updateProjectionMatrix();

        this.town?.cull(camera, this.step);

        renderer.getDrawingBufferSize(this.size).multiplyScalar(DETAIL[this.detail]).round();
        if (target.width !== this.size.x || target.height !== this.size.y) target.setSize(this.size.x, this.size.y);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
        renderer.setRenderTarget(target);
        renderer.render(this.scene, camera);
        renderer.setRenderTarget(null);
        renderer.shadowMap.enabled = false;
    }

    /** Lights up what the cursor is on. `x` and `y` run from -1 to 1. */
    point(x: number, y: number) {
        this.cursor.set(x, -y);
        this.cursorMoved = true;
    }

    /** Lights up the label under the cursor, and does what a clicked one says. */
    private pick() {
        const { tap, ask } = table;
        if (!this.cursorMoved && !tap && !ask) return;
        this.cursorMoved = false;
        table.tap = table.ask = null;
        const stop = Math.round(this.progress);
        const world = Math.abs(this.progress - stop) < 0.1 ? this.worlds[WORLD_KEYS[stop - 1]] : undefined;
        if (!world?.root.visible) {
            onLabel.value = false;
            return;
        }
        if (!LITE) {
            world.hovered = this.find(world, this.cursor);
            onLabel.value = world.hovered !== null;
        }
        const chosen = tap ? this.find(world, this.cursor.set(tap.x, -tap.y))?.spec.text : ask;
        if (chosen && !this.still) world.play(chosen);
    }

    /** The label at a point, or the one for the thing at that point. */
    private find(world: World, at: Vector2) {
        const { width, height } = this.renderer.getSize(this.screen);
        const [x, y] = [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height];
        const words = world.calloutNear(this.camera, x, y, width, height, LITE ? 26 : 12);
        if (words) return words;
        this.raycaster.setFromCamera(at, this.camera);
        const hit = this.raycaster.intersectObject(world.root, true)[0];
        return hit ? world.calloutFor(hit.object) : null;
    }

    dispose() {
        this.disposed = true;
        Object.values(this.worlds).forEach((world) => world.dispose());
        this.town?.dispose();
        this.weather.dispose();
        this.room.dispose();
        this.target.dispose();
        this.text.dispose();
        this.edge.dispose();
        this.accent.dispose();
        this.key.shadow.map?.dispose();
    }
}

const UP = new Vector3(0, 1, 0);
const SEAT = new Vector3(0, PHOTO.eye, 0);
const SUN = new Vector3(-1.2, 1.05, 0.3);
const NIGHT_SKY = new Color(0x6f86cf);
const MOON = new Color(0xa9bcff);
const OVERCAST = new Color(0xc3cdd9);
const eye = new Vector3();
const look = new Vector3();
