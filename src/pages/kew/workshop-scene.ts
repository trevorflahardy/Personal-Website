import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, damp, smoothstep } from '@/lib/three-stage';
import { agentById, type AgentId } from './kew-agents';
import { WALK, WORKERS, type Sim, type Task } from './kew-sim';

// A cartoon workshop. Papers with legs are tasks, robots are the worker pool,
// and a robot puts on a different hat for each agent it plays.

const INK = '#1d1433';
const FONT = '"Grandstander Variable", system-ui, sans-serif';

export function createWorkshop(canvas: HTMLCanvasElement, sim: Sim, reducedMotion: boolean) {
    const stage = createStage(canvas, { reducedMotion, fov: 24, distance: 17, update });
    const { renderer, scene, camera } = stage;
    renderer.toneMapping = THREE.NoToneMapping;

    // ---------- Cartoon materials ----------
    const steps = new THREE.DataTexture(new Uint8Array([120, 205, 255]), 3, 1, THREE.RedFormat);
    steps.minFilter = steps.magFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
    const paint = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: steps });
    const outline = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    outline.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.028;');
    };
    const paints = new Map<string, THREE.MeshToonMaterial>();
    const shared = (color: string) => paints.get(color) ?? paints.set(color, paint(color)).get(color)!;

    // One shape with an ink line around it.
    function shape(geo: THREE.BufferGeometry, color: string | THREE.Material, at: [number, number, number] = [0, 0, 0], line = true) {
        if (line && !geo.attributes.normal) geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, typeof color === 'string' ? shared(color) : color);
        mesh.position.set(...at);
        mesh.castShadow = mesh.receiveShadow = true;
        if (line) mesh.add(new THREE.Mesh(geo, outline));
        return mesh;
    }
    const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
    const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 16);
    const ball = (r: number) => new THREE.SphereGeometry(r, 28, 20);
    // Lathe faces point outwards only when the profile runs upwards.
    const turned = (points: [number, number][]) => new THREE.LatheGeometry([...points].sort((a, b) => (points[0][1] > points[points.length - 1][1] ? -1 : 1) * (points.indexOf(a) - points.indexOf(b))).map(([x, y]) => new THREE.Vector2(x, y)), 32);
    const flat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const dark = new THREE.MeshBasicMaterial({ color: INK });

    // ---------- Lettering ----------
    const signs: THREE.Texture[] = [];
    function lettering(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
        const c = document.createElement('canvas');
        c.width = w * 200;
        c.height = h * 200;
        const ctx = c.getContext('2d')!;
        ctx.scale(200, 200);
        draw(ctx, w, h);
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        signs.push(map);
        return map;
    }
    const sign = (text: string, w: number, h: number, size: number, color = INK) => {
        const map = lettering(w, h, (ctx) => {
            ctx.fillStyle = color;
            ctx.font = `800 ${size}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, w / 2, h / 2 + size * 0.06, w * 0.94);
        });
        return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true }));
    };

    // ---------- Room ----------
    const floorMat = paint('#3f6bff');
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 24), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 8.6;
    floor.receiveShadow = true;
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(80, 0.07, 0.07), dark);
    skirting.position.set(0, 0, -3.4);
    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.03;
    sun.position.set(-5, 11, 8);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    const fill = new THREE.AmbientLight('#ffffff', 1.5);
    scene.add(floor, skirting, sun, sun.target, fill);

    // ---------- Hats ----------
    const hats: Record<AgentId, () => THREE.Object3D> = {
        developer: () => {
            const g = new THREE.Group();
            g.add(shape(turned([[0.001, 0.36], [0.2, 0.33], [0.36, 0.18], [0.4, 0.03], [0.54, 0.02], [0.54, -0.03], [0.001, -0.03]]), '#ffd23d'), shape(pill(0.045, 0.42), '#ffd23d', [0, 0.32, 0]));
            g.children[1].rotation.x = Math.PI / 2;
            return g;
        },
        debugger: () => {
            const g = new THREE.Group();
            g.add(shape(turned([[0.001, 0.34], [0.22, 0.36], [0.33, 0.28], [0.36, 0.05], [0.6, 0], [0.6, -0.05], [0.001, -0.05]]), '#c08a52'), shape(turned([[0.001, 0.13], [0.365, 0.13], [0.385, 0.04], [0.001, 0.03]]), INK, [0, 0.02, 0], false));
            return g;
        },
        tester: () => {
            const g = new THREE.Group();
            g.add(shape(turned([[0.001, 0.62], [0.17, 0.62], [0.17, 0.56], [0.11, 0.55], [0.11, 0.36], [0.36, 0.02], [0.33, -0.04], [0.001, -0.04]]), '#dff7ff'), shape(turned([[0.001, 0.17], [0.27, 0.16], [0.375, 0.02], [0.345, -0.03], [0.001, -0.03]]), '#a5d930', [0, 0, 0], false));
            return g;
        },
        security: () => {
            const g = new THREE.Group();
            const peak = shape(turned([[0.001, 0.03], [0.4, 0.02], [0.42, -0.02], [0.001, -0.03]]), INK, [0, 0, 0.26], false);
            g.add(shape(turned([[0.001, 0.32], [0.44, 0.3], [0.5, 0.2], [0.4, 0.08], [0.4, -0.03], [0.001, -0.03]]), '#26346e'), peak, shape(ball(0.075), '#ffd23d', [0, 0.17, 0.44]));
            return g;
        },
        'docs-writer': () => {
            const g = new THREE.Group();
            const beret = shape(ball(0.46), '#e0455a', [0.08, 0.08, 0]);
            beret.scale.set(1, 0.42, 1);
            g.add(beret, shape(pill(0.035, 0.1), '#e0455a', [0.08, 0.3, 0]));
            g.rotation.z = -0.16;
            return g;
        },
        'doc-audit': () => {
            const g = new THREE.Group();
            const board = shape(box(0.95, 0.07, 0.95, 0.03), '#2d2550', [0, 0.24, 0]);
            board.rotation.y = Math.PI / 4;
            g.add(shape(turned([[0.001, 0.2], [0.36, 0.2], [0.38, -0.03], [0.001, -0.03]]), '#2d2550'), board, shape(pill(0.03, 0.22), '#ffd23d', [0.52, 0.1, 0.2]));
            return g;
        },
        'error-finder': () => {
            const g = new THREE.Group();
            for (const side of [-1, 1]) {
                const horn = shape(turned([[0.001, 0.46], [0.05, 0.34], [0.12, 0.12], [0.15, -0.06], [0.001, -0.06]]), '#ffd9d0', [side * 0.3, 0, 0]);
                horn.rotation.z = -side * 0.42;
                g.add(horn);
            }
            return g;
        },
        watcher: () => {
            const g = new THREE.Group();
            const eye = shape(ball(0.2), '#ffffff', [0, 0.5, 0]);
            eye.add(shape(ball(0.09), dark, [0, 0, 0.14], false));
            g.add(shape(pill(0.05, 0.34), '#39c6e8', [0, 0.16, 0]), eye);
            return g;
        },
    };

    // ---------- Workers ----------
    const bodyGeo = pill(0.42, 0.34);
    const headGeo = box(1.02, 0.76, 0.78, 0.28);
    const visorGeo = box(0.78, 0.44, 0.1, 0.05);
    const eyeGeo = new THREE.CircleGeometry(0.075, 24);
    const armGeo = pill(0.1, 0.3);
    const deskTop = box(1.75, 0.13, 0.85, 0.06);
    const legGeo = pill(0.07, 0.55);
    const lidGeo = box(0.72, 0.48, 0.06, 0.03);

    interface Worker {
        root: THREE.Group; robot: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]; arms: THREE.Mesh[]; skin: THREE.MeshToonMaterial;
        hat: { id: AgentId; object: THREE.Object3D; drop: number } | null; wake: number; bubble: THREE.Group; icons: Map<string, THREE.Object3D>; said: string; pop: number;
    }
    const workers: Worker[] = Array.from({ length: WORKERS }, (_, i) => {
        const root = new THREE.Group();
        const robot = new THREE.Group();
        const skin = paint('#ffffff');
        const head = new THREE.Group();
        head.position.y = 1.5;
        const visor = shape(visorGeo, dark, [0, -0.02, 0.36], false);
        const eyes = [-0.19, 0.19].map((x) => { const e = new THREE.Mesh(eyeGeo, flat); e.position.set(x, -0.02, 0.415); e.scale.y = 1.45; return e; });
        head.add(shape(headGeo, skin), visor, ...eyes);
        const arms = [-1, 1].map((side) => { const a = shape(armGeo, skin, [side * 0.46, 0.94, 0.34]); a.rotation.set(1.1, 0, -side * 0.35); return a; });
        robot.add(shape(bodyGeo, skin, [0, 0.62, 0]), head, ...arms);
        robot.position.z = -0.62;

        const lid = shape(lidGeo, '#fff3d6', [0, 1.16, 0.16]);
        lid.rotation.x = -0.22;
        const name = sign(String(i + 1), 0.4, 0.4, 0.34);
        name.position.set(0, 0, 0.034);
        lid.add(name);
        root.add(robot, shape(deskTop, '#fff3d6', [0, 0.86, 0]), lid, ...[-0.72, 0.72].flatMap((x) => [-0.28, 0.28].map((z) => shape(legGeo, '#ff9f1c', [x, 0.4, z]))));

        const bubble = new THREE.Group();
        bubble.position.set(0.1, 2.62, 0);
        bubble.scale.setScalar(0.001);
        const tail = shape(turned([[0.001, 0], [0.09, 0.24], [0.001, 0.25]]), '#ffffff', [-0.22, -0.42, 0]);
        bubble.add(tail, shape(box(1.5, 0.5, 0.12, 0.06), '#ffffff'));
        root.add(bubble);
        scene.add(root);
        return { root, robot, head, eyes, arms, skin, hat: null, wake: 0, bubble, icons: new Map(), said: '', pop: 0 };
    });

    // ---------- Claude's desk and the filing cabinet ----------
    const boss = new THREE.Group();
    const bossBody = new THREE.Group();
    const bossEyes = [-0.18, 0.18].map((x) => { const e = new THREE.Mesh(eyeGeo, dark); e.position.set(x, 0.32, 0.605); e.scale.set(1.1, 1.6, 1); return e; });
    const bossArms = [-1, 1].map((side) => { const a = shape(armGeo, '#ff7f50', [side * 0.62, 0.02, 0.2]); a.rotation.z = -side * 0.7; return a; });
    const bossOutline = new THREE.CatmullRomCurve3([[0.001, 0.86], [0.28, 0.79], [0.5, 0.56], [0.62, 0.2], [0.62, -0.25], [0.42, -0.6], [0.001, -0.7]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    bossBody.add(shape(turned(bossOutline.getPoints(30).map((v): [number, number] => [Math.max(0.001, v.x), v.y])), '#ff7f50'), ...bossEyes, ...bossArms);
    bossBody.position.y = 1.0;
    const badge = shape(box(1.62, 0.42, 0.12, 0.06), '#fff3d6', [0, 0.32, 0.82]);
    const badgeText = sign('Claude Code', 1.55, 0.4, 0.25);
    badgeText.position.z = 0.065;
    badge.add(badgeText);
    const bossLegs = [-0.24, 0.24].map((x) => shape(pill(0.1, 0.2), INK, [x, 0.18, 0], false));
    boss.add(bossBody, badge, ...bossLegs);
    scene.add(boss);

    const cabinet = new THREE.Group();
    const cabinetBody = new THREE.Group();
    cabinetBody.add(shape(box(1.25, 1.7, 0.95, 0.1), '#17b890', [0, 0.87, 0]));
    for (const y of [0.42, 1.0]) cabinetBody.add(shape(box(1.0, 0.44, 0.08, 0.04), '#7fe3c8', [0, y, 0.47]), shape(pill(0.04, 0.2), INK, [0, y, 0.55], false));
    cabinetBody.children.filter((c) => (c as THREE.Mesh).geometry instanceof THREE.CapsuleGeometry).forEach((c) => { c.rotation.z = Math.PI / 2; });
    const label = sign('kew.db', 1.1, 0.34, 0.29, '#ffffff');
    label.position.set(0, 1.47, 0.485);
    cabinetBody.add(label);
    cabinet.add(cabinetBody);
    scene.add(cabinet);
    let gulp = 0;

    // ---------- Papers ----------
    const sheetGeo = box(0.6, 0.74, 0.07, 0.035);
    const pawGeo = pill(0.045, 0.16);
    interface Paper { root: THREE.Group; body: THREE.Group; legs: THREE.Mesh[]; tick: THREE.Object3D; at: THREE.Vector3; from: THREE.Vector3; key: string; hidden: boolean }
    const papers = new Map<number, Paper>();
    const tickMap = lettering(0.5, 0.5, (ctx) => {
        ctx.strokeStyle = '#17b890';
        ctx.lineWidth = 0.11;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(0.1, 0.27); ctx.lineTo(0.21, 0.38); ctx.lineTo(0.41, 0.12); ctx.stroke();
    });
    const tickMat = new THREE.MeshBasicMaterial({ map: tickMap, transparent: true });
    const small = new THREE.CircleGeometry(0.038, 16);
    const plane = new THREE.PlaneGeometry(0.42, 0.42);
    const band = new THREE.PlaneGeometry(0.52, 0.14);

    function makePaper(task: Task): Paper {
        const root = new THREE.Group();
        const body = new THREE.Group();
        body.position.y = 0.62;
        const top = new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: task.agent ? agentById(task.agent).color : '#c9c4d8' }));
        top.position.set(0, 0.24, 0.037);
        const eyes = [-0.1, 0.1].map((x) => { const e = new THREE.Mesh(small, dark); e.position.set(x, 0.03, 0.038); e.scale.y = 1.5; return e; });
        const tick = new THREE.Mesh(plane, tickMat);
        tick.position.set(0.02, -0.16, 0.04);
        tick.visible = false;
        body.add(shape(sheetGeo, '#ffffff'), top, tick, ...eyes);
        const legs = [-0.13, 0.13].map((x) => shape(pawGeo, INK, [x, 0.14, 0], false));
        root.add(body, ...legs);
        scene.add(root);
        const start = spots.boss.clone().add(new THREE.Vector3(0.9, 0, 0.5));
        root.position.copy(start);
        return { root, body, legs, tick, at: start.clone(), from: start.clone(), key: '', hidden: false };
    }
    const dropPaper = (p: Paper) => {
        scene.remove(p.root);
        ((p.body.children[1] as THREE.Mesh).material as THREE.Material).dispose();
    };

    // ---------- Where everything stands ----------
    let upright: boolean | null = null;
    const spots = { desks: [] as THREE.Vector3[], boss: new THREE.Vector3(), cabinet: new THREE.Vector3(), queue: (i: number) => new THREE.Vector3(i, 0, 0), box: { x: 6.6, y0: 0, y1: 3.2 } };
    function arrange() {
        const next = camera.aspect < 0.95;
        if (next === upright) return;
        upright = next;
        const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
        if (upright) {
            spots.desks = [v(-1.25, -3.1), v(1.25, -3.1), v(-1.25, 0.6), v(1.25, 0.6)];
            spots.boss.copy(v(-1.6, 3.7));
            spots.cabinet.copy(v(1.75, 3.6));
            spots.queue = (i) => v(-0.45 + (i % 3) * 0.6, 3.6 + Math.floor(i / 3) * 0.75);
            spots.box = { x: 2.55, y0: -1.1, y1: 3.6 };
        } else {
            spots.desks = [v(-2.45, -0.7), v(-0.2, -1.1), v(2.05, -1.1), v(4.3, -0.7)];
            spots.boss.copy(v(-5.3, 0.9));
            spots.cabinet.copy(v(6.1, 1.0));
            spots.queue = (i) => v(-3.7 + i * 0.78, 1.75);
            spots.box = { x: 6.95, y0: -0.3, y1: 2.9 };
        }
        const back = upright ? -5 : -3.4;
        floor.position.z = back + 12;
        skirting.position.z = back;
        workers.forEach((w, i) => { w.root.position.copy(spots.desks[i]); });
        boss.position.copy(spots.boss);
        boss.rotation.y = 0.18;
        cabinet.position.copy(spots.cabinet);
        cabinet.rotation.y = -0.2;
    }

    let insets = { top: 0, bottom: 0 };
    function frameRoom() {
        arrange();
        const h = canvas.clientHeight;
        if (!h) return;
        const free = Math.max(0.25, (h - insets.top - insets.bottom) / h);
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const { x, y0, y1 } = spots.box;
        const dx = (x + 0.15) / (tan * camera.aspect);
        const tall = upright ? 7.9 : y1 - y0 + 0.9;
        const d = Math.max(dx + (upright ? 3.4 : 1.2), tall / (2 * tan * free));
        const lift = upright ? 0.66 : 0.24; // how far above the floor the camera looks from
        const mid = ((insets.bottom - insets.top) / h) * d * tan; // shift so the room sits between header and controls
        const centre = new THREE.Vector3(upright ? 0.05 : 0.35, (y0 + y1) / 2, upright ? 0.3 : 0);
        const up = new THREE.Vector3(0, Math.cos(lift), -Math.sin(lift));
        centre.addScaledVector(up, -mid);
        camera.position.set(centre.x, centre.y + Math.sin(lift) * d, centre.z + Math.cos(lift) * d);
        camera.lookAt(centre);
    }
    arrange();

    // ---------- Every frame ----------
    const pointer = new THREE.Vector2();
    let clock = 0;
    let cheer = 9;
    let wasFinished = false;

    // Walks between two spots with a waddle, ending in a hop of the given height.
    function walk(p: Paper, to: THREE.Vector3, t: number, hop: number, still: boolean) {
        const k = still ? 1 : Math.min(1, Math.max(0, t));
        const s = smoothstep(k);
        p.root.position.lerpVectors(p.from, to, s);
        const last = Math.min(1, Math.max(0, (k - 0.6) / 0.4));
        p.root.position.y = THREE.MathUtils.lerp(p.from.y, to.y, smoothstep(last)) + Math.sin(last * Math.PI) * hop;
        const going = k > 0 && k < 1 ? 1 : 0;
        const beat = clock * 17 + p.from.x;
        p.legs.forEach((l, i) => { l.rotation.x = going * Math.sin(beat + i * Math.PI) * 0.8; });
        p.body.rotation.z = going * Math.sin(beat) * 0.13;
        p.body.position.y = 0.62 + going * Math.abs(Math.cos(beat)) * 0.07;
        p.root.rotation.y = going ? THREE.MathUtils.clamp((to.x - p.from.x) * 0.5, -0.6, 0.6) : 0;
        p.at.copy(p.root.position);
    }
    const onDesk = (w: number) => spots.desks[w].clone().add(new THREE.Vector3(0.74, 0.92, 0.2));

    function update(dt: number, still: boolean) {
        clock += dt;
        const { tasks } = sim;
        const live = new Set(tasks.map((t) => t.id));
        for (const [id, p] of papers) if (!live.has(id)) { dropPaper(p); papers.delete(id); }

        let queued = 0;
        const home = spots.boss.clone().add(new THREE.Vector3(1.5, 0, 0.55));
        tasks.forEach((t, i) => {
            let p = papers.get(t.id);
            if (!p) { p = makePaper(t); papers.set(t.id, p); }
            const goingHome = sim.homeFor >= 0;
            const key = goingHome ? 'home' : t.state === 'running' ? 'assigned' : t.state;
            const slot = t.state === 'pending' ? queued++ : 0;
            if (key !== p.key) {
                p.from.copy(key === 'home' ? spots.cabinet.clone().add(new THREE.Vector3(-0.3, 0, 0.7)) : p.at);
                if (key === 'done') p.tick.visible = true;
                p.key = key;
            }
            p.root.visible = true;
            p.root.scale.setScalar(1);
            if (key === 'pending') {
                const spot = spots.queue(slot);
                if (t.since < WALK.queue || still) { p.root.visible = t.since > 0; walk(p, spot, t.since / WALK.queue, 0.2, still); } else {
                    // Shuffle up when the line moves.
                    const gap = spot.distanceTo(p.root.position);
                    p.root.position.lerp(spot, damp(6, dt, still));
                    p.legs.forEach((l, n) => { l.rotation.x = Math.sin(clock * 17 + n * Math.PI) * Math.min(0.7, gap * 3); });
                    p.body.position.y = 0.62 + Math.abs(Math.sin(clock * 3 + i)) * 0.03;
                    p.at.copy(p.root.position);
                }
            } else if (key === 'assigned') walk(p, onDesk(t.worker), t.state === 'running' ? 1 : t.since / WALK.desk, 0.7, still);
            else if (key === 'done') {
                const to = spots.cabinet.clone().add(new THREE.Vector3(0, 0.9, 0));
                const k = t.since / WALK.cabinet;
                walk(p, to, k, 1.7, still);
                if (k >= 0.95 || still) { if (!p.hidden) gulp = 1; p.hidden = true; p.root.visible = false; }
            } else {
                const k = (sim.homeFor - i * 0.06) / (WALK.home - 0.5);
                p.root.visible = k > 0 || still;
                walk(p, home.clone().add(new THREE.Vector3((i % (upright ? 3 : 4)) * 0.62, 0, Math.floor(i / (upright ? 3 : 4)) * 0.55 + (upright ? 0 : 0.2))), k, 0.3, still);
            }
        });

        workers.forEach((w, i) => {
            const task = tasks.find((t) => t.worker === i && (t.state === 'assigned' || t.state === 'running'));
            const working = task?.state === 'running';
            w.wake += ((task ? 1 : 0) - w.wake) * damp(7, dt, still);

            // Put the agent's hat on once the task lands.
            const wants = working ? task.agent : null;
            if (wants !== (w.hat?.id ?? null)) {
                if (w.hat) {
                    w.head.remove(w.hat.object);
                    w.hat.object.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
                    w.hat = null;
                }
                if (wants) {
                    const object = hats[wants]();
                    w.head.add(object);
                    w.hat = { id: wants, object, drop: 0 };
                }
            }
            if (w.hat) {
                w.hat.drop = still ? 1 : Math.min(1, w.hat.drop + dt * 2.6);
                const d = w.hat.drop;
                w.hat.object.position.y = 0.4 + (1 - d * d) * 1.6;
                const squash = d >= 1 || still ? 1 : 1 + Math.sin(d * Math.PI) * 0.15;
                w.hat.object.scale.set(1 / squash, squash, 1 / squash);
            }
            w.skin.color.lerp(new THREE.Color(wants ? agentById(wants).color : '#ffffff'), damp(9, dt, still));

            const beat = clock * 15 + i * 2;
            w.arms.forEach((a, n) => { a.rotation.x = 1.1 + (working && !still ? Math.sin(beat + n * Math.PI) * 0.32 : 0); });
            const breathe = still ? 0 : Math.sin(clock * 1.8 + i) * 0.02;
            w.robot.scale.set(1 - breathe * 0.5, 1 + breathe, 1);
            w.head.rotation.z = (1 - w.wake) * (i % 2 ? 0.16 : -0.16);
            w.head.rotation.x = (1 - w.wake) * 0.22 + (working && !still ? Math.sin(beat * 0.5) * 0.04 : 0);
            w.head.rotation.y = THREE.MathUtils.lerp(w.head.rotation.y, w.wake * (working ? 0 : 0.3) + (still ? 0 : pointer.x * 0.12 * w.wake), damp(6, dt, still));
            const blink = !still && (clock * 0.31 + i * 0.37) % 1 < 0.035 ? 0.1 : 1;
            w.eyes.forEach((e) => { e.scale.y = THREE.MathUtils.lerp(0.18, 1.45 * blink, w.wake); });

            // Say which tool it is using.
            const says = working ? task.steps[task.step] : '';
            if (says && says !== w.said) {
                w.icons.forEach((o) => { o.visible = false; });
                let word = w.icons.get(says);
                if (!word) { word = sign(says, 1.4, 0.44, 0.27); word.position.z = 0.066; w.bubble.add(word); w.icons.set(says, word); }
                word.visible = true;
                w.pop = 0;
            }
            w.said = says;
            w.pop = still ? 1 : Math.min(1, w.pop + dt * 4);
            const size = says ? 1 + Math.sin(w.pop * Math.PI) * 0.16 : 0.001;
            w.bubble.scale.setScalar(THREE.MathUtils.lerp(w.bubble.scale.x, size, damp(16, dt, still)));
            w.bubble.visible = w.bubble.scale.x > 0.02;
            w.bubble.position.y = w.hat ? 2.92 : 2.62;
        });

        // Claude sends, waits, then celebrates.
        if (sim.finished && !wasFinished) cheer = 0;
        wasFinished = sim.finished;
        cheer += still ? 9 : dt;
        const joy = Math.exp(-cheer * 1.6);
        const waving = sim.busy ? Math.max(0, 1 - Math.max(...tasks.map((t) => (t.state === 'pending' ? 0 : 1)))) : 0;
        bossBody.position.y = 1.0 + (still ? 0 : Math.sin(clock * 2) * 0.02 + Math.abs(Math.sin(cheer * 9)) * 0.5 * joy);
        const squish = still ? 0 : Math.sin(clock * 2) * 0.015 + Math.sin(cheer * 18) * 0.08 * joy;
        bossBody.scale.set(1 - squish, 1 + squish, 1 - squish);
        bossArms.forEach((a, n) => { a.rotation.z = (n ? -1 : 1) * (0.7 + joy * 1.7) + (n && waving && !still ? -1.2 + Math.sin(clock * 14) * 0.3 : 0); });
        const blink = !still && (clock * 0.27) % 1 < 0.03 ? 0.12 : 1;
        bossEyes.forEach((e) => { e.scale.y = 1.6 * blink; });

        gulp = still ? 0 : Math.max(0, gulp - dt * 2.4);
        const wob = Math.sin(gulp * Math.PI * 3) * gulp * 0.12;
        cabinetBody.scale.set(1 + wob, 1 - wob, 1 + wob);
    }

    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') pointer.set((e.clientX / window.innerWidth) * 2 - 1, 0); };
    window.addEventListener('pointermove', move, { passive: true });
    const observer = new ResizeObserver(() => { frameRoom(); stage.invalidate(); });
    observer.observe(canvas);

    return {
        invalidate: stage.invalidate,
        setNight(on: boolean) {
            scene.background = new THREE.Color(on ? '#6b1f47' : '#ffa8c5');
            floorMat.color.set(on ? '#2438a0' : '#3f6bff');
            sun.intensity = on ? 2.0 : 2.4;
            sun.color.set(on ? '#ffe2b0' : '#ffffff');
            fill.intensity = on ? 0.75 : 1.5;
            stage.invalidate();
        },
        setInsets(top: number, bottom: number) { insets = { top, bottom }; frameRoom(); stage.invalidate(); },
        ready: stage.prepare(),
        onTooSlow: stage.onTooSlow,
        setRunning: stage.setRunning,
        dispose() {
            window.removeEventListener('pointermove', move);
            observer.disconnect();
            stage.dispose(steps, outline, flat, dark, small, plane, band, tickMat, tickMap, ...paints.values(), ...signs);
        },
    };
}
