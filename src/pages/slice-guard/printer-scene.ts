import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage, damp, smoothstep } from '@/lib/three-stage';
import { gear, helmet, loadBenchy, planter, type Toolpath } from './toolpath';

export type PrinterScene = Awaited<ReturnType<typeof createPrinterScene>>;
export type Job = 'benchy' | 'planter' | 'gear' | 'helmet';

interface Options {
    reducedMotion: boolean;
    /** Called when the layer being printed changes. */
    onLayer: (layer: number, share: number) => void;
}

const MM = 1 / 20; // scene units per millimetre
const BED = 0.62; // height of the bed's surface

interface Pose { x: number; y: number; size: number; yaw: number; pitch: number; follow: number }
const WIDE: Pose[] = [
    { x: -0.205, y: -0.05, size: 0.108, yaw: 0.5, pitch: 0.2, follow: 0 },
    { x: -0.25, y: -0.02, size: 0.205, yaw: 0.72, pitch: 0.62, follow: 1 },
    { x: -0.21, y: -0.05, size: 0.108, yaw: 0.42, pitch: 0.24, follow: 0 },
];
const TALL: Pose[] = [
    { x: 0, y: 0.155, size: 0.062, yaw: 0.5, pitch: 0.24, follow: 0 },
    { x: 0, y: 0.27, size: 0.088, yaw: 0.72, pitch: 0.62, follow: 1 },
    { x: 0, y: 0.21, size: 0.058, yaw: 0.42, pitch: 0.24, follow: 0 },
];

const INK = '#23123f';
const FILAMENT: Record<Job, string> = { benchy: '#ffcb3d', planter: '#45d69c', gear: '#ff8fc0', helmet: '#8fc7ff' };

export async function createPrinterScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion } = options;
    const benchy = await loadBenchy();
    const view = createStage(canvas, { reducedMotion, ownShadows: true, update });
    const { renderer, scene, camera, invalidate } = view;
    renderer.toneMapping = THREE.NoToneMapping; // flat, poster-like colour

    // ── Cartoon materials: three steps of light and an ink outline ──────────
    const ramp = new THREE.DataTexture(new Uint8Array([70, 165, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
    const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
    const shell = toon('#7b5cff');
    const shellDark = toon('#5638cf');
    const white = toon('#fff7ec');
    const orange = toon('#ff6f3c');
    const steel = toon('#d5d0ea');
    const plate = toon('#40306f');
    const plastic = toon(FILAMENT.benchy);

    const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    ink.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.035;');
    };

    // Outlines need one shared normal per corner, or they split at hard edges.
    const hull = (g: THREE.BufferGeometry) => {
        const bare = new THREE.BufferGeometry();
        bare.setAttribute('position', g.getAttribute('position'));
        bare.setIndex(g.index);
        const joined = mergeVertices(bare, 1e-3);
        joined.computeVertexNormals();
        return joined;
    };

    const key = new THREE.DirectionalLight('#ffffff', 2.3);
    key.position.set(-3, 8, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 1;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -5, near: 0.5, far: 20 });
    const fill = new THREE.HemisphereLight('#ffffff', '#a58cff', 1.05);

    const stage = new THREE.Group();
    const turn = new THREE.Group();
    stage.add(turn);
    scene.add(stage, fill);
    turn.add(key, key.target);

    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, outline = true) => {
        const o = new THREE.Mesh(g, m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        if (outline) o.add(new THREE.Mesh(hull(g), ink));
        parent.add(o);
        return o;
    };
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.1) =>
        add(parent, new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
    const rod = (parent: THREE.Object3D, r: number, l: number, m: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y') => {
        const g = new THREE.CylinderGeometry(r, r, l, 28);
        if (axis === 'x') g.rotateZ(Math.PI / 2);
        if (axis === 'z') g.rotateX(Math.PI / 2);
        return add(parent, g, m, x, y, z);
    };

    // ── Printer ─────────────────────────────────────────────────────────────
    const TOP = 4.5;
    box(turn, 5.3, 0.62, 3.9, shell, 0, -0.02, 0, 0.24);
    for (const [x, z] of [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]]) box(turn, 0.5, 0.2, 0.5, shellDark, x, -0.4, z, 0.08);
    for (const x of [-2.3, 2.3]) {
        box(turn, 0.46, TOP, 0.56, shell, x, 0.2 + TOP / 2, -0.5, 0.16);
        rod(turn, 0.05, TOP - 0.7, steel, x * 0.86, 0.2 + TOP / 2, -0.32);
    }
    box(turn, 5.2, 0.5, 0.66, shell, 0, TOP + 0.3, -0.5, 0.2);
    // Spool of filament on top
    const spool = new THREE.Group();
    spool.position.set(-1.1, TOP + 1.22, -0.5);
    turn.add(spool);
    rod(spool, 0.72, 0.1, white, 0, 0, -0.25, 'z');
    rod(spool, 0.58, 0.42, plastic, 0, 0, 0, 'z');
    rod(spool, 0.72, 0.1, white, 0, 0, 0.25, 'z');
    rod(spool, 0.16, 0.7, shellDark, 0, 0, 0, 'z');
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const hole = add(spool, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20).rotateX(Math.PI / 2), shellDark, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.305, false);
        hole.castShadow = false;
    }
    // Little screen on the front
    const panel = document.createElement('canvas');
    panel.width = 256;
    panel.height = 96;
    const pctx = panel.getContext('2d')!;
    const panelMap = new THREE.CanvasTexture(panel);
    panelMap.colorSpace = THREE.SRGBColorSpace;
    box(turn, 1.5, 0.42, 0.1, white, 0, 0, 1.96, 0.06);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.3), new THREE.MeshBasicMaterial({ map: panelMap }));
    glass.position.set(0, 0, 2.016);
    turn.add(glass);
    rod(turn, 0.15, 0.14, orange, 1.7, 0, 1.98, 'z');

    // Bed, which slides front to back and carries the print
    const bed = new THREE.Group();
    turn.add(bed);
    box(bed, 3.7, 0.12, 3.3, plate, 0, BED - 0.07, 0, 0.05);
    box(bed, 3.5, 0.1, 0.26, orange, 0, BED - 0.16, 1.52, 0.04);

    // Gantry with the print head
    const gantry = new THREE.Group();
    turn.add(gantry);
    rod(gantry, 0.06, 4.3, steel, 0, 0.62, -0.24, 'x');
    rod(gantry, 0.06, 4.3, steel, 0, 0.36, -0.24, 'x');
    for (const x of [-2.02, 2.02]) box(gantry, 0.42, 0.66, 0.5, white, x, 0.48, -0.26, 0.1);
    const head = new THREE.Group();
    gantry.add(head);
    box(head, 0.78, 0.82, 0.62, orange, 0, 0.62, 0.02, 0.14);
    rod(head, 0.25, 0.06, white, 0, 0.66, 0.35, 'z');
    const blades = new THREE.Group();
    blades.position.set(0, 0.66, 0.392);
    head.add(blades);
    for (let i = 0; i < 4; i++) {
        const b = add(blades, new THREE.PlaneGeometry(0.11, 0.2), new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide }), 0, 0, 0, false);
        b.castShadow = false;
        b.geometry.translate(0.02, 0.11, 0);
        b.rotation.z = (i / 4) * Math.PI * 2;
    }
    box(head, 0.3, 0.12, 0.3, shellDark, 0, 0.17, 0, 0.04);
    add(head, new THREE.CylinderGeometry(0.11, 0.025, 0.12, 20), white, 0, 0.06, 0);

    // Filament from the spool to the head, redrawn as the head moves
    const TUBE_POINTS = 26;
    const tubePath = new THREE.QuadraticBezierCurve3();
    const tubeMat = plastic;
    const tube = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat);
    turn.add(tube);
    const drawTube = () => {
        tubePath.v0.set(head.position.x, gantry.position.y + 1.02, 0.02);
        tubePath.v2.set(-0.55, TOP + 1.2, -0.45);
        tubePath.v1.set(head.position.x * 0.6 + 0.5, TOP + 1.7, 0.1);
        tube.geometry.dispose();
        tube.geometry = new THREE.TubeGeometry(tubePath, TUBE_POINTS, 0.034, 8);
    };

    // Everything stands on an invisible desk that only shows shadow.
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: INK, opacity: 0.3 }));
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.5;
    desk.receiveShadow = true;
    turn.add(desk);

    // ── The print itself: one stretched bead per line of G-code ─────────────
    const beadGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, false);
    beadGeo.rotateY(Math.PI / 6);
    beadGeo.rotateZ(Math.PI / 2);
    const makePart = (path: Toolpath) => {
        const total = path.starts[path.layers];
        const part = new THREE.InstancedMesh(beadGeo, plastic, total);
        const m = part.instanceMatrix.array as Float32Array;
        const h = path.layerHeight * MM * 1.35;
        const w = path.bead * MM * 1.12;
        for (let l = 0; l < path.layers; l++) {
            const y = BED + (l + 0.5) * path.layerHeight * MM;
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
    let target = 0; // share of the benchy asked for by the scroll position
    let share = 0;
    let job: Job = 'benchy';
    let jobShare = 1;
    let within = 0; // how far through the current layer the nozzle is
    let clock = 0;
    let lastLayer = -1;
    let lastCount = -1;
    let lastPercent = -1;
    let dragYaw = 0;
    let gantryY = BED;
    const pose: Pose = { ...WIDE[0] };

    const drawPanel = (percent: number) => {
        pctx.fillStyle = '#1c0f38';
        pctx.fillRect(0, 0, 256, 96);
        pctx.fillStyle = '#4b3a80';
        pctx.fillRect(16, 60, 224, 18);
        pctx.fillStyle = '#ffe07a';
        pctx.fillRect(16, 60, 2.24 * percent, 18);
        pctx.font = '800 40px "Baloo 2 Variable", sans-serif';
        pctx.fillText(percent >= 100 ? 'Done!' : `${percent}%`, 16, 46);
        panelMap.needsUpdate = true;
    };

    const poseAt = (t: number) => {
        const set = camera.aspect < 0.95 ? TALL : WIDE;
        const i = Math.min(set.length - 2, Math.max(0, Math.floor(t)));
        const f = smoothstep(t - i);
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] = set[i][k] + (set[i + 1][k] - set[i][k]) * f;
    };

    function update(dt: number, still: boolean) {
        clock += dt;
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

        const height = done ? path.layers * path.layerHeight * MM : (layer + 1) * path.layerHeight * MM;
        const wantY = Math.min(TOP - 1.2, BED + height + (done ? 0.75 : 0.02));
        gantryY += (wantY - gantryY) * damp(done ? 3 : 12, dt, still);
        gantry.position.y = gantryY;
        const tip = (count - 1) * 4;
        const nx = done ? 1.45 : path.lines[tip + 2] * MM;
        const nz = done ? -0.5 : -path.lines[tip + 3] * MM;
        head.position.x += (nx - head.position.x) * damp(done ? 3 : 22, dt, still);
        bed.position.z += (-nz - bed.position.z) * damp(done ? 3 : 22, dt, still);
        if (!still && !done) { blades.rotation.z -= dt * 14; spool.rotation.z = -now * 14 - clock * 0.12; }
        drawTube();

        const moved = count !== lastCount || !done || still;
        lastCount = count;
        if (moved || Math.abs(wantY - gantryY) > 0.002) renderer.shadowMap.needsUpdate = true;

        const percent = Math.round(now * 100);
        if (percent !== lastPercent) { lastPercent = percent; drawPanel(percent); }
        if (job === 'benchy' && layer !== lastLayer) { lastLayer = layer; options.onLayer(done ? path.layers : layer + 1, now); }

        const { w, h } = view.viewSize();
        const tall = camera.aspect < 0.95;
        const size = Math.min(h * pose.size, w * pose.size * (tall ? 2.15 : 0.7));
        stage.scale.setScalar(size);
        turn.rotation.set(pose.pitch, pose.yaw + dragYaw + (still ? 0 : Math.sin(clock * 0.35) * 0.05), 0);
        if (!dragging) dragYaw += (0 - dragYaw) * damp(2, dt, still);
        // Follow the nozzle in close-up, or sit on the middle of the machine.
        const middle = THREE.MathUtils.lerp(2.35, gantryY + 0.25, pose.follow);
        turn.position.set(0, -middle * Math.cos(pose.pitch), -middle * Math.sin(pose.pitch));
        stage.position.set(w * pose.x, h * pose.y, 0);
    }
    drawPanel(0);

    // ── Dragging turns the printer ──────────────────────────────────────────
    let dragging = false;
    let px = 0;
    const onDown = (e: PointerEvent) => { dragging = true; px = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
    const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        dragYaw = THREE.MathUtils.clamp(dragYaw + (e.clientX - px) * 0.008, -2.4, 2.4);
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
            view.dispose(ramp);
        },
    };
}
