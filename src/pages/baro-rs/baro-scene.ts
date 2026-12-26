import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createFace } from './baro-face';
import { screens, type Mood, type PartId, type ScreenId } from './baro-content';

export type BaroScene = ReturnType<typeof createBaroScene>;

interface Options {
    reducedMotion: boolean;
    onHold: () => void;
    onTouch: () => void;
}

// Where the device sits at each chapter. x and y are fractions of the view.
interface Pose { x: number; y: number; size: number; yaw: number; pitch: number; explode: number }

const WIDE: Pose[] = [
    { x: 0.2, y: 0, size: 0.37, yaw: -0.22, pitch: 0.06, explode: 0 },
    { x: -0.21, y: 0, size: 0.39, yaw: 0.2, pitch: 0.02, explode: 0 },
    { x: 0.215, y: -0.01, size: 0.235, yaw: -0.9, pitch: 0.32, explode: 1 },
];
const TALL: Pose[] = [
    { x: 0, y: 0.19, size: 0.17, yaw: -0.12, pitch: 0.04, explode: 0 },
    { x: 0, y: 0.19, size: 0.17, yaw: 0.12, pitch: 0.02, explode: 0 },
    { x: 0, y: 0.2, size: 0.115, yaw: -0.95, pitch: 0.34, explode: 1 },
];

const LIGHT: Record<Mood, { key: string; keyPower: number; env: number }> = {
    calm: { key: '#fff8ec', keyPower: 1.9, env: 0.62 },
    cold: { key: '#cfe4ff', keyPower: 1.9, env: 0.6 },
    hot: { key: '#ffc58c', keyPower: 2.2, env: 0.6 },
    stuffy: { key: '#f3e6b0', keyPower: 1.8, env: 0.6 },
    dark: { key: '#8ea9ff', keyPower: 0.6, env: 0.17 },
};

const FOV = 26;
const DISTANCE = 9;

const smooth = (t: number) => t * t * (3 - 2 * t);

// Rounded profile spun around the z axis.
const lathe = (points: [number, number][], segments = 96) => {
    const g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), segments);
    g.rotateX(Math.PI / 2);
    return g;
};

// Quarter-circle corner, as profile points.
const corner = (r: number, z: number, radius: number, from: number, to: number, steps = 8): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / steps;
        return [r + Math.cos(a) * radius, z + Math.sin(a) * radius];
    });

// Shallow dome with the screen image laid flat across it.
const domeGeometry = (radius: number, height: number) => {
    const rings = 14;
    const segs = 96;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= rings; i++) {
        const r = (radius * i) / rings;
        for (let j = 0; j <= segs; j++) {
            const a = (j / segs) * Math.PI * 2;
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            pos.push(x, y, height * (1 - (r / radius) ** 2));
            uv.push(0.5 + x / radius / 2, 0.5 + y / radius / 2);
            if (i < rings && j < segs) {
                const p = i * (segs + 1) + j;
                const q = p + segs + 1;
                idx.push(p, q, q + 1, p, q + 1, p + 1);
            }
        }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setIndex(idx);
    out.computeVertexNormals();
    return out;
};

export function createBaroScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion } = options;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
    camera.position.z = DISTANCE;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    room.dispose();
    pmrem.dispose();

    const key = new THREE.DirectionalLight('#fff4e2', 2.4);
    key.position.set(-3.5, 5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 });
    const rim = new THREE.DirectionalLight('#ffffff', 1.3);
    rim.position.set(4, 2, -4);
    scene.add(key, key.target, rim);

    // ── Materials ───────────────────────────────────────────────────────────
    // A little grain keeps the printed case from looking like bare CGI plastic.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 128;
    const gctx = grain.getContext('2d')!;
    const noise = gctx.createImageData(128, 128);
    for (let i = 0; i < noise.data.length; i += 4) {
        const v = 118 + Math.random() * 20;
        noise.data.set([v, v, v, 255], i);
    }
    gctx.putImageData(noise, 0, 0);
    const grainMap = new THREE.CanvasTexture(grain);
    grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
    grainMap.repeat.set(9, 3);

    const shellMat = new THREE.MeshStandardMaterial({ color: '#f2a900', roughness: 0.62, bumpMap: grainMap, bumpScale: 0.6 });
    const gripMat = new THREE.MeshStandardMaterial({ color: '#2b3438', roughness: 0.86 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#c9ced1', roughness: 0.32, metalness: 1 });
    const boardMat = new THREE.MeshStandardMaterial({ color: '#0f5a4a', roughness: 0.5 });
    const chipMat = new THREE.MeshStandardMaterial({ color: '#1b1e21', roughness: 0.45 });
    const creamMat = new THREE.MeshStandardMaterial({ color: '#d9cdb4', roughness: 0.6 });
    const cellMat = new THREE.MeshStandardMaterial({ color: '#aeb8bf', roughness: 0.38, metalness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d9a640', roughness: 0.35, metalness: 1 });
    const cordMat = new THREE.MeshStandardMaterial({ color: '#1f5fa8', roughness: 0.9 });

    const face = createFace();
    const faceTexture = new THREE.CanvasTexture(face.canvas);
    faceTexture.colorSpace = THREE.SRGBColorSpace;
    faceTexture.anisotropy = 8;
    const screenMat = new THREE.MeshPhysicalMaterial({
        color: '#000000', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05,
        emissive: '#ffffff', emissiveIntensity: 1, emissiveMap: faceTexture,
    });

    // ── Model ───────────────────────────────────────────────────────────────
    const stage = new THREE.Group(); // position and size
    const turn = new THREE.Group(); // rotation
    stage.add(turn);
    scene.add(stage);

    const layers: { group: THREE.Group; spread: number; ids: PartId[] }[] = [];
    const layer = (spread: number, ...ids: PartId[]) => {
        const group = new THREE.Group();
        turn.add(group);
        layers.push({ group, spread, ids });
        return group;
    };
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(g, m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        return o;
    };
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.012) =>
        mesh(new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
    const disc = (r: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
        const g = new THREE.CylinderGeometry(r, r, d, 48);
        g.rotateX(Math.PI / 2);
        return mesh(g, m, x, y, z);
    };

    // Front ring
    const bezel = layer(1.62, 'case');
    bezel.add(mesh(lathe([
        [0.985, 0.0],
        ...corner(0.9, 0.2, 0.085, 0, Math.PI / 2),
        ...corner(0.85, 0.265, 0.02, Math.PI / 2, Math.PI),
        [0.81, 0.2], [0.81, 0.0], [0.985, 0.0],
    ]), shellMat));
    for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.075;
        bezel.add(disc(0.014, 0.02, chipMat, Math.cos(a) * 0.905, Math.sin(a) * 0.905, 0.281));
    }

    // Screen
    const display = layer(1.12, 'display');
    const screen = mesh(domeGeometry(0.835, 0.035), screenMat, 0, 0, 0.215);
    // A shallow dome that receives shadows shows stray lines at small sizes.
    screen.castShadow = screen.receiveShadow = false;
    display.add(screen, disc(0.825, 0.05, chipMat, 0, 0, 0.188), disc(0.62, 0.03, metalMat, 0, 0, 0.15));
    display.add(box(0.26, 0.2, 0.012, goldMat, 0, -0.62, 0.14));

    // Circuit board. The brain, sensors and GPS are separate so they can lift.
    const board = layer(0.18);
    board.add(disc(0.8, 0.035, boardMat, 0, 0, 0.07));
    const seeds: [number, number, number, number][] = [
        [-0.52, -0.3, 0.09, 0.06], [-0.38, -0.44, 0.07, 0.07], [0.1, -0.12, 0.12, 0.12], [0.3, -0.2, 0.06, 0.04],
        [0.02, -0.34, 0.05, 0.08], [-0.2, -0.24, 0.05, 0.05], [0.62, 0.02, 0.05, 0.09], [-0.66, 0.02, 0.05, 0.1],
    ];
    seeds.forEach(([x, y, w, h]) => board.add(box(w, h, 0.03, chipMat, x, y, 0.1)));
    for (let i = 0; i < 26; i++) {
        const a = i * 2.39996;
        const r = 0.2 + (i / 26) * 0.52;
        board.add(box(0.03, 0.018, 0.014, i % 3 ? creamMat : goldMat, Math.cos(a) * r, Math.sin(a) * r, 0.092, 0.003));
    }
    board.add(box(0.3, 0.26, 0.035, metalMat, -0.02, -0.58, 0.1));

    const brain = layer(0.18, 'brain');
    brain.add(box(0.36, 0.42, 0.02, chipMat, -0.3, 0.3, 0.097), box(0.31, 0.29, 0.05, metalMat, -0.3, 0.25, 0.115));
    for (let i = 0; i < 5; i++) brain.add(box(0.02, 0.07, 0.006, goldMat, -0.42 + i * 0.06, 0.455, 0.11, 0.002));

    const sensors = layer(0.18, 'sensors');
    sensors.add(box(0.21, 0.21, 0.11, metalMat, 0.42, -0.42, 0.145), disc(0.05, 0.004, chipMat, 0.42, -0.42, 0.202));
    sensors.add(box(0.09, 0.09, 0.04, metalMat, 0.2, -0.56, 0.11), box(0.07, 0.07, 0.035, creamMat, 0.6, -0.22, 0.107));
    sensors.add(box(0.1, 0.07, 0.035, creamMat, -0.25, -0.46, 0.107));

    const gps = layer(0.18, 'gps');
    gps.add(box(0.32, 0.32, 0.09, creamMat, 0.32, 0.34, 0.132), box(0.24, 0.24, 0.006, metalMat, 0.32, 0.34, 0.18, 0.002));

    // Battery and speaker
    const battery = layer(-0.7, 'battery');
    battery.add(box(0.82, 0.98, 0.16, cellMat, -0.14, 0, -0.08, 0.05), box(0.82, 0.12, 0.165, goldMat, -0.14, 0.42, -0.08, 0.02));
    battery.add(disc(0.19, 0.12, chipMat, 0.5, 0, -0.08), disc(0.1, 0.13, metalMat, 0.5, 0, -0.08));

    // Back cup, with grips and a cord to hang it by
    const back = layer(-1.5, 'case');
    back.add(mesh(lathe([
        [0.985, 0.0],
        ...corner(0.845, -0.14, 0.14, 0, -Math.PI / 2, 12),
        [0, -0.28], [0, -0.24], [0.82, -0.24], [0.9, -0.16], [0.9, 0.0], [0.985, 0.0],
    ]), shellMat));
    const gripGeo = new RoundedBoxGeometry(0.075, 0.17, 0.3, 3, 0.03);
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
        const g = mesh(gripGeo, gripMat, Math.cos(a) * 0.975, Math.sin(a) * 0.975, -0.05);
        g.rotation.z = a;
        back.add(g);
    }
    const loopGeo = new THREE.TorusGeometry(0.115, 0.045, 20, 48);
    back.add(mesh(loopGeo, shellMat, 0, 1.06, -0.06));
    const cordCurve = new THREE.CatmullRomCurve3([
        [0, 0.97, -0.06], [0.05, 1.08, 0.06], [0.13, 1.3, 0.02], [0.1, 1.56, -0.04], [0, 1.64, -0.06],
        [-0.1, 1.56, -0.06], [-0.13, 1.3, -0.1], [-0.05, 1.08, -0.17],
    ].map((p) => new THREE.Vector3(...(p as [number, number, number]))), true);
    back.add(mesh(new THREE.TubeGeometry(cordCurve, 90, 0.028, 12, true), cordMat));

    const insides: THREE.Object3D[] = [board, brain, sensors, gps, battery, ...display.children.filter((o) => o !== screen)];

    // Small parts share materials, so give each its own copy to light up.
    const glow = new Map<PartId, THREE.MeshStandardMaterial[]>();
    ([['brain', brain], ['sensors', sensors], ['gps', gps]] as [PartId, THREE.Group][]).forEach(([id, group]) => {
        glow.set(id, group.children.map((o) => {
            const m = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
            m.emissive.set('#ffb400');
            m.emissiveIntensity = 0;
            (o as THREE.Mesh).material = m;
            return m;
        }));
    });

    // Soft pool of shade under the device
    const pool = document.createElement('canvas');
    pool.width = pool.height = 128;
    const pctx = pool.getContext('2d')!;
    const fade = pctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(10,20,26,0.42)');
    fade.addColorStop(0.5, 'rgba(10,20,26,0.14)');
    fade.addColorStop(1, 'rgba(10,20,26,0)');
    pctx.fillStyle = fade;
    pctx.fillRect(0, 0, 128, 128);
    const poolTexture = new THREE.CanvasTexture(pool);
    const shade = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 0.42),
        new THREE.MeshBasicMaterial({ map: poolTexture, transparent: true, depthWrite: false, toneMapped: false }),
    );
    shade.position.set(0, -1.32, -0.6);
    stage.add(shade);

    // ── State ───────────────────────────────────────────────────────────────
    let mood: Mood = 'calm';
    let chapter = 0;
    let shownScreen: ScreenId | 'face' = 'face';
    let part: PartId | null = null;
    let running = false;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let shakeAt = -10;
    let dragYaw = 0;
    let dragPitch = 0;
    let lookX = 0;
    let lookY = 0;
    const pose: Pose = { ...WIDE[0] };
    const lift = new Map<PartId, number>();
    const tint = new THREE.Color();
    const textures = new Map<ScreenId, THREE.Texture>();
    const loader = new THREE.TextureLoader();

    const loadScreen = (id: ScreenId) => {
        const have = textures.get(id);
        if (have) return have;
        const t = loader.load(screens.find((s) => s.id === id)!.src, () => invalidate());
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        textures.set(id, t);
        return t;
    };

    const poseAt = (t: number, out: Pose) => {
        const set = camera.aspect < 0.95 ? TALL : WIDE;
        const i = Math.min(set.length - 2, Math.max(0, Math.floor(t)));
        const f = smooth(Math.min(1, Math.max(0, t - i)));
        for (const k of Object.keys(out) as (keyof Pose)[]) out[k] = set[i][k] + (set[i + 1][k] - set[i][k]) * f;
    };

    const render = (dt: number) => {
        const still = reducedMotion;
        clock += dt;
        const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-rate * dt));

        poseAt(still ? Math.round(chapter) : chapter, pose);
        const viewH = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        const viewW = viewH * camera.aspect;
        // Narrow windows are limited by width, wide ones by height.
        const scale = Math.min(viewH * pose.size, viewW * (camera.aspect < 0.95 ? pose.size * 1.9 : pose.size * 0.62));
        const bob = still ? 0 : Math.sin(clock * 1.1) * 0.02;
        const since = clock - shakeAt;
        const jolt = still || since > 0.9 ? 0 : Math.sin(since * 42) * (1 - since / 0.9);
        const shiver = !still && mood === 'cold' && pose.explode < 0.1 ? Math.sin(clock * 51) * 0.006 : 0;
        stage.position.set(viewW * pose.x + jolt * 0.16 + shiver, viewH * pose.y + bob, 0);
        stage.scale.setScalar(scale);

        const facing = 1 - pose.explode;
        turn.rotation.y = pose.yaw + dragYaw + lookX * 0.2 * facing;
        turn.rotation.x = pose.pitch + dragPitch + lookY * 0.12 * facing;
        turn.rotation.z = jolt * 0.2;
        if (!dragging) {
            dragYaw += (0 - dragYaw) * ease(2.2);
            dragPitch += (0 - dragPitch) * ease(2.2);
        }

        // Closed, the insides only cost time and leak stray pixels at edges.
        const open = pose.explode > 0.002;
        for (const o of insides) o.visible = open;

        for (const l of layers) {
            l.group.position.z = l.spread * pose.explode;
            const id = l.ids[0];
            if (!id) continue;
            const v = lift.get(id) ?? 0;
            const next = v + ((part === id ? 1 : 0) - v) * ease(9);
            lift.set(id, next);
            // Parts on the board rise off it; everything else slides upward.
            const onBoard = id === 'brain' || id === 'sensors' || id === 'gps';
            if (onBoard) {
                l.group.position.z += next * 0.24 * pose.explode;
                glow.get(id)!.forEach((m) => { m.emissiveIntensity = next * 0.55 * pose.explode; });
            }
            else l.group.position.y = next * (id === 'case' ? 0.1 : 0.3) * pose.explode;
        }
        // On phones the text sits where the shade would fall.
        shade.visible = camera.aspect >= 0.95;
        (shade.material as THREE.MeshBasicMaterial).opacity = facing;

        const lit = LIGHT[mood];
        key.color.lerp(tint.set(lit.key), ease(3));
        key.intensity += (lit.keyPower - key.intensity) * ease(3);
        scene.environmentIntensity += (lit.env - scene.environmentIntensity) * ease(3);
        rim.intensity = key.intensity * 0.55;

        if (shownScreen === 'face') {
            face.draw(dt, lookX, lookY, still);
            faceTexture.needsUpdate = true;
        }
        renderer.render(scene, camera);
    };

    const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - last) / 1000 || 0);
        last = t;
        render(dt);
    };

    // With reduced motion nothing loops: a frame is drawn only on a change.
    let queued = 0;
    function invalidate() {
        if (!reducedMotion || queued) return;
        queued = requestAnimationFrame(() => { queued = 0; render(0); });
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    let dragging = false;
    let moved = 0;
    let px = 0;
    let py = 0;
    let holdTimer = 0;
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector2();

    const overDevice = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(point, camera);
        return ray.intersectObject(turn, true).length > 0;
    };

    const onMove = (e: PointerEvent) => {
        if (dragging) {
            const dx = e.clientX - px;
            const dy = e.clientY - py;
            moved += Math.abs(dx) + Math.abs(dy);
            if (moved > 8) clearTimeout(holdTimer);
            dragYaw += dx * 0.008;
            dragPitch = THREE.MathUtils.clamp(dragPitch + dy * 0.006, -0.9, 0.9);
            px = e.clientX;
            py = e.clientY;
            invalidate();
        }
        if (reducedMotion) return;
        const r = canvas.getBoundingClientRect();
        const cx = r.left + r.width * (0.5 + pose.x);
        const cy = r.top + r.height * (0.5 - pose.y);
        lookX = THREE.MathUtils.clamp((e.clientX - cx) / (r.width * 0.35), -1, 1);
        lookY = THREE.MathUtils.clamp((e.clientY - cy) / (r.height * 0.4), -1, 1);
        if (e.target === canvas && !dragging) canvas.style.cursor = overDevice(e) ? 'grab' : '';
    };
    const onDown = (e: PointerEvent) => {
        if (!overDevice(e)) return;
        dragging = true;
        moved = 0;
        px = e.clientX;
        py = e.clientY;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
        clearTimeout(holdTimer);
        holdTimer = window.setTimeout(() => { moved = 99; options.onHold(); }, 480);
    };
    const onUp = () => {
        if (!dragging) return;
        dragging = false;
        clearTimeout(holdTimer);
        canvas.style.cursor = 'grab';
        if (moved < 8) { face.poke(); options.onTouch(); }
        if (reducedMotion) invalidate();
    };
    const onLeave = () => { lookX = lookY = 0; };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    return {
        setMood(next: Mood) { mood = next; face.setMood(next); invalidate(); },
        setChapter(t: number) { if (t !== chapter) { chapter = t; invalidate(); } },
        setPart(next: PartId | null) { part = next; invalidate(); },
        setScreen(next: ScreenId | 'face') {
            shownScreen = next;
            screenMat.emissiveMap = next === 'face' ? faceTexture : loadScreen(next);
            invalidate();
        },
        preloadScreens() { screens.forEach((s) => loadScreen(s.id)); },
        shake() { shakeAt = clock; face.shake(); invalidate(); },
        setRunning(on: boolean) {
            if (on === running) return;
            running = on;
            cancelAnimationFrame(raf);
            if (on && !reducedMotion) { last = performance.now(); raf = requestAnimationFrame(loop); }
            if (on) invalidate();
        },
        dispose() {
            cancelAnimationFrame(raf);
            cancelAnimationFrame(queued);
            clearTimeout(holdTimer);
            observer.disconnect();
            window.removeEventListener('pointermove', onMove);
            document.documentElement.removeEventListener('pointerleave', onLeave);
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointerup', onUp);
            canvas.removeEventListener('pointercancel', onUp);
            scene.traverse((o) => {
                if (!(o instanceof THREE.Mesh)) return;
                o.geometry.dispose();
                (o.material as THREE.Material).dispose();
            });
            [grainMap, faceTexture, poolTexture, ...textures.values()].forEach((t) => t.dispose());
            environment.dispose();
            key.dispose();
            renderer.dispose();
        },
    };
}
