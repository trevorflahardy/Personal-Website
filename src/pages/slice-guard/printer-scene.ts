import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakeStudio, createStage, damp, mergeByMaterial, smoothstep } from '@/lib/three-stage';
import { gear, helmet, loadBenchy, planter, type Toolpath } from './toolpath';

// An enclosed printer in the shape of the big enclosed machines labs buy: silver
// shell, glass door, screen top left, and a bed that sinks as the print grows.
// It carries no maker's name or logo.

export type PrinterScene = Awaited<ReturnType<typeof createPrinterScene>>;
export type Job = 'benchy' | 'planter' | 'gear' | 'helmet';

interface Options {
    reducedMotion: boolean;
    /** Called when the layer being printed changes. */
    onLayer: (layer: number, share: number) => void;
}

// One unit is 10 cm for the machine. Prints are drawn larger than life to be seen.
const W = 4.92;
const D = 5.14;
const H = 6.26;
const MM = 1 / 30;
const NOZZLE = 4.12; // the height plastic comes out at

interface Pose { x: number; y: number; size: number; yaw: number; pitch: number; look: number; door: number }
const WIDE: Pose[] = [
    { x: -0.215, y: 0, size: 0.118, yaw: -0.36, pitch: 0.09, look: 0, door: 0 },
    { x: -0.215, y: 0, size: 0.118, yaw: 0.42, pitch: 0.13, look: 0, door: 0 },
    { x: -0.25, y: 0.02, size: 0.17, yaw: 0.3, pitch: 0.3, look: 1, door: 1 },
    { x: -0.215, y: 0, size: 0.118, yaw: -0.38, pitch: 0.12, look: 0, door: 0 },
];
const TALL: Pose[] = [
    { x: 0, y: 0.2, size: 0.067, yaw: -0.4, pitch: 0.1, look: 0, door: 0 },
    { x: 0, y: 0.2, size: 0.067, yaw: 0.42, pitch: 0.13, look: 0, door: 0 },
    { x: 0, y: 0.23, size: 0.15, yaw: 0.34, pitch: 0.34, look: 1, door: 1 },
    { x: 0, y: 0.27, size: 0.056, yaw: -0.38, pitch: 0.12, look: 0, door: 0 },
];

const FILAMENT: Record<Job, string> = { benchy: '#e9632c', planter: '#3f9a74', gear: '#d9b23a', helmet: '#4f7fc0' };

export async function createPrinterScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion } = options;
    const benchy = await loadBenchy();
    const view = createStage(canvas, { reducedMotion, ownShadows: true, fov: 24, distance: 14, update });
    const { renderer, scene, camera, invalidate } = view;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    scene.environment = bakeStudio(renderer, '#1b1d20', [
        { at: [-9, 6, 6], size: [5, 13], power: 5 },
        { at: [10, 4, 5], size: [3, 14], power: 3.2 },
        { at: [0, 13, 2], size: [12, 9], power: 3 },
        { at: [2, 1, 14], size: [16, 5], power: 0.5 },
        { at: [6, 5, -11], size: [9, 9], power: 1.4 },
    ]);

    const stage = new THREE.Group();
    const turn = new THREE.Group();
    stage.add(turn);
    scene.add(stage);

    // ── Materials ───────────────────────────────────────────────────────────
    const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
    const silver = std('#d3d5d6', 0.5, 0.35);
    const dark = std('#1d1f22', 0.5, 0.15);
    const inside = std('#24262a', 0.85);
    const gloss = std('#0c0d0f', 0.12, 0.1);
    const steel = std('#c9ccd0', 0.22, 1);
    const plate = std('#5b5044', 0.75, 0.25);
    const rubber = std('#0e0f10', 0.9);
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6e6').multiplyScalar(2.6) });
    const glass = std('#0a0c0e', 0.05, 0, { transparent: true, opacity: 0.34, depthWrite: false });
    const plastic = std(FILAMENT.benchy, 0.72, 0, { envMapIntensity: 0.55 });

    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(g, m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        parent.add(o);
        return o;
    };
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.03) =>
        add(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
    const rod = (parent: THREE.Object3D, r: number, l: number, m: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y') => {
        const g = new THREE.CylinderGeometry(r, r, l, 20);
        if (axis === 'x') g.rotateZ(Math.PI / 2);
        if (axis === 'z') g.rotateX(Math.PI / 2);
        return add(parent, g, m, x, y, z);
    };
    // A linear guide: a grooved steel rail with countersunk bolts along its face, which points to +y.
    const rail = (parent: THREE.Object3D, l: number, w: number, turnTo: (g: THREE.BufferGeometry) => void, x: number, y: number, z: number) => {
        const [a, t] = [w / 2, w * 0.8];
        const s = new THREE.Shape();
        s.moveTo(-a, 0);
        for (const [px, py] of [[a, 0], [a, t * 0.3], [a * 0.72, t * 0.45], [a * 0.72, t * 0.62], [a, t * 0.76], [a, t * 0.94], [a * 0.92, t], [-a * 0.92, t], [-a, t * 0.94], [-a, t * 0.76], [-a * 0.72, t * 0.62], [-a * 0.72, t * 0.45], [-a, t * 0.3]]) s.lineTo(px, py);
        const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false });
        g.translate(0, 0, -l / 2);
        turnTo(g);
        add(parent, g, steel, x, y, z);
        const n = Math.round(l / 0.42);
        for (let i = 0; i < n; i++) {
            const b = new THREE.CylinderGeometry(w * 0.24, w * 0.24, 0.006, 14);
            b.translate(0, t, (i + 0.5) * l / n - l / 2);
            turnTo(b);
            add(parent, b, rubber, x, y, z);
        }
    };
    // A flat panel with rounded corners, and optionally a rounded window.
    const rounded = (path: THREE.Path, w: number, h: number, r: number, cx = 0, cy = 0) => {
        const [l, b] = [cx - w / 2, cy - h / 2];
        path.moveTo(l + r, b);
        path.lineTo(l + w - r, b); path.absarc(l + w - r, b + r, r, -Math.PI / 2, 0, false);
        path.lineTo(l + w, b + h - r); path.absarc(l + w - r, b + h - r, r, 0, Math.PI / 2, false);
        path.lineTo(l + r, b + h); path.absarc(l + r, b + h - r, r, Math.PI / 2, Math.PI, false);
        path.lineTo(l, b + r); path.absarc(l + r, b + r, r, Math.PI, Math.PI * 1.5, false);
    };
    const panel = (w: number, h: number, r: number, thick: number, hole?: [number, number, number, number, number]) => {
        const s = new THREE.Shape();
        rounded(s, w, h, r);
        if (hole) { const p = new THREE.Path(); rounded(p, ...hole); s.holes.push(p); }
        const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 10 });
        g.translate(0, 0, -thick / 2);
        return g;
    };

    // ── Shell ───────────────────────────────────────────────────────────────
    const shell = new THREE.Group();
    const side = D - 0.6;
    const left = add(shell, panel(side, H - 0.12, 0.05, 0.07), silver, -W / 2 + 0.035, H / 2 + 0.06, -0.3);
    left.rotation.y = Math.PI / 2;
    const right = add(shell, panel(side, H - 0.12, 0.05, 0.07, [1.75, 2.95, 0.12, -0.55, 0.75]), silver, W / 2 - 0.035, H / 2 + 0.06, -0.3);
    right.rotation.y = -Math.PI / 2;
    for (const x of [-1, 1]) {
        box(shell, 0.36, H - 0.1, 0.62, silver, x * (W / 2 - 0.18), H / 2 + 0.05, D / 2 - 0.31, 0.17); // rounded front posts
        box(shell, 0.05, H - 0.4, side - 0.1, inside, x * (W / 2 - 0.1), H / 2, -0.3).visible = x < 0;
    }
    box(shell, W - 0.1, H - 0.1, 0.1, dark, 0, H / 2 + 0.04, -D / 2 + 0.05);
    box(shell, W - 0.3, H - 0.4, 0.06, inside, 0, H / 2, -D / 2 + 0.14);
    box(shell, W - 0.1, 0.18, D - 0.1, dark, 0, 0.14, 0, 0.05);
    box(shell, W - 0.4, 0.16, 0.2, silver, 0, 0.17, D / 2 - 0.14, 0.05);
    for (const [x, z] of [[-2, -2.1], [2, -2.1], [-2, 2.1], [2, 2.1]]) rod(shell, 0.22, 0.12, rubber, x, 0.02, z);
    box(shell, W - 0.12, 0.09, D - 0.2, dark, 0, H + 0.02, -0.06, 0.04); // lid
    box(shell, 1.1, 0.12, 0.9, dark, 0.1, H + 0.1, -1.1, 0.05); // vent on the lid
    for (let i = 0; i < 6; i++) box(shell, 0.86, 0.02, 0.05, rubber, 0.1, H + 0.165, -1.42 + i * 0.125, 0.008);
    box(shell, W - 0.7, 0.92, 0.12, dark, 0, H - 0.5, D / 2 - 0.12, 0.03); // panel above the door
    turn.add(shell);

    // Screen, top left
    const panelCanvas = document.createElement('canvas');
    panelCanvas.width = 512;
    panelCanvas.height = 288;
    const pctx = panelCanvas.getContext('2d')!;
    const panelMap = new THREE.CanvasTexture(panelCanvas);
    panelMap.colorSpace = THREE.SRGBColorSpace;
    panelMap.anisotropy = 4;
    box(shell, 1.36, 0.82, 0.14, gloss, -1.38, H - 0.5, D / 2 - 0.02, 0.05);
    mergeByMaterial(shell);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.686), new THREE.MeshBasicMaterial({ map: panelMap, toneMapped: false }));
    screen.position.set(-1.38, H - 0.5, D / 2 + 0.053);
    turn.add(screen);

    const sideGlass = add(turn, new THREE.PlaneGeometry(1.78, 2.98), glass, W / 2 - 0.05, H / 2 + 0.81, -0.3 - 0.55 * -1 - 1.1);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.castShadow = false;

    // Glass door, hinged on the left
    const door = new THREE.Group();
    door.position.set(-W / 2 + 0.36, 0, D / 2 - 0.1);
    turn.add(door);
    const DW = W - 0.72;
    const pane = add(door, panel(DW, 4.92, 0.06, 0.045), glass, DW / 2, 2.76, 0);
    pane.castShadow = false;
    pane.renderOrder = 2;
    box(door, 0.09, 0.95, 0.13, dark, DW - 0.09, 2.75, 0.06, 0.04);
    for (const y of [0.55, 4.95]) box(door, 0.14, 0.34, 0.08, dark, 0.06, y, 0, 0.03);

    // ── Inside ──────────────────────────────────────────────────────────────
    const works = new THREE.Group();
    for (const [x, z] of [[-1.95, -1.7], [1.95, -1.7], [0, -2.2]]) rail(works, 4.3, 0.13, (g) => g.rotateX(Math.PI / 2), x, 2.4, z);
    for (const x of [-2.02, 2.02]) {
        box(works, 0.16, 0.2, 4.3, dark, x, NOZZLE + 0.83, -0.2);
        rail(works, 4.2, 0.13, (g) => g.rotateZ(Math.sign(x) * Math.PI / 2), x * 0.96, NOZZLE + 0.83, -0.2);
    }
    for (const x of [-2.18, 2.18]) add(works, new THREE.BoxGeometry(0.03, 0.05, 3.4), lamp, x, NOZZLE + 1.05, 0).castShadow = false;
    mergeByMaterial(works);
    turn.add(works);

    // The beam moves front to back, and the head moves along it.
    const beam = new THREE.Group();
    turn.add(beam);
    box(beam, 3.86, 0.3, 0.16, std('#8d9196', 0.42, 0.7), 0, NOZZLE + 0.72, -0.42);
    rail(beam, 3.7, 0.15, (g) => g.rotateY(Math.PI / 2).rotateX(Math.PI / 2), 0, NOZZLE + 0.72, -0.34);
    for (const x of [-1.86, 1.86]) {
        box(beam, 0.2, 0.24, 0.5, silver, x, NOZZLE + 0.83, -0.42, 0.02); // blocks that ride the side rails
        box(beam, 0.21, 0.2, 0.05, rubber, x, NOZZLE + 0.83, -0.16, 0.01);
    }
    mergeByMaterial(beam);
    const head = new THREE.Group();
    beam.add(head);

    // The head: a graphite shell with a smoky cover, so you can see the fan and heatsink behind it.
    const tool = new THREE.Group();
    const graphite = std('#2b2d31', 0.42, 0.25);
    const trim = std('#4b4e53', 0.36, 0.45);
    const Y = NOZZLE + 0.74;
    box(tool, 0.5, 0.26, 0.1, silver, 0, NOZZLE + 0.72, -0.23, 0.02); // carriage on the rail
    box(tool, 0.8, 1.0, 0.3, graphite, 0, Y, -0.03, 0.07);
    add(tool, panel(0.8, 1.0, 0.11, 0.16, [0.66, 0.84, 0.07, 0, 0.02]), graphite, 0, Y, 0.18);
    add(tool, panel(0.7, 0.88, 0.085, 0.014, [0.645, 0.825, 0.06, 0, 0]), trim, 0, Y + 0.02, 0.262);
    for (const x of [-1, 1]) box(tool, 0.03, 0.56, 0.13, trim, x * 0.405, Y + 0.08, 0.03, 0.012); // side covers
    box(tool, 0.05, 0.15, 0.17, trim, 0.44, Y - 0.27, 0.05, 0.02); // cutter lever
    // Behind the cover
    add(tool, new THREE.TorusGeometry(0.215, 0.022, 10, 48), trim, 0, Y + 0.17, 0.17);
    add(tool, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 28).rotateX(Math.PI / 2), trim, 0, Y + 0.17, 0.165);
    for (let i = 0; i < 9; i++) {
        const blade = add(tool, new THREE.BoxGeometry(0.075, 0.125, 0.008), rubber, 0, 0, 0);
        const a = (i / 9) * Math.PI * 2;
        blade.position.set(Math.sin(a) * 0.137, Y + 0.17 + Math.cos(a) * 0.137, 0.15);
        blade.rotation.set(0, 0.6, -a, 'ZYX');
    }
    for (const x of [-0.27, 0.27]) for (const y of [-0.05, 0.38]) add(tool, new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14).rotateX(Math.PI / 2), steel, x, Y + y, 0.13);
    for (let i = 0; i < 7; i++) box(tool, 0.3, 0.014, 0.1, steel, 0, Y - 0.13 - i * 0.032, 0.15, 0.004); // heatsink
    box(tool, 0.09, 0.24, 0.06, steel, 0, Y - 0.23, 0.13, 0.01);
    box(tool, 0.13, 0.17, 0.02, std('#3d6b57', 0.6), -0.235, Y - 0.24, 0.13, 0.006); // small board
    // Chin: part-cooling duct, camera and light
    const chin = add(tool, new THREE.CylinderGeometry(0.36, 0.23, 0.17, 4, 1).rotateY(Math.PI / 4), graphite, 0, NOZZLE + 0.21, 0.04);
    chin.scale.set(1.25, 1, 0.82);
    box(tool, 0.2, 0.1, 0.18, rubber, 0, NOZZLE + 0.145, 0.03, 0.03);
    add(tool, new THREE.CylinderGeometry(0.032, 0.032, 0.02, 20).rotateX(Math.PI / 2), gloss, -0.25, NOZZLE + 0.275, 0.262);
    add(tool, new THREE.BoxGeometry(0.17, 0.018, 0.012), lamp, 0.13, NOZZLE + 0.275, 0.262).castShadow = false;
    add(tool, new THREE.CylinderGeometry(0.062, 0.02, 0.1, 20), std('#8f8a80', 0.3, 0.9), 0, NOZZLE + 0.055, 0.03);
    add(tool, new THREE.CylinderGeometry(0.05, 0.06, 0.09, 20), rubber, 0, Y + 0.54, -0.02); // tube coupler
    mergeByMaterial(tool);
    head.add(tool);
    const cover = add(head, panel(0.65, 0.83, 0.065, 0.02), std('#15171a', 0.08, 0, { transparent: true, opacity: 0.42, depthWrite: false }), 0, Y + 0.02, 0.255);
    cover.castShadow = false;
    cover.renderOrder = 1;
    // Filament tube from the head to the back of the machine
    const tube = new THREE.Mesh(new THREE.BufferGeometry(), std('#dfe3e6', 0.35, 0, { transparent: true, opacity: 0.6 }));
    turn.add(tube);
    const tubePath = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0.6, NOZZLE + 1.0, -2.35));
    const drawTube = () => {
        const x = head.position.x;
        const z = beam.position.z;
        tubePath.v0.set(x, NOZZLE + 1.3, z - 0.02);
        tubePath.v1.set(x, NOZZLE + 1.95, z);
        tubePath.v2.set(0.6, NOZZLE + 2.0, -1.9);
        tube.geometry.dispose();
        tube.geometry = new THREE.TubeGeometry(tubePath, 20, 0.032, 8);
    };

    // Bed. Its top is at zero, so the print sits right on it.
    const bed = new THREE.Group();
    turn.add(bed);
    box(bed, 3.62, 0.05, 3.42, plate, 0, -0.025, 0, 0.02);
    box(bed, 3.66, 0.12, 3.46, dark, 0, -0.12, 0, 0.03);
    box(bed, 3.5, 0.09, 0.1, silver, 0, -0.17, 1.76, 0.03);
    for (const x of [-1.5, 1.5]) box(bed, 0.2, 0.18, 3.7, dark, x, -0.27, -0.2);

    // ── Light ───────────────────────────────────────────────────────────────
    const work = new THREE.SpotLight('#fff3e0', 42, 14, 0.75, 0.6, 1.7);
    work.position.set(1.5, H - 0.35, 2.15);
    work.target.position.set(-0.1, NOZZLE - 1.4, -0.3);
    work.castShadow = true;
    work.shadow.mapSize.set(1024, 1024);
    work.shadow.radius = 3;
    work.shadow.normalBias = 0.09;
    work.shadow.bias = -0.002;
    work.shadow.camera.near = 0.5;
    const glow = new THREE.PointLight('#ffeeda', 5, 8, 1.4);
    glow.position.set(-1.2, 1.3, 1.4);
    turn.add(work, work.target, glow);
    // The lid would block the lamp's own shadow camera, so only the works cast.
    shell.traverse((o) => { o.castShadow = false; });

    // Soft patch of shade where the machine stands
    const shade = document.createElement('canvas');
    shade.width = shade.height = 128;
    const sctx = shade.getContext('2d')!;
    const fall = sctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    fall.addColorStop(0, 'rgba(0,0,0,0.62)');
    fall.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    fall.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = fall;
    sctx.fillRect(0, 0, 128, 128);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.75, D * 1.75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    turn.add(ground);

    // ── The print: one stretched bead per line of G-code ────────────────────
    const beadGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, false);
    beadGeo.rotateY(Math.PI / 6);
    beadGeo.rotateZ(Math.PI / 2);
    // A layer is often thinner than a pixel. Rounder shading would shimmer into
    // stripes, so side faces shade almost flat and only tops keep facing up.
    const normals = beadGeo.attributes.normal;
    for (let i = 0; i < normals.count; i++) if (Math.abs(normals.getY(i)) < 0.95) normals.setY(i, normals.getY(i) * 0.16);
    const makePart = (path: Toolpath) => {
        const total = path.starts[path.layers];
        const part = new THREE.InstancedMesh(beadGeo, plastic, total);
        const m = part.instanceMatrix.array as Float32Array;
        const h = path.layerHeight * MM * 1.8;
        const w = path.bead * MM * 1.12;
        for (let l = 0; l < path.layers; l++) {
            const y = (l + 0.5) * path.layerHeight * MM;
            for (let i = path.starts[l]; i < path.starts[l + 1]; i++) {
                const x1 = path.lines[i * 4] * MM;
                const z1 = -path.lines[i * 4 + 1] * MM;
                const dx = path.lines[i * 4 + 2] * MM - x1;
                const dz = -path.lines[i * 4 + 3] * MM - z1;
                const len = Math.hypot(dx, dz) || 1e-5;
                const reach = (len + w * 0.6) / len;
                // Columns: along the line, up, and across it.
                m.set([dx * reach, 0, dz * reach, 0, 0, h, 0, 0, (-dz / len) * w, 0, (dx / len) * w, 0, x1 + dx / 2, y, z1 + dz / 2, 1], i * 16);
            }
        }
        part.castShadow = part.receiveShadow = true;
        part.frustumCulled = false;
        part.visible = false;
        bed.add(part);
        return { path, part, total };
    };
    const makers: Record<Exclude<Job, 'benchy'>, () => Toolpath> = { planter, gear, helmet };
    const parts = new Map<Job, ReturnType<typeof makePart>>([['benchy', makePart(benchy)]]);
    const partFor = (id: Job) => {
        let p = parts.get(id);
        if (!p) { p = makePart(makers[id as Exclude<Job, 'benchy'>]()); parts.set(id, p); }
        return p;
    };

    // ── State ───────────────────────────────────────────────────────────────
    let chapter = 0;
    let target = 0; // share of the boat asked for by the scroll position
    let share = 0;
    let job: Job = 'benchy';
    let jobShare = 1;
    let within = 0; // how far through the current layer the nozzle is
    let lastLayer = -1;
    let lastCount = -1;
    let lastPercent = -1;
    let dragYaw = 0;
    let bedY = NOZZLE;
    const pose: Pose = { ...WIDE[0] };

    const drawPanel = (percent: number) => {
        pctx.fillStyle = '#101214';
        pctx.fillRect(0, 0, 512, 288);
        const font = '"Onest Variable", system-ui, sans-serif';
        pctx.fillStyle = '#8d949b';
        pctx.font = `400 30px ${font}`;
        pctx.fillText(percent >= 100 ? 'Finished' : 'Printing', 36, 62);
        pctx.fillStyle = '#fff';
        pctx.font = `500 104px ${font}`;
        pctx.fillText(`${percent}%`, 30, 172);
        pctx.fillStyle = '#2b2f33';
        pctx.fillRect(36, 218, 440, 14);
        pctx.fillStyle = '#25b35b';
        pctx.fillRect(36, 218, 4.4 * percent, 14);
        panelMap.needsUpdate = true;
    };

    const poseAt = (t: number) => {
        const set = camera.aspect < 0.95 ? TALL : WIDE;
        const i = Math.min(set.length - 2, Math.max(0, Math.floor(t)));
        const f = smoothstep(t - i);
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] = set[i][k] + (set[i + 1][k] - set[i][k]) * f;
    };

    function update(dt: number, still: boolean) {
        poseAt(still ? Math.round(chapter) : chapter);

        let now: number;
        if (job === 'benchy') {
            share += (target - share) * damp(7, dt, still);
            if (Math.abs(target - share) < 0.0004) share = target;
            now = share;
        } else {
            jobShare = still ? 1 : Math.min(1, jobShare + dt / 6.5);
            now = jobShare;
        }
        const { path, part, total } = partFor(job);
        for (const p of parts.values()) p.part.visible = p.part === part;

        // While you aren't scrolling, the nozzle keeps going over its layer.
        const layer = Math.min(path.layers - 1, Math.floor(now * path.layers));
        const done = now >= 0.999;
        const from = path.starts[layer];
        const span = path.starts[layer + 1] - from;
        within = still ? 1 : (within + dt * Math.min(1.2, 90 / Math.max(40, span))) % 1;
        const count = done ? total : from + Math.max(1, Math.floor(span * within));
        part.count = count;

        const height = (done ? path.layers : layer + 1) * path.layerHeight * MM;
        const wantY = NOZZLE - height - (done ? 0.45 : 0.01);
        bedY += (wantY - bedY) * damp(done ? 3 : 12, dt, still);
        bed.position.y = bedY;
        const tip = (count - 1) * 4;
        const nx = done ? 1.35 : path.lines[tip + 2] * MM;
        const nz = done ? -1.35 : -path.lines[tip + 3] * MM;
        const rate = damp(done ? 3 : 22, dt, still);
        head.position.x += (nx - head.position.x) * rate;
        beam.position.z += (nz - beam.position.z) * rate;
        drawTube();

        if (count !== lastCount || !done || still || Math.abs(wantY - bedY) > 0.002) renderer.shadowMap.needsUpdate = true;
        lastCount = count;

        const percent = Math.round(now * 100);
        if (percent !== lastPercent) { lastPercent = percent; drawPanel(percent); }
        if (job === 'benchy' && layer !== lastLayer) { lastLayer = layer; options.onLayer(done ? path.layers : layer + 1, now); }

        const { w, h } = view.viewSize();
        const tall = camera.aspect < 0.95;
        stage.scale.setScalar(Math.min(h * pose.size, w * pose.size * (tall ? 2.15 : 0.7)));
        turn.rotation.set(pose.pitch, pose.yaw + dragYaw, 0);
        if (!dragging) dragYaw += (0 - dragYaw) * damp(2, dt, still);
        door.rotation.y = -pose.door * 1.95;
        // Look at the middle of the machine, or at the print when close.
        const lookY = THREE.MathUtils.lerp(H / 2, NOZZLE - 0.35, pose.look);
        turn.position.set(0, -lookY * Math.cos(pose.pitch), -lookY * Math.sin(pose.pitch));
        stage.position.set(w * pose.x, h * pose.y, 0);
    }
    drawPanel(0);

    // ── Dragging turns the printer ──────────────────────────────────────────
    let dragging = false;
    let px = 0;
    const onDown = (e: PointerEvent) => { dragging = true; px = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
    const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        dragYaw = THREE.MathUtils.clamp(dragYaw + (e.clientX - px) * 0.008, -1.4, 1.4);
        px = e.clientX;
        invalidate();
    };
    const onUp = () => { dragging = false; canvas.style.cursor = ''; invalidate(); };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    return {
        /** `t` is the chapter position, `printed` the share of the boat to show. */
        setScroll(t: number, printed: number) {
            if (t === chapter && printed === target) return;
            chapter = t;
            target = printed;
            invalidate();
        },
        print(next: Job) {
            job = next;
            jobShare = 0;
            within = 0;
            lastPercent = -1;
            plastic.color.set(FILAMENT[next]);
            invalidate();
        },
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        dispose() {
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('pointerup', onUp);
            canvas.removeEventListener('pointercancel', onUp);
            for (const p of parts.values()) p.part.dispose();
            view.dispose();
        },
    };
}
