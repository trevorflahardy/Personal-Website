import {
    CanvasTexture,
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    NoToneMapping,
    PCFShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PointLight,
    Raycaster,
    Scene,
    ShadowMaterial,
    Texture,
    Vector2,
    type WebGLRenderer,
} from "three";
import { FontLoader, type Font, type FontData } from "three/addons/loaders/FontLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { RoomView } from "@/glass/room";
import { Court } from "./court";
import { approach, clamp01, lerp, ramp } from "./ease";
import { Garage } from "./garage";
import { Gym } from "./gym";
import { table, WORLD_KEYS, type WorldKey } from "./state";
import type { World } from "./world";

// The coffee table, matched to the picture of the room. It is a scene of its
// own with its own camera, drawn on the glass stage's canvas after the glass.

/** How the room picture was taken, in metres. Shared with the room renders. */
const PHOTO = {
    eye: 0.99,
    /** Focal length over picture width, for an 81.5 degree view. */
    focal: 0.5 / Math.tan((81.5 / 2) * (Math.PI / 180)),
    horizon: 0.455,
    tableTop: 0.38,
    tableX: -0.02,
    tableFront: -1.775,
};
/** Room metres to one metre inside a world. */
const SCALE = 0.135;
const DEPTH = 4.7;
const WORLD_WIDTH = 9.2;
const CENTRE_Z = PHOTO.tableFront - (DEPTH / 2) * SCALE;
/** Where the middle of a world falls in the picture, from its top left. */
const FOCUS = {
    u: 0.5 + (PHOTO.tableX / -CENTRE_Z) * PHOTO.focal,
    v: PHOTO.horizon + ((PHOTO.eye - PHOTO.tableTop) / -CENTRE_Z) * PHOTO.focal * (16 / 9),
};

const MAKERS = { garage: Garage, gym: Gym, court: Court };

export interface Framing {
    /** 0 is the whole room and 1 is leaned in to the table. */
    lean: number;
    zoom: number;
    /** Picture position that sits at the middle of the screen. */
    u: number;
    v: number;
}

export class Table {
    private readonly scene = new Scene();
    private readonly camera = new PerspectiveCamera();
    private readonly board = new Group();
    private readonly worlds: Partial<Record<WorldKey, World>> = {};
    private readonly loading: Partial<Record<WorldKey, Promise<void>>> = {};
    private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    private readonly sky = new HemisphereLight(0xffffff, 0xb59a7d, 1);
    private readonly key = new DirectionalLight(0xffffff, 1);
    private readonly lamps = [new PointLight(0xffd9a0, 0, 1.2, 2), new PointLight(0xffd9a0, 0, 1.2, 2)];
    private readonly text = new MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffe9c4, roughness: 0.42 });
    private readonly accent = new MeshStandardMaterial({ color: 0xf0a02c, emissive: 0xf0a02c, emissiveIntensity: 0.5, roughness: 0.4 });
    private readonly contact: Mesh<PlaneGeometry, MeshBasicMaterial>;
    private readonly shade: Mesh<PlaneGeometry, ShadowMaterial>;
    private readonly raycaster = new Raycaster();
    private font: Promise<Font> | null = null;
    private readonly cursor = new Vector2();
    private cursorMoved = false;
    private yaw = 0;
    private progress = 0;
    private disposed = false;

    constructor(
        private readonly renderer: WebGLRenderer,
        private readonly still: boolean,
        private readonly wake: () => void,
    ) {
        this.camera.matrixAutoUpdate = false;
        this.camera.position.set(0, PHOTO.eye, 0);
        this.camera.updateMatrix();
        this.camera.updateMatrixWorld();

        this.board.position.set(PHOTO.tableX, PHOTO.tableTop, CENTRE_Z);
        this.board.scale.setScalar(SCALE);
        this.lamps.forEach((lamp) => this.board.add(lamp));

        const { key } = this;
        key.castShadow = true;
        key.shadow.mapSize.set(1536, 1536);
        key.shadow.radius = 5;
        key.shadow.bias = -0.0004;
        key.shadow.normalBias = 0.004;
        const view = key.shadow.camera;
        view.left = view.bottom = -0.85;
        view.right = view.top = 0.85;
        view.near = 0.2;
        view.far = 4;
        key.target.position.set(PHOTO.tableX, PHOTO.tableTop, CENTRE_Z);

        const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        this.contact = new Mesh(plane, new MeshBasicMaterial({ map: softBox(), transparent: true, depthWrite: false, toneMapped: false }));
        this.contact.position.set(PHOTO.tableX, PHOTO.tableTop + 0.001, CENTRE_Z);
        this.shade = new Mesh(plane, new ShadowMaterial({ transparent: true, depthWrite: false }));
        this.shade.receiveShadow = true;
        // Only as large as the tabletop, so no shadow lands in mid-air.
        this.shade.position.set(PHOTO.tableX, PHOTO.tableTop + 0.0015, PHOTO.tableFront - 0.26);
        this.shade.scale.set(1.5, 1, 0.52);
        this.scene.add(this.board, this.sky, key, key.target, this.contact, this.shade);
    }

    /** Leans in as the first world arrives and sits back after the last. */
    framing(width: number, height: number, picture: { width: number; height: number }): Framing {
        const p = this.progress;
        const lean = ramp(p, 0.08, 0.72) * (1 - ramp(p, WORLD_KEYS.length + 0.3, WORLD_KEYS.length + 0.9));
        const narrow = width < 900;
        const actual = (WORLD_WIDTH * SCALE * PHOTO.focal * picture.width) / -CENTRE_Z;
        // A phone is too narrow for a whole world, so it pans across it instead.
        const wanted = narrow ? Math.max(width * 1.02, Math.min(height * 0.78, width * 1.5)) : Math.min(width * 0.74, height * 1.18);
        const zoom = lerp(1, Math.min(2.4, Math.max(1, wanted / actual)), lean);
        const overflow = Math.max(0, wanted - width) / wanted;
        const pan = narrow ? Math.sin(p * Math.PI * 2) * -0.5 * overflow : 0;
        const u = FOCUS.u + (pan * actual) / picture.width;
        const y = narrow ? 0.7 : 0.735;
        return {
            lean,
            zoom,
            u: lerp(0.5, u, lean),
            v: lerp(0.5, FOCUS.v - ((y - 0.5) * height) / (picture.height * zoom), lean),
        };
    }

    /** Fetches the worlds near the visitor, closest first. */
    private fetch(key: WorldKey) {
        this.font ??= fetch("/worlds/gabarito.json")
            .then((response) => response.json() as Promise<FontData>)
            .then((data) => new FontLoader().parse(data));
        this.loading[key] ??= Promise.all([this.loader.loadAsync(`/worlds/${key}.glb`), this.font])
            .then(async ([gltf, font]) => {
                const world = new MAKERS[key](gltf.scene);
                world.addWords(font, { text: this.text, accent: this.accent });
                if (this.disposed) return world.dispose();
                // Compile while hidden, so its first frame does not stall.
                world.root.visible = false;
                this.board.add(world.root);
                await this.renderer.compileAsync(world.root, this.camera, this.scene);
                this.worlds[key] = world;
                this.wake();
            })
            .catch((error) => console.warn(`The ${key} could not load.`, error));
    }

    /** True once there is something on the table to draw. */
    get visible() {
        return this.progress > 0.02 && this.progress < WORLD_KEYS.length + 0.6;
    }

    /** Moves everything on by one frame. Returns true while it needs more. */
    update(now: number, dt: number, night: number, environment: Texture | null): boolean {
        const time = now / 1000;
        const target = this.still ? Math.round(table.progress) : table.progress;
        this.progress = this.still ? target : approach(this.progress, target, 11, dt);
        const p = this.progress;
        const nearest = Math.min(WORLD_KEYS.length, Math.max(1, Math.round(p)));
        this.fetch(WORLD_KEYS[nearest - 1]);
        if (p > 0.6) WORLD_KEYS.forEach((key) => this.fetch(key));

        this.yaw = this.still ? table.yaw : approach(this.yaw, table.yaw, 8, dt);
        this.light(night, environment);
        this.pick();

        let moving = Math.abs(target - p) > 0.0004 || Math.abs(table.yaw - this.yaw) > 0.001;
        let lift = 0;
        let size = 0;
        WORLD_KEYS.forEach((key, i) => {
            const world = this.worlds[key];
            if (!world) return;
            const w = p - (i + 1);
            const first = i === 0;
            const last = i === WORLD_KEYS.length - 1;
            // Worlds are the two faces of one board, which turns over between them.
            const arrive = first ? 1 : ramp(w, -0.6, -0.4);
            const leave = last ? 0 : ramp(w, 0.4, 0.6);
            const shown = (arrive >= 0.5 || first) && leave < 0.5 && Math.abs(w) < 0.95;
            world.root.visible = shown;
            if (!shown) return;
            const turn = leave > 0 ? leave * Math.PI : (arrive - 1) * Math.PI;
            const grow = first && w < 0 ? ramp(w, -0.72, -0.42) : last && w > 0 ? 1 - ramp(w, 0.34, 0.56) : 1;
            lift = Math.abs(Math.sin(turn)) * (DEPTH / 2) * SCALE;
            size = grow;
            world.root.rotation.set(turn, this.yaw * (1 - Math.abs(Math.sin(turn))), 0, "XYZ");
            world.root.scale.setScalar(Math.max(grow, 0.001));
            world.lamps.forEach((at, n) => {
                this.lamps[n].position.copy(at);
                this.lamps[n].intensity = world.lampPower * lerp(0.02, 0.32, night) * ramp(Math.abs(w), 0.3, 0.12);
            });
            const live = world.update(
                { w: this.still ? Math.round(w) : w, time: this.still ? 0 : time, dt, night, hold: table.hold, presses: table.presses, pointer: table.pointer },
                this.yaw,
            );
            // Floating words drift, so a world in view keeps drawing.
            moving ||= !this.still && (live || Math.abs(w) < 0.3);
        });
        this.board.position.y = PHOTO.tableTop + lift + 0.022 * size;
        const spread = 1 - lift * 1.6;
        this.contact.scale.set(WORLD_WIDTH * SCALE * 1.16 * size + 0.001, 1, DEPTH * SCALE * 1.25 * spread * size + 0.001);
        this.contact.material.opacity = size * spread * lerp(0.6, 0.85, night);
        this.contact.visible = this.shade.visible = size > 0.02;
        return moving;
    }

    private light(night: number, environment: Texture | null) {
        const { sky, key } = this;
        this.scene.environment = environment;
        this.scene.environmentIntensity = lerp(0.55, 0.32, night);
        sky.intensity = lerp(1.5, 0.42, night);
        sky.color.set(0xffffff).lerp(NIGHT_SKY, night);
        // By day light falls from the window on the right. At night it is the lamp.
        key.color.set(0xfff3e0).lerp(LAMP, night);
        key.intensity = lerp(2.5, 1.7, night);
        key.position.set(lerp(1.05, 1.5, night), lerp(1.75, 1.35, night), CENTRE_Z + lerp(0.95, 0.6, night));
        this.shade.material.opacity = lerp(0.3, 0.45, night);
        this.text.emissiveIntensity = lerp(0.3, 0.55, night);
    }

    /** Draws over the finished glass, lined up with the picture of the room. */
    render(view: RoomView, width: number, height: number) {
        const near = 0.05;
        const far = 12;
        const f = PHOTO.focal * view.width;
        const x = view.left + view.width * 0.5;
        const y = view.top + view.height * PHOTO.horizon;
        const { camera, renderer } = this;
        camera.projectionMatrix.makePerspective(
            (-x / f) * near,
            ((width - x) / f) * near,
            (y / f) * near,
            (-(height - y) / f) * near,
            near,
            far,
        );
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFShadowMap;
        renderer.toneMapping = NeutralToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(this.scene, camera);
        renderer.autoClear = true;
        renderer.toneMapping = NoToneMapping;
        renderer.shadowMap.enabled = false;
    }

    /** Lights up what the cursor is on. `x` and `y` run from -1 to 1. */
    point(x: number, y: number) {
        this.cursor.set(x, -y);
        this.cursorMoved = true;
    }

    private pick() {
        if (!this.cursorMoved) return;
        this.cursorMoved = false;
        const world = this.worlds[WORLD_KEYS[Math.round(this.progress) - 1]];
        if (!world?.root.visible) return;
        this.raycaster.setFromCamera(this.cursor, this.camera);
        const hit = this.raycaster.intersectObject(world.root, true)[0];
        world.hovered = hit ? world.calloutFor(hit.object) : null;
    }

    dispose() {
        this.disposed = true;
        Object.values(this.worlds).forEach((world) => world.dispose());
        this.contact.geometry.dispose();
        this.contact.material.map?.dispose();
        this.contact.material.dispose();
        this.shade.material.dispose();
        this.text.dispose();
        this.accent.dispose();
        this.key.shadow.map?.dispose();
    }
}

const NIGHT_SKY = new Color(0x8ea2d8);
const LAMP = new Color(0xffb872);

/** A soft dark rectangle, for the shade right under the board. */
function softBox() {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 64;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(128, 64);
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 128; x++) {
            const edge = (v: number, soft: number) => ramp(Math.min(v, 1 - v), 0, soft);
            image.data[(y * 128 + x) * 4 + 3] = 235 * clamp01(edge(x / 127, 0.12) * edge(y / 63, 0.18));
        }
    }
    context.putImageData(image, 0, 0);
    return new CanvasTexture(canvas);
}

