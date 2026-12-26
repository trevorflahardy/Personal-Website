import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage, damp, smoothstep } from '@/lib/three-stage';
import { people, type Person } from './family';
import { alongBranch, layoutFamily, threadLine } from './family-layout';
import { findPath } from './relationship';

export type TreeScene = ReturnType<typeof createTreeScene>;

interface Options {
    reducedMotion: boolean;
    /** Reports where each person is on screen, in CSS pixels. */
    onPlace: (id: string, x: number, y: number, radius: number, shown: number) => void;
}

const DISC = 0.265;

const DAY = { sky: '#d9d3f2', sun: '#fff3c9', hills: ['#b7c7cf', '#8fb6a0', '#4d8a6c'], bark: '#6b4354', key: '#fff4e4', keyPower: 2.35, air: '#f4f0ff', ground: '#c9d6cc', airPower: 2.15 };
const NIGHT = { sky: '#262a5a', sun: '#f6efd8', hills: ['#2f3f6b', '#28526a', '#1d4a4c'], bark: '#7a5468', key: '#c9d3ff', keyPower: 2, air: '#b9bcff', ground: '#5a7f96', airPower: 2.2 };

const circle = (r: number, x = 0, y = 0) => { const s = new THREE.Shape(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
const smooth = (points: [number, number][]) => new THREE.Shape(new THREE.SplineCurve([...points, points[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(points.length * 7));

// One flat piece of card, with its colour stored on the geometry.
const card = (shape: THREE.Shape, z: number, depth: number, color: string, segments = 20) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segments });
    g.translate(0, 0, z);
    const c = new THREE.Color(color);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
};

// Portraits are cut from a few layers of card: shoulders, hair, face, fringe.
const portrait = (p: Person, backing: string) => {
    const D = 0.012;
    const out = [card(circle(DISC), 0, 0.03, '#fffaf0', 40), card(circle(DISC * 0.9), 0.03, D, backing, 40)];
    const z = 0.045;
    const chest = new THREE.Shape();
    chest.absarc(0, 0, DISC * 0.9, Math.PI * 1.17, Math.PI * 1.83, false);
    chest.bezierCurveTo(0.17, -0.1, 0.08, -0.095, 0, -0.095);
    chest.bezierCurveTo(-0.08, -0.095, -0.17, -0.1, -0.206, -0.122);
    const y = 0.03;
    if (p.style === 'long') out.push(card(smooth([[0, y + 0.145], [0.115, y + 0.09], [0.13, y - 0.06], [0.125, -0.15], [0.04, -0.16], [-0.04, -0.16], [-0.125, -0.15], [-0.13, y - 0.06], [-0.115, y + 0.09]]), z, D, p.hair));
    if (p.style === 'bob') out.push(card(smooth([[0, y + 0.14], [0.115, y + 0.08], [0.135, y - 0.05], [0.09, y - 0.11], [-0.09, y - 0.11], [-0.135, y - 0.05], [-0.115, y + 0.08]]), z, D, p.hair));
    if (p.style === 'curly') for (let i = 0; i < 9; i++) { const a = -0.35 + (i / 8) * (Math.PI + 0.7); out.push(card(circle(0.05, Math.cos(a) * 0.1, y + 0.02 + Math.sin(a) * 0.095), z + (i % 2) * 0.002, D, p.hair)); }
    if (p.style === 'bun') out.push(card(circle(0.055, 0, y + 0.155), z, D, p.hair), card(circle(0.112, 0, y + 0.02), z + 0.004, D, p.hair));
    if (p.style === 'short') out.push(card(circle(0.108, 0, y + 0.03), z, D, p.hair));
    out.push(card(chest, z + 0.018, D, p.shirt));
    const neck = new THREE.Shape([[-0.036, -0.12], [0.036, -0.12], [0.036, 0], [-0.036, 0]].map(([a, b]) => new THREE.Vector2(a, b)));
    const shade = `#${new THREE.Color(p.skin).multiplyScalar(0.82).getHexString()}`;
    out.push(card(neck, z + 0.03, 0.006, shade));
    out.push(card(circle(0.022, -0.096, y - 0.012), z + 0.034, 0.008, shade), card(circle(0.022, 0.096, y - 0.012), z + 0.034, 0.008, shade));
    out.push(card(smooth([[0, y + 0.105], [0.082, y + 0.06], [0.09, y - 0.02], [0.052, y - 0.09], [0, y - 0.108], [-0.052, y - 0.09], [-0.09, y - 0.02], [-0.082, y + 0.06]]), z + 0.04, D, p.skin));
    const top = z + 0.053;
    if (p.beard) out.push(card(smooth([[0.09, y - 0.015], [0.07, y - 0.085], [0, y - 0.125], [-0.07, y - 0.085], [-0.09, y - 0.015], [-0.055, y - 0.045], [0, y - 0.038], [0.055, y - 0.045]]), top, 0.008, p.hair));
    if (p.style !== 'bald') {
        const part = p.woman ? 0.03 : -0.02;
        out.push(card(smooth([[-0.094, y + 0.01], [-0.1, y + 0.07], [-0.045, y + 0.125], [0.045, y + 0.125], [0.1, y + 0.07], [0.094, y + 0.01], [0.07, y + 0.052], [part, y + 0.066], [-0.066, y + 0.05]]), top, 0.01, p.hair));
    }
    for (const x of [-0.034, 0.034]) out.push(card(circle(0.0095, x, y + 0.004), top, 0.004, '#35202c', 10));
    const smile = new THREE.Shape();
    smile.absarc(0, y - 0.043, 0.026, Math.PI, 0, false);
    out.push(card(smile, top + (p.beard ? 0.009 : 0), 0.004, p.beard ? '#fff3ea' : '#a8433f', 10));
    if (p.glasses) for (const x of [-0.036, 0.036]) {
        const ring = circle(0.031, x, y + 0.004);
        ring.holes.push(new THREE.Path().absarc(x, y + 0.004, 0.023, 0, Math.PI * 2, true));
        out.push(card(ring, top + 0.006, 0.005, '#35202c', 16));
    }
    const merged = mergeGeometries(out)!;
    out.forEach((g) => g.dispose());
    return merged;
};

export function createTreeScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion } = options;
    const view = createStage(canvas, { reducedMotion, fov: 24, distance: 12, update });
    const { renderer, scene, camera, invalidate } = view;
    renderer.toneMapping = THREE.NoToneMapping;

    const tall = canvas.clientWidth / canvas.clientHeight < 0.95;
    const family = layoutFamily(tall);

    // Card stock has a faint tooth to it.
    const fibre = document.createElement('canvas');
    fibre.width = fibre.height = 256;
    const fctx = fibre.getContext('2d')!;
    const px = fctx.createImageData(256, 256);
    for (let i = 0; i < px.data.length; i += 4) { const v = 120 + Math.random() * 30; px.data.set([v, v, v, 255], i); }
    fctx.putImageData(px, 0, 0);
    const tooth = new THREE.CanvasTexture(fibre);
    tooth.wrapS = tooth.wrapT = THREE.RepeatWrapping;
    tooth.repeat.set(0.7, 0.7);
    const stock = (color = '#ffffff', vertexColors = false) =>
        new THREE.MeshStandardMaterial({ color, roughness: 1, vertexColors, bumpMap: tooth, bumpScale: 0.5 });

    const key = new THREE.DirectionalLight('#ffffff', 2);
    key.position.set(-4.5, 7, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 4;
    key.shadow.normalBias = 0.015;
    key.shadow.bias = -0.0004;
    const air = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.6);
    scene.add(key, key.target, air);

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => {
        const o = new THREE.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        parent.add(o);
        return o;
    };

    // ── Set: a sky board, a sun, and three hills ────────────────────────────
    const set = new THREE.Group();
    scene.add(set);
    const skyMat = stock(DAY.sky);
    const sky = mesh(new THREE.PlaneGeometry(60, 40), skyMat, set);
    sky.position.z = -1.7;
    sky.castShadow = false;
    const sunMat = stock(DAY.sun);
    const sun = mesh(new THREE.ExtrudeGeometry(circle(0.85), { depth: 0.05, bevelEnabled: false, curveSegments: 64 }), sunMat, set);
    const hillMats = DAY.hills.map((c) => stock(c));
    const hills = hillMats.map((m, i) => {
        const s = new THREE.Shape();
        const top = (x: number) => Math.sin(x * (0.42 - i * 0.05) + i * 2.1) * (0.42 - i * 0.1) + Math.sin(x * 0.17 + i) * 0.35 - x * x * 0.004;
        s.moveTo(-16, -9);
        for (let x = -16; x <= 16; x += 0.25) s.lineTo(x, top(x));
        s.lineTo(16, -9);
        const h = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), m, set);
        h.position.z = [-1.15, -0.6, 0.62][i];
        return h;
    });

    // ── Tree ────────────────────────────────────────────────────────────────
    const tree = new THREE.Group();
    scene.add(tree);
    const barkMat = stock(DAY.bark);
    const spans = [0.3, 0.2, 0.13, 0.085, 0.06];

    // A tapering strip of card that follows a curve.
    const strip = (at: (t: number) => { x: number; y: number }, from: number, to: number, depth: number, steps = 26) => {
        const left: THREE.Vector2[] = [];
        const right: THREE.Vector2[] = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const p = at(t);
            const a = at(Math.max(0, t - 0.01));
            const b = at(Math.min(1, t + 0.01));
            const n = new THREE.Vector2(-(b.y - a.y), b.x - a.x).normalize().multiplyScalar(THREE.MathUtils.lerp(from, to, t) / 2);
            left.push(new THREE.Vector2(p.x + n.x, p.y + n.y));
            right.push(new THREE.Vector2(p.x - n.x, p.y - n.y));
        }
        const end = at(1);
        const dir = left[steps].clone().sub(right[steps]).normalize();
        const tip = Array.from({ length: 5 }, (_, i) => {
            const a = ((i + 1) / 6) * Math.PI;
            return new THREE.Vector2(end.x, end.y).add(dir.clone().multiplyScalar(Math.cos(a) * to / 2)).add(new THREE.Vector2(dir.y, -dir.x).multiplyScalar(-Math.sin(a) * -to / 2));
        });
        return new THREE.ExtrudeGeometry(new THREE.Shape([...left, ...tip, ...right.reverse()]), { depth, bevelEnabled: false });
    };

    const growers: { id: string; group: THREE.Group; from: { x: number; y: number } }[] = [];
    for (const [id, branch] of family.branches) {
        const g = family.spots.get(id)!.generation;
        const holder = new THREE.Group();
        holder.position.set(branch[0].x, branch[0].y, 0.02 * (4 - g));
        const geo = strip((t) => { const p = alongBranch(branch, t); return { x: p.x - branch[0].x, y: p.y - branch[0].y }; }, spans[g - 1], spans[g], 0.05);
        mesh(geo, barkMat, holder);
        tree.add(holder);
        growers.push({ id, group: holder, from: branch[0] });
    }
    // Trunk, with roots that spread into the hill
    const ROOT = -1.55;
    const trunk = new THREE.Shape();
    trunk.moveTo(-0.15, 0.1);
    trunk.bezierCurveTo(-0.17, -0.7, -0.26, -1.05, -1.05, ROOT - 0.12);
    trunk.bezierCurveTo(-0.6, ROOT - 0.02, -0.45, ROOT - 0.05, -0.38, ROOT - 0.3);
    trunk.bezierCurveTo(-0.2, ROOT + 0.05, -0.05, ROOT - 0.05, 0.02, ROOT - 0.35);
    trunk.bezierCurveTo(0.1, ROOT, 0.25, ROOT, 0.42, ROOT - 0.28);
    trunk.bezierCurveTo(0.45, ROOT - 0.02, 0.7, ROOT, 1.1, ROOT - 0.1);
    trunk.bezierCurveTo(0.3, -1.05, 0.17, -0.7, 0.15, 0.1);
    trunk.closePath();
    mesh(new THREE.ExtrudeGeometry(trunk, { depth: 0.09, bevelEnabled: false, curveSegments: 24 }), barkMat, tree);

    // ── Leaves ──────────────────────────────────────────────────────────────
    // Each is a creased slip of paper; they sway in the vertex shader.
    const leafGeo = new THREE.BufferGeometry();
    {
        const half: [number, number][] = [[0, 0], [0.055, 0.05], [0.075, 0.12], [0.055, 0.2], [0, 0.29]];
        const pos: number[] = [];
        for (const side of [-1, 1]) for (let i = 0; i < half.length - 1; i++) {
            const [x1, y1] = half[i];
            const [x2, y2] = half[i + 1];
            const quad: [number, number, number][] = [[0, y1, 0.018], [x1 * side, y1, 0], [x2 * side, y2, 0], [0, y2, 0.018]];
            const order = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
            for (const k of order) pos.push(...quad[k]);
        }
        leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        leafGeo.computeVertexNormals();
    }
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    const wind = { value: 0 };
    const sway = (m: THREE.Material) => {
        m.onBeforeCompile = (shader) => {
            shader.uniforms.uWind = wind;
            shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    float phase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][1] * 2.3;
    transformed.z += position.y * sin(uWind * 1.4 + phase) * 0.32;
    transformed.x += position.y * sin(uWind * 0.9 + phase * 1.3) * 0.12;`);
        };
        return m;
    };
    sway(leafMat);
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    interface Leaf { id: string; x: number; y: number; z: number; turn: number; size: number; tilt: number }
    const leaves: Leaf[] = [];
    const greens = ['#2f7d5f', '#3f9468', '#6cb277', '#a3cc7f', '#27695a', '#d8d873'];
    for (const [id, branch] of family.branches) {
        const g = family.spots.get(id)!.generation;
        const many = [0, 26, 60, 74, 64][g];
        for (let i = 0; i < many; i++) {
            const t = 0.25 + random() * 0.85;
            const p = alongBranch(branch, Math.min(1, t));
            const away = (0.1 + random() * (g > 1 ? 0.62 : 0.4)) * (random() > 0.5 ? 1 : -1);
            const lean = family.spots.get(id)!.lean;
            leaves.push({
                id,
                x: p.x + Math.cos(lean) * away + (random() - 0.5) * 0.2,
                y: p.y - Math.sin(lean) * away + (random() - 0.3) * 0.35,
                z: -0.5 + random() * 0.46,
                turn: -lean - Math.sign(away) * (0.4 + random() * 1.1),
                size: 0.85 + random() * 0.75,
                tilt: (random() - 0.5) * 0.9,
            });
        }
    }
    const foliage = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
    foliage.castShadow = foliage.receiveShadow = true;
    foliage.frustumCulled = false;
    const depthMat = sway(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
    foliage.customDepthMaterial = depthMat;
    const tint = new THREE.Color();
    leaves.forEach((l, i) => foliage.setColorAt(i, tint.set(greens[Math.floor(random() * random() * 1.4 * greens.length) % greens.length]).offsetHSL(0, 0, (l.z + 0.27) * 0.1)));
    tree.add(foliage);
    const dummy = new THREE.Object3D();
    const setLeaves = (sizeOf: (id: string) => number) => {
        leaves.forEach((l, i) => {
            dummy.position.set(l.x, l.y, l.z);
            dummy.rotation.set(l.tilt, l.tilt * 0.7, l.turn);
            dummy.scale.setScalar(Math.max(0.0001, l.size * sizeOf(l.id)));
            dummy.updateMatrix();
            foliage.setMatrixAt(i, dummy.matrix);
        });
        foliage.instanceMatrix.needsUpdate = true;
    };

    // ── People ──────────────────────────────────────────────────────────────
    const faceMat = stock('#ffffff', true);
    const backings = ['#f7c9b0', '#bfe0dd', '#f6dc93', '#cfc3ee', '#c7dfae'];
    const discs = people.map((p, i) => {
        const spot = family.spots.get(p.id)!;
        const group = new THREE.Group();
        group.position.set(spot.x, spot.y, 0.34);
        const face = mesh(portrait(p, backings[(i * 3) % backings.length]), faceMat, group);
        tree.add(group);
        return { id: p.id, spot, group, face, grown: 0, want: 1, pop: 0, big: 0 };
    });
    const discOf = new Map(discs.map((d) => [d.id, d]));

    // ── Thread ──────────────────────────────────────────────────────────────
    const threadMat = new THREE.MeshStandardMaterial({ color: '#e8344e', roughness: 0.7, emissive: '#e8344e', emissiveIntensity: 0.12 });
    const thread = mesh(new THREE.BufferGeometry(), threadMat, tree);
    thread.frustumCulled = false;
    const RINGS = 260;
    const SIDES = 10;
    const bead = mesh(new THREE.SphereGeometry(0.075, 24, 16), threadMat, tree);
    let route: THREE.CatmullRomCurve3 | null = null;
    let meets: { id: string; at: number }[] = [];
    let drawn = 0;
    let ends: [string, string] | null = null;
    let threadOn = true;

    const setPath = (a: string, b: string | null) => {
        discs.forEach((d) => { d.big = 0; });
        discOf.get(a)!.big = 1;
        drawn = 0;
        ends = b ? [a, b] : null;
        route = null;
        meets = [];
        if (b) {
            const { line, reached } = threadLine(findPath(a, b), family);
            const last = line.length - 1;
            const points = line.map((p, i) => new THREE.Vector3(p.x, p.y, i === 0 || i === last ? 0.33 : 0.2));
            route = new THREE.CatmullRomCurve3(points, false, 'centripetal');
            meets = reached.map((r) => ({ id: r.id, at: Math.min(1, r.index / last) }));
            thread.geometry.dispose();
            // Sample by point, not by length, so `meets` lines up with the tube.
            const even = route;
            const tube = new THREE.TubeGeometry(new (class extends THREE.Curve<THREE.Vector3> {
                getPoint(t: number, out?: THREE.Vector3) { return even.getPoint(t, out); }
                getPointAt(t: number, out?: THREE.Vector3) { return even.getPoint(t, out); }
                getTangentAt(t: number, out?: THREE.Vector3) { return even.getTangent(t, out); }
            })(), RINGS, 0.036, SIDES);
            thread.geometry = tube;
        }
        invalidate();
    };

    // ── State ───────────────────────────────────────────────────────────────
    let night = 0;
    let nightTarget = 0;
    let first = true;
    let clock = 0;
    let yaw = 0;
    let pitch = 0;
    let lookX = 0;
    let lookY = 0;
    let growthChanged = true;
    const a = new THREE.Color();
    const b = new THREE.Color();
    const mix = (target: THREE.Color, day: string, dark: string) => target.copy(a.set(day)).lerp(b.set(dark), night);
    const spot3 = new THREE.Vector3();

    const paint = () => {
        mix(skyMat.color, DAY.sky, NIGHT.sky);
        mix(sunMat.color, DAY.sun, NIGHT.sun);
        hillMats.forEach((m, i) => mix(m.color, DAY.hills[i], NIGHT.hills[i]));
        mix(barkMat.color, DAY.bark, NIGHT.bark);
        mix(key.color, DAY.key, NIGHT.key);
        mix(air.color, DAY.air, NIGHT.air);
        mix(air.groundColor, DAY.ground, NIGHT.ground);
        key.intensity = THREE.MathUtils.lerp(DAY.keyPower, NIGHT.keyPower, night);
        air.intensity = THREE.MathUtils.lerp(DAY.airPower, NIGHT.airPower, night);
        sunMat.emissive.set('#fff1cf');
        sunMat.emissiveIntensity = night * 0.12;
        threadMat.emissiveIntensity = 0.12 + night * 0.75;
    };

    function update(dt: number, still: boolean) {
        clock += dt;
        wind.value = still ? 0.6 : clock;
        const before = night;
        night += (nightTarget - night) * (first ? 1 : damp(3, dt, still));
        if (first || Math.abs(before - night) > 0.0004) paint();
        first = false;

        // Fit the tree between the top edge and the hill that holds the text.
        const { w, h } = view.viewSize();
        const portraitMode = camera.aspect < 0.95;
        const top = h * (portraitMode ? 0.5 - 0.155 : 0.5 - 0.075);
        const base = h * (portraitMode ? -0.065 : -0.2);
        const scale = Math.min((top - base) / (family.top + DISC - ROOT + 0.05), (w * (portraitMode ? 0.98 : 0.87)) / (family.width + DISC * 2.6));
        tree.scale.setScalar(scale);
        tree.position.set(0, base - ROOT * scale, 0);
        hills[2].position.y = base - 0.05 * scale - 0.3;
        hills[1].position.y = base + 0.45;
        hills[0].position.y = base + 1.15;
        sun.position.set(w * (portraitMode ? 0.32 : 0.36), h * (portraitMode ? 0.33 : 0.31), -1.6);
        const reach = Math.max(w, h) * 0.62;
        if (Math.abs(key.shadow.camera.right - reach) > 0.01) {
            Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach * 0.8, bottom: -reach * 0.8, near: 1, far: 26 });
            key.shadow.camera.updateProjectionMatrix();
        }

        // Look around the set a little, by moving the camera rather than the tree.
        if (!dragging) { yaw += (lookX * 0.1 - yaw) * damp(2.5, dt, still); pitch += (lookY * 0.05 - pitch) * damp(2.5, dt, still); }
        camera.position.set(Math.sin(yaw) * 12, -pitch * 12, Math.cos(yaw) * 12);
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();

        // Growth: a branch waits until the one that carries it is nearly out.
        let growing = growthChanged;
        for (const d of discs) {
            const p = people.find((x) => x.id === d.id)!;
            const carrier = p.partnerOf ?? p.parent;
            const ready = d.want < d.grown || !carrier || discOf.get(carrier)!.grown > 0.8;
            const goal = ready ? d.want : d.grown;
            if (Math.abs(goal - d.grown) > 0.0005) {
                d.grown = still ? goal : THREE.MathUtils.clamp(d.grown + Math.sign(goal - d.grown) * dt * 2.1, 0, 1);
                growing = true;
            }
        }
        if (growing) {
            for (const g of growers) {
                const v = Math.max(0.0001, smoothstep(discOf.get(g.id)!.grown));
                g.group.scale.set(v, v, 1);
                g.group.visible = v > 0.01;
            }
            setLeaves((id) => smoothstep((discOf.get(id)!.grown - 0.35) / 0.65));
            growthChanged = still && discs.some((d) => d.grown !== d.want);
            if (growthChanged) invalidate();
        }

        // Thread
        const show = threadOn && !!ends && discs.every((d) => d.grown > 0.98 || d.want === 0);
        if (show) drawn = still ? 1 : Math.min(1, drawn + dt / (0.5 + meets.length * 0.17));
        const run = drawn * (2 - drawn); // starts fast, settles
        thread.visible = show && !!route;
        bead.visible = thread.visible && run < 1;
        if (thread.visible && route) {
            thread.geometry.setDrawRange(0, Math.floor(RINGS * run) * SIDES * 6);
            route.getPoint(run, bead.position);
        }
        const on = new Set(show ? meets.filter((m) => m.at <= run + 0.001).map((m) => m.id) : []);
        for (const d of discs) {
            const wanted = (threadOn ? d.big * 0.42 : 0) + (on.has(d.id) ? 0.2 : 0) + (ends && show && !on.has(d.id) && !d.big ? -0.12 : 0) + (ends?.[1] === d.id && on.has(d.id) ? 0.42 : 0);
            d.pop += (wanted - d.pop) * damp(9, dt, still);
            const size = smoothstep((d.grown - 0.6) / 0.4) * (1 + d.pop);
            d.group.scale.setScalar(Math.max(0.0001, size));
            d.group.visible = size > 0.01;
            d.group.position.z = 0.34 + Math.max(0, d.pop) * 0.35;
            d.group.rotation.z = still ? 0 : Math.sin(clock * 0.8 + d.spot.x * 2) * 0.03;
            d.group.getWorldPosition(spot3).project(camera);
            options.onPlace(d.id, (spot3.x * 0.5 + 0.5) * canvas.clientWidth, (0.5 - spot3.y * 0.5) * canvas.clientHeight, (DISC * size * scale * canvas.clientHeight) / h, size);
        }
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    let dragging = false;
    let sx = 0;
    let sy = 0;
    const onMove = (e: PointerEvent) => {
        if (dragging) {
            yaw = THREE.MathUtils.clamp(yaw + (e.clientX - sx) * -0.0018, -0.42, 0.42);
            pitch = THREE.MathUtils.clamp(pitch + (e.clientY - sy) * -0.001, -0.12, 0.12);
            sx = e.clientX;
            sy = e.clientY;
            invalidate();
        } else if (!reducedMotion && e.pointerType === 'mouse') {
            lookX = (e.clientX / window.innerWidth) * 2 - 1;
            lookY = (e.clientY / window.innerHeight) * 2 - 1;
        }
    };
    const onDown = (e: PointerEvent) => { dragging = true; sx = e.clientX; sy = e.clientY; canvas.setPointerCapture(e.pointerId); };
    const onUp = () => { dragging = false; invalidate(); };
    window.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    return {
        setPath,
        /** Only these people are in the tree. */
        setMembers(ids: Set<string>) { discs.forEach((d) => { d.want = ids.has(d.id) ? 1 : 0; }); growthChanged = true; invalidate(); },
        showThread(on: boolean) { if (on === threadOn) return; threadOn = on; if (on) drawn = 0; invalidate(); },
        setNight(on: boolean) { nightTarget = on ? 1 : 0; invalidate(); },
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        dispose() {
            window.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointerup', onUp);
            canvas.removeEventListener('pointercancel', onUp);
            foliage.dispose();
            view.dispose(tooth, depthMat);
        },
    };
}
