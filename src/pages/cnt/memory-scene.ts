import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakeStudio, createStage, damp } from '@/lib/three-stage';
import type { Cell, Outcome, Zone } from './lessons';

export type MemoryScene = ReturnType<typeof createMemoryScene>;

const ZONES: { id: Zone; label: string; size: number }[] = [
    { id: 'name', label: 'name[8]', size: 8 },
    { id: 'guard', label: 'guard', size: 4 },
    { id: 'frame', label: 'frame pointer', size: 4 },
    { id: 'return', label: 'return address', size: 4 },
];
const CAP: Record<Zone | 'typed' | 'zero', [string, string]> = {
    typed: ['#fbfcfb', '#123d2f'],
    zero: ['#c9d3cf', '#123d2f'],
    name: ['#fbfcfb', '#123d2f'],
    guard: ['#2f9d74', '#ffffff'],
    frame: ['#5f7f8c', '#ffffff'],
    return: ['#c8443f', '#ffffff'],
};
const STEP = 1.06;
const GAP = 0.55;

interface Key { root: THREE.Group; id: string; cell: string; zone: Zone; mode: 'in' | 'gone' | 'thrown'; age: number; v: THREE.Vector3; spin: THREE.Vector3; lift: number }

export function createMemoryScene(canvas: HTMLCanvasElement, { reducedMotion }: { reducedMotion: boolean }) {
    const view = createStage(canvas, { reducedMotion, fov: 24, distance: 30, update });
    const { renderer, scene, camera, invalidate } = view;
    scene.environment = bakeStudio(renderer, '#8d9a96', [
        { at: [-8, 11, 4], size: [7, 5], color: '#ffffff', power: 6 },
        { at: [10, 6, 2], size: [2, 9], color: '#e6fff4', power: 4 },
    ]);
    scene.environmentIntensity = 0.7;
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(-7, 14, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 36 });
    scene.add(key);

    const desk = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: 0.2 }));
    desk.rotation.x = -Math.PI / 2;
    desk.receiveShadow = true;
    scene.add(desk);

    // ── Keycaps ─────────────────────────────────────────────────────────────
    const capGeo = new RoundedBoxGeometry(0.98, 0.62, 0.98, 4, 0.1);
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) + 0.31) / 0.62;
        p.setX(i, p.getX(i) * (1 - 0.17 * t));
        p.setZ(i, p.getZ(i) * (1 - 0.17 * t) - 0.02 * t);
    }
    capGeo.computeVertexNormals();
    const faceGeo = new THREE.PlaneGeometry(0.72, 0.72);
    faceGeo.rotateX(-Math.PI / 2);
    const capMats = new Map<string, THREE.MeshPhysicalMaterial>();
    const capMat = (color: string) => {
        if (!capMats.has(color)) capMats.set(color, new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
        return capMats.get(color)!;
    };
    const faces = new Map<string, THREE.MeshBasicMaterial>();
    const faceMat = (text: string, color: string) => {
        const id = text + color;
        if (!faces.has(id)) {
            const c = document.createElement('canvas');
            c.width = c.height = 160;
            const g = c.getContext('2d')!;
            g.fillStyle = color;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.font = `700 ${text.length > 1 ? 78 : 116}px "Atkinson Hyperlegible Mono Variable", ui-monospace, monospace`;
            g.fillText(text, 80, 86);
            const map = new THREE.CanvasTexture(c);
            map.colorSpace = THREE.SRGBColorSpace;
            map.anisotropy = 8;
            faces.set(id, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
        }
        return faces.get(id)!;
    };

    // ── The rack: one tray per part of the stack ────────────────────────────
    const trayMat = new THREE.MeshPhysicalMaterial({ color: '#15533f', roughness: 0.5, clearcoat: 0.3 });
    const wellMat = new THREE.MeshStandardMaterial({ color: '#0c3528', roughness: 0.75 });
    const rack = new THREE.Group();
    scene.add(rack);
    const wellGeo = new RoundedBoxGeometry(0.94, 0.06, 0.94, 2, 0.03);
    const labelMats: THREE.MeshBasicMaterial[] = [];
    const drawLabels: (() => void)[] = [];
    const makeTray = (z: (typeof ZONES)[number], cols: number) => {
        const g = new THREE.Group();
        const rows = z.size / cols;
        const w = cols * STEP + 0.26;
        const d = rows * STEP + 0.95;
        const body = new THREE.Mesh(new RoundedBoxGeometry(w, 0.5, d, 4, 0.14), trayMat);
        body.position.set(0, 0.25, 0.31);
        body.castShadow = body.receiveShadow = true;
        g.add(body);
        for (let i = 0; i < z.size; i++) {
            const well = new THREE.Mesh(wellGeo, wellMat);
            well.position.set(((i % cols) - (cols - 1) / 2) * STEP, 0.485, (Math.floor(i / cols) - (rows - 1) / 2) * STEP);
            well.receiveShadow = true;
            g.add(well);
        }
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 144;
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        const draw = () => {
            const x = c.getContext('2d')!;
            x.clearRect(0, 0, 1024, 144);
            x.fillStyle = '#ffffff';
            x.font = '600 112px "Atkinson Hyperlegible Next Variable", system-ui';
            x.textBaseline = 'middle';
            x.fillText(z.label, 6, 76);
            map.needsUpdate = true;
        };
        draw();
        drawLabels.push(draw);
        const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
        labelMats.push(mat);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 0.5765), mat);
        label.rotation.x = -Math.PI / 2;
        label.position.set(-w / 2 + 2.05 + 0.18, 0.505, rows * STEP / 2 + 0.36);
        g.add(label);
        rack.add(g);
        return { g, w, d, cols, rows };
    };
    // Wide screens lay memory out in a line, phones stack it in rows of four.
    const sets = [false, true].map((tall) => ZONES.map((z) => makeTray(z, tall ? 4 : z.size)));
    const spots = ZONES.map(() => new THREE.Vector3());

    // ── State ───────────────────────────────────────────────────────────────
    const keys: Key[] = [];
    let cells: Cell[] = [];
    let guard = false;
    let tall = false;
    let guardIn = 0;
    let shake = 0;
    let reveal = 0;
    let result: Outcome | null = null;
    let first = true;
    let time = 0;
    const pointer = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };

    const makeKey = (cell: Cell, id: string, name: string) => {
        const kind = cell.written ? (cell.byte ? 'typed' : 'zero') : cell.zone;
        const [cap, ink] = CAP[kind];
        const text = kind === 'zero' ? '0' : kind === 'typed' ? (cell.byte === 32 ? '␣' : String.fromCharCode(cell.byte!)) : cell.byte!.toString(16).padStart(2, '0');
        const root = new THREE.Group();
        const body = new THREE.Mesh(capGeo, capMat(cap));
        body.castShadow = body.receiveShadow = true;
        const face = new THREE.Mesh(faceGeo, faceMat(text, ink));
        face.position.set(0, 0.314, -0.02);
        root.add(body, face);
        rack.add(root);
        const k: Key = { root, id, cell: name, zone: cell.zone, mode: 'in', age: 0, v: new THREE.Vector3(), spin: new THREE.Vector3(), lift: first ? 0 : 2.2 + Math.random() * 0.9 };
        keys.push(k);
        return k;
    };

    const sync = () => {
        const live = new Map(keys.filter((k) => k.mode === 'in').map((k) => [k.cell, k]));
        const names = new Set<string>();
        for (const c of cells) {
            const name = c.zone + c.at;
            names.add(name);
            const id = c.byte === null ? '' : `${c.written ? 'w' : 'o'}${c.byte}`;
            const old = live.get(name);
            if (old?.id === id) continue;
            if (old) {
                // Original bytes get knocked out by the text. Typed ones just leave.
                old.mode = old.id[0] === 'o' ? 'thrown' : 'gone';
                old.age = 0;
                old.v.set((Math.random() - 0.3) * 4, 6 + Math.random() * 3, -4 - Math.random() * 3);
                old.spin.set(Math.random() * 10 - 5, Math.random() * 6 - 3, Math.random() * 10 - 5);
                if (old.mode === 'thrown') shake = Math.max(shake, 0.35);
            }
            if (id) makeKey(c, id, name);
        }
        for (const [name, k] of live) if (!names.has(name)) { k.mode = 'gone'; k.age = 0; }
        first = false;
    };

    const spotOf = (zone: Zone, at: number, out: THREE.Vector3) => {
        const zi = ZONES.findIndex((z) => z.id === zone);
        const { cols, rows } = sets[+tall][zi];
        return out.set(((at % cols) - (cols - 1) / 2) * STEP, 0.8, (Math.floor(at / cols) - (rows - 1) / 2) * STEP).add(spots[zi]);
    };

    const spot = new THREE.Vector3();
    function update(dt: number, still: boolean) {
        time += dt;
        tall = camera.aspect < 1.25;
        guardIn += (+guard - guardIn) * damp(7, dt, still);
        if (Math.abs(+guard - guardIn) < 0.002) guardIn = +guard;

        // Place the trays end to end, leaving room for the guard as it arrives.
        const set = sets[+tall];
        sets[+!tall].forEach((t) => { t.g.visible = false; });
        const len = set.map((t) => (tall ? t.d : t.w));
        const total = len.reduce((s, l, i) => s + (l + (i ? GAP * (tall ? 0.45 : 1) : 0)) * (i === 1 ? guardIn : 1), 0);
        let at = -total / 2;
        set.forEach((t, i) => {
            const on = i === 1 ? guardIn : 1;
            const gap = i ? GAP * (tall ? 0.45 : 1) : 0;
            at += gap * on;
            const mid = at + (len[i] * on) / 2;
            spots[i].set(tall ? 0 : mid, i === 1 ? (guardIn - 1) * 2.2 : 0, tall ? mid - 0.31 : 0);
            t.g.position.copy(spots[i]);
            t.g.visible = i !== 1 || guardIn > 0.02;
            at += len[i] * on;
        });
        desk.position.y = 0;

        // Frame it from above the desk.
        const spanW = tall ? 5.6 : total * 1.06;
        const spanH = tall ? total * 1.12 + 1 : 7;
        const tilt = tall ? 1.02 : 0.76;
        const fov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2;
        const dist = Math.max(spanW / (fov * camera.aspect), (spanH * Math.sin(tilt)) / fov) + (tall ? 1.5 : 1.6);
        look.x += (pointer.x - look.x) * damp(4, dt, still);
        look.y += (pointer.y - look.y) * damp(4, dt, still);
        const yaw = still ? 0 : look.x * 0.06;
        const pitch = tilt + (still ? 0 : look.y * 0.03);
        camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
        // The canvas reaches up behind the heading so thrown keys aren’t cut off.
        camera.lookAt(0, tall ? 0.5 : 0.4, tall ? 0 : -dist * 0.045);

        shake = Math.max(0, shake - dt * 1.4);
        rack.position.x = still ? 0 : Math.sin(time * 60) * shake * 0.12;
        reveal += ((result ? 1 : 0) - reveal) * damp(8, dt, still);

        for (let i = keys.length - 1; i >= 0; i--) {
            const k = keys[i];
            k.age += dt;
            if (k.mode === 'thrown' && !still) {
                k.v.y -= 22 * dt;
                k.root.position.addScaledVector(k.v, dt);
                k.root.rotation.x += k.spin.x * dt;
                k.root.rotation.y += k.spin.y * dt;
                k.root.rotation.z += k.spin.z * dt;
                k.root.scale.setScalar(Math.max(0.001, 1 - Math.max(0, k.age - 0.9) * 2.5));
                if (k.age > 1.3) { rack.remove(k.root); keys.splice(i, 1); }
                continue;
            }
            if (k.mode !== 'in') {
                const s = still ? 0 : 1 - k.age * 7;
                if (s <= 0) { rack.remove(k.root); keys.splice(i, 1); } else k.root.scale.setScalar(s);
                continue;
            }
            spotOf(k.zone, +k.cell.slice(k.zone.length), spot);
            // Fall in, with one small bounce.
            if (still) k.lift = 0;
            if (k.lift > 0 || k.v.y > 0) {
                k.v.y -= 60 * dt;
                k.lift += k.v.y * dt;
                if (k.lift <= 0) { k.lift = 0; k.v.y = k.v.y < -6 ? 3.2 : 0; }
            }
            k.root.position.copy(spot);
            k.root.position.y += k.lift;
            // Running the function lifts the bytes that decide what happens.
            const matters = result === 'caught' ? k.zone === 'guard' : result === 'bent' ? k.zone === 'frame' : k.zone === 'return';
            if (matters) k.root.position.y += reveal * (0.75 + (still ? 0 : Math.sin(time * 3 + spot.x) * 0.07));
        }
    }

    const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        const r = canvas.getBoundingClientRect();
        pointer.x = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
        pointer.y = THREE.MathUtils.clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    Promise.all(['700 40px "Atkinson Hyperlegible Mono Variable"', '600 40px "Atkinson Hyperlegible Next Variable"'].map((f) => document.fonts.load(f))).then(() => {
        drawLabels.forEach((d) => d());
        // Redraw any keycaps made before the font arrived.
        for (const k of keys.splice(0)) rack.remove(k.root);
        faces.forEach((m) => { m.map?.dispose(); m.dispose(); });
        faces.clear();
        first = true;
        sync();
        invalidate();
    });

    return {
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        setMemory(next: Cell[], withGuard: boolean) {
            cells = next;
            guard = withGuard;
            if (first) guardIn = +guard;
            sync();
            invalidate();
        },
        setResult(next: Outcome | null) {
            result = next;
            if (next && next !== 'fine') shake = 0.6;
            invalidate();
        },
        setNight(on: boolean) {
            trayMat.color.set(on ? '#1d6d53' : '#15533f');
            scene.environmentIntensity = on ? 0.45 : 0.7;
            key.intensity = on ? 1.9 : 2.4;
            invalidate();
        },
        dispose() {
            window.removeEventListener('pointermove', onMove);
            view.dispose(capGeo, faceGeo, ...capMats.values(), ...[...faces.values()].flatMap((m) => [m, m.map!]));
        },
    };
}
