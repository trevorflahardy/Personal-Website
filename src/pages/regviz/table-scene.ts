import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakeStudio, createStage, damp, smoothstep } from '@/lib/three-stage';
import { RADIUS, along, layoutMachine, tileWidth, type Layout, type Point } from './machine-layout';
import type { Machine, Phase } from './regex-engine';

// The machine laid out on a felt table: ivory discs are states, brass rods are
// moves, and red balls show where the machine is.

export interface TableOptions {
    reducedMotion: boolean;
    onPhase: (index: number) => void;
    onEnd: () => void;
}
export type Rebuild = 'edit' | 'stage'; // the pattern changed, or the same pattern moved to another stage

const DISC_H = 0.16;
const ROD_Y = 0.12;
const BALL = 0.21;
const REST_Y = DISC_H + BALL;
const TILT = 0.6; // radians away from straight down
const FONT = '"Recursive Variable", monospace';

const bounceOut = (t: number) => {
    const c = Math.min(1, Math.max(0, t));
    if (c < 0.6) return (c / 0.6) ** 2;
    const u = (c - 0.6) / 0.4;
    return 1 - 0.1 * 4 * u * (1 - u);
};

interface Disc { group: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; delay: number; drop: boolean; leaving: boolean; ring?: THREE.Mesh; glow: THREE.MeshPhysicalMaterial }
interface Rod { group: THREE.Group; tube: THREE.Mesh; count: number; head: THREE.Mesh; tile: THREE.Mesh; delay: number }
interface Ball { mesh: THREE.Mesh; path: THREE.Vector3[] | null; dies: boolean }

export function createTableScene(canvas: HTMLCanvasElement, options: TableOptions) {
    const stage = createStage(canvas, { reducedMotion: options.reducedMotion, fov: 30, distance: 12, update });
    const { renderer, scene, camera } = stage;
    renderer.toneMappingExposure = 1.05;
    scene.environment = bakeStudio(renderer, '#26352f', [
        { at: [0, 9, 0], size: [9, 3], color: '#fff0d2', power: 7 },
        { at: [-8, 4, 5], size: [4, 5], color: '#ffffff', power: 2 },
        { at: [8, 3, -4], size: [3, 5], color: '#bfe6d6', power: 1.6 },
    ]);

    // ---------- Felt ----------
    const nap = document.createElement('canvas');
    nap.width = nap.height = 256;
    const napCtx = nap.getContext('2d')!;
    const grain = napCtx.createImageData(256, 256);
    for (let i = 0; i < grain.data.length; i += 4) {
        const v = 205 + Math.random() * 50;
        grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = v;
        grain.data[i + 3] = 255;
    }
    napCtx.putImageData(grain, 0, 0);
    const napTexture = new THREE.CanvasTexture(nap);
    napTexture.wrapS = napTexture.wrapT = THREE.RepeatWrapping;
    napTexture.repeat.set(46, 46);
    napTexture.anisotropy = 8;
    napTexture.colorSpace = THREE.SRGBColorSpace;
    const felt = new THREE.MeshStandardMaterial({ map: napTexture, roughness: 1, envMapIntensity: 0.25 });
    const table = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), felt);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    scene.add(table);

    const sky = new THREE.HemisphereLight('#ffffff', '#3b6b56', 1);
    const lamp = new THREE.SpotLight('#ffe9c4', 1, 0, 0.6, 0.85, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.radius = 4;
    lamp.shadow.normalBias = 0.025;
    scene.add(sky, lamp, lamp.target);

    // ---------- Shared parts ----------
    const profile = [[0, 0], [RADIUS - 0.02, 0], [RADIUS, 0.03], [RADIUS, DISC_H - 0.05], [RADIUS - 0.015, DISC_H - 0.02], [RADIUS - 0.05, DISC_H], [0, DISC_H]].map(([x, y]) => new THREE.Vector2(x, y));
    const discGeo = new THREE.LatheGeometry(profile, 56);
    const faceGeo = new THREE.CircleGeometry(RADIUS - 0.06, 40);
    const ringGeo = new THREE.TorusGeometry(RADIUS + 0.075, 0.045, 14, 64);
    const headGeo = new THREE.ConeGeometry(0.11, 0.24, 20);
    const ballGeo = new THREE.SphereGeometry(BALL, 40, 28);
    const wedgeGeo = new THREE.CylinderGeometry(0.27, 0.3, 0.12, 3);
    const brass = new THREE.MeshStandardMaterial({ color: '#d9a54a', metalness: 1, roughness: 0.24 });
    const freeRod = new THREE.MeshStandardMaterial({ color: '#cfd8d3', metalness: 0.6, roughness: 0.4 });
    const red = new THREE.MeshPhysicalMaterial({ color: '#d41f26', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
    const ivory = (glow = 0) => new THREE.MeshPhysicalMaterial({ color: '#f6eedb', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: '#ff9d2e', emissiveIntensity: glow });

    const prints = new Map<string, THREE.CanvasTexture>();
    function print(text: string, w: number, h: number, size: number, slant = false) {
        const key = `${text}|${w}`;
        const known = prints.get(key);
        if (known) return known;
        const c = document.createElement('canvas');
        c.width = Math.round(w * 220);
        c.height = Math.round(h * 220);
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#17352a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${slant ? 'italic ' : ''}700 ${size * 220}px ${FONT}`;
        ctx.fillText(text, c.width / 2, c.height / 2 + size * 14, c.width * 0.9);
        const texture = new THREE.CanvasTexture(c);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        prints.set(key, texture);
        return texture;
    }
    const decal = (geo: THREE.BufferGeometry, text: string, w: number, h: number, size: number) => {
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: print(text, w, h, size), transparent: true, roughness: 1, envMapIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
        mesh.rotation.x = -Math.PI / 2;
        mesh.receiveShadow = true;
        return mesh;
    };

    // ---------- State ----------
    let machine: Machine | null = null;
    let layout: Layout | null = null;
    let upright = false;
    let discs: Disc[] = [];
    let oldDiscs: Disc[] = [];
    let rods: Rod[] = [];
    let wedge: THREE.Mesh | null = null;
    let age = 0;
    let balls: Ball[] = [];
    let phases: Phase[] = [];
    let phaseAt = -1;
    let phaseT = 0;
    let playing = false;
    let ending: 'none' | 'accept' | 'reject' | 'lost' = 'none';
    let endT = 0;
    let insets = { top: 0, bottom: 0 };
    const pointer = new THREE.Vector2();
    const sway = new THREE.Vector2();
    const view = { target: new THREE.Vector3(), distance: 14, ready: false };
    const wanted = { target: new THREE.Vector3(), distance: 14 };

    const spot = (p: Point, y = 0) => new THREE.Vector3(p.x, y, p.y);
    const home = (s: number) => spot(layout!.nodes[s], REST_Y);

    function clearRods() {
        for (const r of rods) {
            scene.remove(r.group);
            r.group.traverse((o) => {
                const { geometry, material } = o as THREE.Mesh;
                if (geometry && geometry !== headGeo) geometry.dispose();
                if (material && material !== brass && material !== freeRod) (material as THREE.Material).dispose();
            });
        }
        rods = [];
    }
    const removeDisc = (d: Disc) => {
        scene.remove(d.group);
        d.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && m !== brass) m.dispose(); });
    };
    const clearBalls = () => { balls.forEach((b) => scene.remove(b.mesh)); balls = []; };
    const addBall = (at: THREE.Vector3): Ball => {
        const mesh = new THREE.Mesh(ballGeo, red);
        mesh.castShadow = true;
        mesh.position.copy(at);
        scene.add(mesh);
        const ball: Ball = { mesh, path: null, dies: false };
        balls.push(ball);
        return ball;
    };

    function makeDisc(s: number, accept: boolean): Pick<Disc, 'group' | 'ring' | 'glow'> {
        const group = new THREE.Group();
        const glow = ivory();
        const body = new THREE.Mesh(discGeo, glow);
        body.castShadow = body.receiveShadow = true;
        const face = decal(faceGeo, String(s + 1), 1, 1, 0.5);
        face.position.y = DISC_H + 0.002;
        group.add(body, face);
        let ring: THREE.Mesh | undefined;
        if (accept) {
            ring = new THREE.Mesh(ringGeo, brass);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 0.1;
            ring.castShadow = true;
            group.add(ring);
        }
        scene.add(group);
        return { group, ring, glow };
    }

    function setMachine(next: Machine, how: Rebuild) {
        const before = machine;
        const spots = discs.map((d) => d.group.position.clone());
        const forward = before && how === 'stage' && ((before.stage === 'nfa' && next.stage === 'dfa') || (before.stage === 'dfa' && next.stage === 'min'));
        const backward = before && how === 'stage' && ((before.stage === 'dfa' && next.stage === 'nfa') || (before.stage === 'min' && next.stage === 'dfa'));

        oldDiscs.forEach(removeDisc);
        oldDiscs = discs;
        clearRods();
        clearBalls();
        phases = [];
        phaseAt = -1;
        playing = false;
        ending = 'none';

        machine = next;
        upright = camera.aspect < 0.85;
        layout = layoutMachine(next, upright);
        const { nodes, routes } = layout;
        const mean = (list: number[]) => list.reduce((v, s) => v.add(spots[s]), new THREE.Vector3()).divideScalar(list.length);

        discs = next.states.map((st, s) => {
            const to = spot(nodes[s]);
            let from = to.clone();
            let drop = false;
            if (forward && st.from.every((f) => spots[f])) from = mean(st.from);
            else if (backward) {
                const holder = before!.states.findIndex((o) => o.from.includes(s));
                if (spots[holder]) from = spots[holder].clone(); else drop = true;
            } else if (spots[s]) from = spots[s].clone();
            else drop = true;
            from.y = 0;
            return { ...makeDisc(s, st.accept), from, to, drop, delay: drop ? 0.05 * Math.max(0, s - spots.length) : 0, leaving: false };
        });
        // Merged states slide into the one that replaces them.
        oldDiscs.forEach((d, s) => {
            d.from = d.group.position.clone();
            const heir = forward ? next.states.findIndex((st) => st.from.includes(s)) : -1;
            d.to = heir >= 0 ? spot(nodes[heir]) : d.from.clone();
            d.to.y = -DISC_H * 1.2;
            d.leaving = true;
        });

        rods = next.edges.map((e, k) => {
            const r = routes[k];
            const group = new THREE.Group();
            const metal = e.set ? brass : freeRod;
            const pts = Array.from({ length: 29 }, (_, i) => spot(along(r, i / 28), ROD_Y));
            const tail = pts[28].clone().sub(pts[26]).normalize();
            pts[28].addScaledVector(tail, -0.2);
            const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, e.set ? 0.045 : 0.03, 8), metal);
            tube.castShadow = true;
            const head = new THREE.Mesh(headGeo, metal);
            head.position.copy(pts[28]).addScaledVector(tail, 0.06);
            head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tail);
            head.castShadow = true;
            const w = tileWidth(e.label);
            const tile = new THREE.Mesh(new RoundedBoxGeometry(w, 0.09, 0.42, 3, 0.04), ivory());
            tile.position.copy(spot(r.label, ROD_Y + 0.045));
            tile.castShadow = tile.receiveShadow = true;
            const faceG = new THREE.PlaneGeometry(w, 0.42);
            const face = decal(faceG, e.label, w, 0.42, e.label.length > 1 ? 0.24 : 0.31);
            face.position.y = 0.047;
            tile.add(face);
            group.add(tube, head, tile);
            scene.add(group);
            return { group, tube, count: tube.geometry.index!.count, head, tile, delay: (how === 'stage' ? 0.55 : 0.3) + Math.min(0.9, k * 0.035) };
        });

        if (!wedge) {
            wedge = new THREE.Mesh(wedgeGeo, brass);
            wedge.castShadow = true;
            scene.add(wedge);
        }
        const s = nodes[next.start];
        wedge.rotation.y = upright ? 0 : Math.PI / 2;
        wedge.position.copy(upright ? spot({ x: s.x, y: s.y - RADIUS - 0.42 }, 0.06) : spot({ x: s.x - RADIUS - 0.42, y: s.y }, 0.06));

        age = 0;
        frameTable();
        stage.invalidate();
    }

    // Finds the closest camera that keeps the whole machine between the header and the controls.
    function frameTable() {
        if (!layout || !canvas.clientHeight) return;
        const { x0, x1, y0, y1 } = layout.box;
        const h = canvas.clientHeight;
        const top = 1 - (2 * insets.top) / h;
        const bottom = -1 + (2 * insets.bottom) / h;
        const side = Math.min(0.94, 1 - 40 / canvas.clientWidth);
        const probe = camera.clone();
        const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => new THREE.Vector3(x, 0.2, y));
        const target = new THREE.Vector3((x0 + x1) / 2, 0, (y0 + y1) / 2);
        for (let d = 8.5; d < 55; d *= 1.035) {
            let box = { l: 0, r: 0, t: 0, b: 0 };
            for (let pass = 0; pass < 3; pass++) {
                aim(probe, target, d, 0, 0);
                probe.updateMatrixWorld();
                const seen = corners.map((c) => c.clone().project(probe));
                box = { l: Math.min(...seen.map((p) => p.x)), r: Math.max(...seen.map((p) => p.x)), t: Math.max(...seen.map((p) => p.y)), b: Math.min(...seen.map((p) => p.y)) };
                const { w: vw, h: vh } = stage.viewSize(d);
                target.x += ((box.l + box.r) / 2) * (vw / 2);
                target.z -= (((box.t + box.b) / 2 - (top + bottom) / 2) * (vh / 2)) / Math.cos(TILT);
            }
            wanted.distance = d;
            wanted.target.copy(target);
            if (box.r - box.l <= side * 2 && box.t - box.b <= top - bottom) break;
        }
        if (!view.ready) { view.distance = wanted.distance * 1.12; view.target.copy(wanted.target); view.ready = true; }
    }
    function aim(cam: THREE.PerspectiveCamera, target: THREE.Vector3, d: number, sx: number, sy: number) {
        const tilt = TILT + sy * 0.07;
        const yaw = sx * 0.09;
        cam.position.set(target.x + Math.sin(yaw) * Math.sin(tilt) * d, Math.cos(tilt) * d, target.z + Math.cos(yaw) * Math.sin(tilt) * d);
        cam.lookAt(target);
    }

    // ---------- Running a string ----------
    const pathOf = (edge: number): THREE.Vector3[] => {
        const e = machine!.edges[edge];
        const r = layout!.routes[edge];
        return [home(e.from), ...Array.from({ length: 21 }, (_, i) => spot(along(r, i / 20), ROD_Y + 0.05 + BALL)), home(e.to)];
    };
    const sitting = (active: number[]) => { clearBalls(); active.forEach((s) => addBall(home(s))); };

    function beginPhase(k: number) {
        const before = k === 0 ? [machine!.start] : phases[k - 1].active;
        sitting(before);
        phaseAt = k;
        phaseT = 0;
        const { moves, active, lost } = phases[k];
        if (lost) return;
        for (const b of [...balls]) b.dies = !active.includes(before[balls.indexOf(b)]) || moves.some((m) => machine!.edges[m].set);
        moves.forEach((m) => { addBall(home(machine!.edges[m].from)).path = pathOf(m); });
    }
    function finish(accepted: boolean) {
        playing = false;
        const last = phases[phases.length - 1];
        sitting(last ? last.active : [machine!.start]);
        ending = accepted ? 'accept' : last?.lost ? 'lost' : 'reject';
        endT = 0;
        options.onEnd();
    }
    let accepted = false;

    const walk = (path: THREE.Vector3[], t: number, out: THREE.Vector3) => {
        const x = Math.min(0.9999, Math.max(0, t)) * (path.length - 1);
        out.lerpVectors(path[Math.floor(x)], path[Math.floor(x) + 1], x % 1);
    };

    function update(dt: number, still: boolean) {
        age += still ? 99 : dt;
        if (canvas.clientWidth && machine && camera.aspect < 0.85 !== upright) { const m = machine; setMachine(m, 'edit'); age = still ? 99 : 0; }

        // Discs glide, drop or merge.
        for (const d of [...discs, ...oldDiscs]) {
            const t = (age - d.delay) / (d.drop ? 0.55 : 0.6);
            d.group.position.lerpVectors(d.from, d.to, smoothstep(t));
            if (d.drop) {
                d.group.visible = t > 0;
                d.group.position.copy(d.to);
                d.group.position.y = 5 * (1 - bounceOut(t));
            }
            if (d.leaving) d.group.scale.setScalar(Math.max(0.001, 1 - smoothstep(t) * 0.25));
        }
        if (oldDiscs.length && age > 0.62) { oldDiscs.forEach(removeDisc); oldDiscs = []; }
        for (const r of rods) {
            const t = smoothstep((age - r.delay) / 0.45);
            r.tube.geometry.setDrawRange(0, Math.floor((t * r.count) / 6) * 6);
            r.tube.visible = t > 0;
            r.head.scale.setScalar(Math.max(0.001, smoothstep((t - 0.85) / 0.15)));
            r.tile.scale.setScalar(Math.max(0.001, smoothstep((t - 0.4) / 0.6)));
        }

        // Balls.
        const settled = age > 0.6;
        if (settled && !balls.length && machine) sitting([machine.start]);
        if (playing) {
            const pace = Math.min(0.62, Math.max(0.2, 9 / phases.length));
            const free = phases[phaseAt] && !phases[phaseAt].moves.some((m) => machine!.edges[m].set);
            phaseT += still ? 9 : dt / (free && !phases[phaseAt].lost ? pace * 0.7 : pace);
            const t = smoothstep(phaseT);
            for (const b of balls) {
                if (b.path) walk(b.path, t, b.mesh.position);
                else if (b.dies) b.mesh.scale.setScalar(Math.max(0.001, 1 - phaseT * 5));
            }
            if (phaseT >= 1.08) {
                options.onPhase(phaseAt);
                if (phaseAt + 1 < phases.length) beginPhase(phaseAt + 1);
                else finish(accepted);
            }
        }
        endT += still ? 9 : dt;
        balls.forEach((b, i) => {
            if (ending === 'accept') b.mesh.position.y = REST_Y + (still ? 0 : Math.abs(Math.sin(endT * 7)) * 0.5 * Math.exp(-endT * 2.4));
            if (ending === 'reject' && !still) b.mesh.position.x = home(phases.length ? phases[phases.length - 1].active[i] : machine!.start).x + Math.sin(endT * 22) * 0.12 * Math.exp(-endT * 4);
            if (ending === 'lost') {
                const from = home(phases[phases.length - 1].active[i]);
                const t = Math.min(1, endT / 0.8);
                const out = 1 - (1 - t) ** 3;
                b.mesh.position.set(from.x + out * 0.55, Math.max(BALL, REST_Y - Math.max(0, t - 0.3) * 1.4), from.z + out * 0.95);
            }
        });

        // Occupied discs warm up; an accepting finish lifts its ring.
        const here = phaseAt >= 0 ? (playing ? [] : phases[phaseAt].active) : [];
        discs.forEach((d, s) => {
            const won = ending === 'accept' && here.includes(s) && machine!.states[s].accept;
            const k = damp(won ? 9 : 6, dt, still);
            d.glow.emissiveIntensity += ((won ? 0.75 : 0) - d.glow.emissiveIntensity) * k;
            if (d.ring) d.ring.position.y += ((won ? 0.34 : 0.1) - d.ring.position.y) * k;
        });

        // Camera and lamp follow the machine.
        const k = damp(3.2, dt, still);
        view.distance += (wanted.distance - view.distance) * k;
        view.target.lerp(wanted.target, k);
        sway.lerp(pointer, damp(3, dt, still));
        aim(camera, view.target, view.distance, still ? 0 : sway.x, still ? 0 : sway.y);
        const reach = view.distance * 0.95;
        lamp.position.set(view.target.x - reach * 0.42, reach, view.target.z - reach * 0.3);
        lamp.target.position.copy(view.target);
        const cam = lamp.shadow.camera as THREE.PerspectiveCamera;
        cam.near = reach * 0.6;
        cam.far = reach * 1.7;
    }

    const move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    const observer = new ResizeObserver(() => { frameTable(); stage.invalidate(); });
    observer.observe(canvas);

    return {
        setMachine,
        /** Rolls through the phases from the start. */
        play(list: Phase[], ok: boolean) {
            phases = list;
            accepted = ok;
            ending = 'none';
            age = Math.max(age, 2.5);
            if (!list.length || options.reducedMotion) { phaseAt = list.length - 1; list.forEach((_, k) => options.onPhase(k)); finish(ok); } else { playing = true; beginPhase(0); }
            stage.invalidate();
        },
        /** Jumps to the moment after a phase; -1 is before the string starts. */
        show(list: Phase[], index: number) {
            phases = list;
            playing = false;
            ending = index >= 0 && list[index].lost ? 'lost' : 'none';
            endT = 9;
            phaseAt = index;
            age = Math.max(age, 2.5);
            if (machine) sitting(index < 0 ? [machine.start] : list[index].active);
            stage.invalidate();
        },
        setNight(on: boolean) {
            felt.color.set(on ? '#0f5a3f' : '#1c7a52');
            sky.intensity = on ? 0.3 : 0.75;
            lamp.intensity = on ? 3.6 : 4;
            lamp.angle = on ? 0.5 : 0.75;
            scene.environmentIntensity = on ? 0.45 : 0.6;
            stage.invalidate();
        },
        setInsets(top: number, bottom: number) {
            insets = { top, bottom };
            frameTable();
            stage.invalidate();
        },
        ready: stage.prepare(),
        onTooSlow: stage.onTooSlow,
        setRunning: stage.setRunning,
        dispose() {
            window.removeEventListener('pointermove', move);
            observer.disconnect();
            stage.dispose(discGeo, faceGeo, ringGeo, headGeo, ballGeo, wedgeGeo, brass, freeRod, red, ...prints.values());
        },
    };
}
export type TableScene = ReturnType<typeof createTableScene>;
