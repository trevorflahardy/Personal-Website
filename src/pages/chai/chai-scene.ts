import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakeStudio, createStage, damp, smoothstep } from '@/lib/three-stage';
import { rarities, type RarityId } from './chai-content';

export type ChaiScene = ReturnType<typeof createChaiScene>;
export type Act = 'idle' | 'accounts' | 'locker';

// A flat shape wrapped onto the unit sphere. Long edges are split up first,
// or they would cut under the curve.
const sticker = (corners: [number, number][], lift: number, edgeLift = -0.01) => {
    const edge = corners.flatMap(([x, y], i): [number, number][] => {
        const [nx, ny] = corners[(i + 1) % corners.length];
        const n = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y) / 0.04));
        return Array.from({ length: n }, (_, k) => [x + ((nx - x) * k) / n, y + ((ny - y) * k) / n]);
    });
    const n = edge.length;
    const cx = edge.reduce((s, p) => s + p[0], 0) / n;
    const cy = edge.reduce((s, p) => s + p[1], 0) / n;
    const rings = 8;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let r = 0; r <= rings; r++) {
        for (const [ex, ey] of edge) {
            const x = cx + ((ex - cx) * r) / rings;
            const y = cy + ((ey - cy) * r) / rings;
            // Sinks at the rim so it reads as a raised, moulded piece.
            const rim = r === rings ? edgeLift : lift;
            const v = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).setLength(1 + rim);
            pos.push(v.x, v.y, v.z);
        }
    }
    for (let r = 0; r < rings; r++) {
        for (let i = 0; i < n; i++) {
            const a = r * n + i;
            const b = r * n + ((i + 1) % n);
            idx.push(a, a + n, b + n, a, b + n, b);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
};

const arc = (x: number, y: number, rx: number, ry: number, from = 0, to = Math.PI * 2, steps = 40): [number, number][] => {
    const whole = to - from >= Math.PI * 2;
    return Array.from({ length: steps }, (_, i) => {
        const a = from + ((to - from) * i) / (whole ? steps : steps - 1);
        return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
    });
};

// Five little shapes that stand in for cosmetics.
const icons = () => {
    const poly = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const star = poly(Array.from({ length: 10 }, (_, i) => {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.14 : 0.31;
        return [Math.cos(a) * r, Math.sin(a) * r];
    }));
    const bolt = poly([[0.06, 0.32], [-0.2, -0.04], [-0.02, -0.04], [-0.08, -0.32], [0.2, 0.06], [0.02, 0.06]]);
    const gem = poly([[-0.17, 0.24], [0.17, 0.24], [0.3, 0.06], [0, -0.28], [-0.3, 0.06]]);
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.27);
    heart.bezierCurveTo(-0.45, 0.02, -0.26, 0.36, 0, 0.15);
    heart.bezierCurveTo(0.26, 0.36, 0.45, 0.02, 0, -0.27);
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.28, 0, Math.PI * 2);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.13, 0, Math.PI * 2, true);
    ring.holes.push(hole);
    return [star, bolt, gem, heart, ring].map((s) => new THREE.ExtrudeGeometry(s, {
        depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 10,
    }));
};

export function createChaiScene(canvas: HTMLCanvasElement, { reducedMotion }: { reducedMotion: boolean }) {
    const view = createStage(canvas, { reducedMotion, fov: 24, distance: 14, update });
    const { renderer, scene, invalidate } = view;
    renderer.toneMappingExposure = 1.05;

    scene.environment = bakeStudio(renderer, '#a8909c', [
        { at: [-6, 9, 7], size: [6, 4], color: '#fff6ee', power: 7 },
        { at: [9, 3, 5], size: [1.6, 9], color: '#ffd9ea', power: 5 },
        { at: [0, -9, 5], size: [12, 6], color: '#ff9fc4', power: 1.3 },
    ]);
    scene.environmentIntensity = 0.75;
    const key = new THREE.DirectionalLight('#fff3e8', 2.1);
    key.position.set(-4, 7, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
    scene.add(key);

    // ── Chai, straight from the logo ────────────────────────────────────────
    const vinyl = new THREE.MeshPhysicalMaterial({ color: '#8f70ff', roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.14 });
    const black = new THREE.MeshPhysicalMaterial({ color: '#0d0912', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: '#ff5f66', roughness: 0.45, side: THREE.DoubleSide });

    const chai = new THREE.Group();
    const body = new THREE.Group();
    scene.add(chai);
    chai.add(body);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, at: [number, number, number] = [0, 0, 0]) => {
        const o = new THREE.Mesh(g, m);
        o.position.set(...at);
        o.castShadow = o.receiveShadow = true;
        parent.add(o);
        return o;
    };
    add(new THREE.SphereGeometry(1, 72, 48), vinyl, body);
    const eyeGeo = [-0.655, 0.665].map((x) => sticker(arc(x, 0.175, 0.125, 0.125), 0.03));
    const eyes = eyeGeo.map((g) => add(g, black, body));
    const mouth = new THREE.Group();
    body.add(mouth);
    add(sticker([...arc(-0.005, -0.1, 0.235, 0.22, Math.PI, Math.PI * 2), [0.235, 0.09], [0.205, 0.12], [-0.215, 0.12], [-0.245, 0.09]], 0.022), black, mouth);
    add(sticker([...arc(-0.005, -0.1, 0.222, 0.207, Math.PI * 1.1, Math.PI * 1.52, 14), [-0.06, -0.235], [-0.13, -0.18]], 0.045, 0.024), tongueMat, mouth);
    const footGeo = new THREE.SphereGeometry(0.25, 32, 24);
    footGeo.scale(1, 0.62, 1.3);
    const feet = [-1, 1].map((s) => add(footGeo, vinyl, chai, [s * 0.4, -0.98, 0.22]));
    const armGeo = new THREE.CapsuleGeometry(0.13, 0.2, 10, 24);
    armGeo.translate(0, -0.17, 0);
    const arms = [-1, 1].map((s) => add(armGeo, vinyl, body, [s * 0.9, -0.12, 0.28]));

    // Soft shadow where he stands.
    const spot = document.createElement('canvas');
    spot.width = spot.height = 128;
    const sctx = spot.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(70,10,50,.55)');
    grad.addColorStop(0.5, 'rgba(70,10,50,.22)');
    grad.addColorStop(1, 'rgba(70,10,50,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.42), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false }));
    shade.position.set(0, -1.14, -0.3);
    chai.add(shade);

    // ── The account card ────────────────────────────────────────────────────
    const card = new THREE.Group();
    scene.add(card);
    const art = document.createElement('canvas');
    art.width = 1000;
    art.height = 620;
    const cardMap = new THREE.CanvasTexture(art);
    cardMap.colorSpace = THREE.SRGBColorSpace;
    cardMap.anisotropy = 8;
    const drawCard = () => {
        const c = art.getContext('2d')!;
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, 1000, 620);
        c.fillStyle = '#8f70ff';
        c.fillRect(0, 0, 1000, 150);
        c.fillStyle = '#ffffff';
        c.font = '700 74px "Sour Gummy Variable", system-ui';
        c.fillText('Epic account', 60, 102);
        c.fillStyle = '#33102b';
        c.font = '700 170px "Sour Gummy Variable", system-ui';
        c.fillText('chai', 56, 360);
        c.font = '500 62px "Onest Variable", system-ui';
        c.fillText('Primary account', 62, 490);
        c.fillText('Linked to Trev', 62, 568);
        cardMap.needsUpdate = true;
    };
    drawCard();
    add(new RoundedBoxGeometry(3, 1.92, 0.09, 5, 0.045), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 1 }), card);
    const cardFace = add(new THREE.PlaneGeometry(2.88, 1.786), new THREE.MeshPhysicalMaterial({ map: cardMap, emissive: '#ffffff', emissiveMap: cardMap, emissiveIntensity: 0.16, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.2 }), card, [0, 0, 0.05]);
    cardFace.castShadow = false;
    const lanyard = add(new THREE.TorusGeometry(0.14, 0.04, 12, 32), tongueMat, card, [0, 1, 0]);
    lanyard.receiveShadow = false;

    // ── The locker ──────────────────────────────────────────────────────────
    interface Tile { rarity: RarityId; icon: number; slot: number; at: THREE.Vector3; size: number; p: number; wait: number; spin: number }
    const tiles: Tile[] = rarities.flatMap((r, ri) => Array.from({ length: r.count }, (_, i): Tile => ({
        rarity: r.id, icon: (i * 7 + ri * 3 + (i % 3)) % 5, slot: -1, at: new THREE.Vector3(), size: 0, p: 0, wait: 0, spin: (i % 2 ? 1 : -1) * (2 + (i % 5)),
    })));
    const tileMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 0.32, 2, 0.13), new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 }), tiles.length);
    const iconGeos = icons();
    const iconMat = new THREE.MeshStandardMaterial({ roughness: 0.4 });
    const iconMeshes = iconGeos.map((g, i) => new THREE.InstancedMesh(g, iconMat, tiles.filter((t) => t.icon === i).length));
    const iconSlot: [THREE.InstancedMesh, number][] = [];
    const used = [0, 0, 0, 0, 0];
    const tint = new THREE.Color();
    tiles.forEach((t, i) => {
        const hex = rarities.find((r) => r.id === t.rarity)!.color;
        tileMesh.setColorAt(i, tint.set(hex).multiplyScalar(0.94 + ((i * 37) % 10) / 80));
        const k = used[t.icon]++;
        iconSlot.push([iconMeshes[t.icon], k]);
        iconMeshes[t.icon].setColorAt(k, tint.set(hex).lerp(new THREE.Color('#ffffff'), 0.72));
    });
    for (const m of [tileMesh, ...iconMeshes]) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        scene.add(m);
    }

    // ── State ───────────────────────────────────────────────────────────────
    let act: Act = 'idle';
    let picked: RarityId[] = [];
    let cols = 1;
    let rows = 1;
    let shown = 0;
    let time = 0;
    let squish = 0;
    let gape = 0;
    let tight = 0;
    let cardIn = 0;
    const pose = { x: 0, y: 0, s: 0 };
    const look = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0, on: false };

    const arrange = () => {
        const wanted = tiles.filter((t) => act === 'locker' && (!picked.length || picked.includes(t.rarity)));
        if (wanted.length) {
            const { w, h } = view.viewSize();
            const ratio = (w * 0.9) / (h * (w > h * 0.95 ? 0.52 : 0.46));
            cols = Math.max(4, Math.ceil(Math.sqrt(wanted.length * ratio)));
            rows = Math.ceil(wanted.length / cols);
            shown = wanted.length;
        }
        tiles.forEach((t) => { t.slot = -1; });
        wanted.forEach((t, i) => {
            t.slot = i;
            if (t.p === 0) t.wait = i * 0.011 + 0.25;
        });
    };

    const o = new THREE.Object3D();
    const from = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const to = new THREE.Vector3();
    let shape = 0;

    function update(dt: number, still: boolean) {
        time += dt;
        const { w, h } = view.viewSize();
        if (Math.abs(w / h - shape) > 0.01) { shape = w / h; arrange(); }

        // Chai steps down to make room when he has something to show.
        const busy = act !== 'idle';
        const small = act === 'locker' ? Math.min(w * 0.13, h * 0.135) : Math.min(w * 0.19, h * 0.19);
        const s = busy ? small : Math.min(w * 0.34, h * 0.36);
        const k = damp(5, dt, still);
        pose.s += (s - pose.s) * k;
        pose.y += ((busy ? -h * 0.464 + s * 1.3 : h * 0.02) - pose.y) * k;
        chai.position.set(pose.x, pose.y, 1);
        chai.scale.setScalar(Math.max(0.001, pose.s));

        // Tiles pop out of his mouth, then close up into one picture.
        const areaW = w * 0.9;
        const areaH = h * (w > h * 0.95 ? 0.52 : 0.46);
        const cell = Math.min(areaW / cols, areaH / rows);
        const top = h / 2 - h * 0.05;
        const landed = shown > 0 && act === 'locker' && (still || tiles.every((t) => t.slot < 0 || t.p > 0.98));
        tight += ((landed ? 1 : 0) - tight) * damp(landed ? 5 : 12, dt, still);
        from.set(pose.x, pose.y - pose.s * 0.05, 1 + pose.s * 0.95);
        let flying = 0;
        tiles.forEach((t, i) => {
            const on = t.slot >= 0;
            if (on) {
                to.set(((t.slot % cols) - (cols - 1) / 2) * cell, top - (Math.floor(t.slot / cols) + 0.5) * cell, 0);
                const g = t.p === 0 ? 1 : damp(7, dt, still);
                t.at.lerp(to, g);
                t.size += (cell - t.size) * g;
                if (t.wait > 0 && !still) t.wait -= dt;
                else t.p = still ? 1 : Math.min(1, t.p + dt * 1.5);
            } else t.p = still ? 0 : Math.max(0, t.p - dt * 2.4);
            const e = smoothstep(t.p);
            if (t.p > 0 && t.p < 0.5) flying++;
            mid.set((from.x + t.at.x) / 2 + (t.at.x - from.x) * 0.25, Math.max(from.y, t.at.y) + h * 0.06, 2.4);
            o.position.set(
                (1 - e) ** 2 * from.x + 2 * (1 - e) * e * mid.x + e * e * t.at.x,
                (1 - e) ** 2 * from.y + 2 * (1 - e) * e * mid.y + e * e * t.at.y,
                (1 - e) ** 2 * from.z + 2 * (1 - e) * e * mid.z + e * e * t.at.z,
            );
            const ripple = still || !on ? 0 : Math.sin(time * 1.5 + t.at.x * 1.4 - t.at.y) * 0.05 * tight;
            o.position.z += ripple;
            o.rotation.set((1 - e) * t.spin, (1 - e) * t.spin * 0.6, 0);
            o.scale.setScalar(t.p === 0 ? 0.0001 : t.size * (0.35 + 0.65 * e) * (0.84 + 0.15 * tight));
            o.updateMatrix();
            tileMesh.setMatrixAt(i, o.matrix);
            const [m, n] = iconSlot[i];
            o.translateZ(o.scale.x * 0.15);
            o.updateMatrix();
            m.setMatrixAt(n, o.matrix);
        });
        for (const m of [tileMesh, ...iconMeshes]) m.instanceMatrix.needsUpdate = true;

        // The card swings in on its loop.
        const wantCard = act === 'accounts' ? 1 : 0;
        cardIn += (wantCard - cardIn) * damp(wantCard ? 5 : 9, dt, still);
        card.visible = cardIn > 0.01;
        const cs = Math.min((w * 0.8) / 3, (h * 0.46) / 1.92);
        card.scale.setScalar(cs);
        card.position.set(0, h * 0.205 + (1 - cardIn) * h * 0.9, 0);
        card.rotation.set(-look.y * 0.12, look.x * 0.3 + (1 - cardIn) * 2.6 + (still ? 0.12 : Math.sin(time * 1.1) * 0.1), still ? 0 : Math.sin(time * 1.6) * 0.03);

        // Face and body language.
        const aim = damp(7, dt, still);
        const wx = busy ? 0 : pointer.on ? pointer.x : 0;
        const wy = busy ? 0.75 : pointer.on ? pointer.y : 0;
        look.x += (wx - look.x) * aim;
        look.y += (wy - look.y) * aim;
        const spit = flying > 0 && act === 'locker' ? 1 : 0;
        gape += (spit - gape) * damp(14, dt, still);
        const chew = spit && !still ? Math.sin(time * 26) * 0.07 : 0;
        mouth.scale.set(1 + gape * 0.35, 1 + gape * 0.5 + chew, 1 + gape * 0.02);
        squish = Math.max(0, squish - dt * 1.6);
        const q = still ? 0 : Math.sin(squish * Math.PI * 5) * squish * 0.16;
        const breath = still ? 0 : Math.sin(time * 1.8) * 0.012;
        body.scale.set(1 + q - breath, 1 - q + breath, 1 + q - breath);
        body.position.y = still ? 0 : Math.sin(time * 1.8) * 0.02;
        body.rotation.set(-look.y * 0.3, look.x * 0.45, still ? 0 : Math.sin(time * 0.9) * 0.04);
        const blink = !still && time % 4.1 < 0.13 ? 0.1 : 1;
        for (const e of eyes) { e.scale.y = blink; e.position.y = 0.175 * (1 - blink); }
        arms.forEach((a, i) => {
            const side = i ? 1 : -1;
            const up = busy ? 2.1 : 0.55;
            const rest = still ? 0 : Math.sin(time * (busy ? 7 : 1.8) + i) * (busy ? 0.14 : 0.05);
            a.rotation.z += (side * (up + rest) - a.rotation.z) * damp(8, dt, still);
        });
        feet.forEach((f, i) => { f.rotation.x = busy && !still ? Math.max(0, Math.sin(time * 7 + i * Math.PI)) * -0.35 : 0; });
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    const ray = new THREE.Raycaster();
    const place = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        place(e);
        pointer.x = THREE.MathUtils.clamp(pointer.x, -1.2, 1.2);
        pointer.on = true;
        invalidate();
    };
    const onLeave = () => { pointer.on = false; invalidate(); };
    const onClick = (e: MouseEvent) => {
        place(e);
        ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), view.camera);
        if (ray.intersectObject(body, true).length) squish = 1;
    };
    canvas.addEventListener('click', onClick);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    Promise.all([document.fonts.load('700 40px "Sour Gummy Variable"'), document.fonts.load('500 40px "Onest Variable"')]).then(() => { drawCard(); invalidate(); });

    return {
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        show(next: Act, filter: RarityId[] = []) {
            act = next;
            picked = [...filter];
            squish = 1;
            arrange();
            invalidate();
        },
        setNight(on: boolean) {
            scene.environmentIntensity = on ? 0.5 : 0.75;
            key.intensity = on ? 1.7 : 2.1;
            invalidate();
        },
        dispose() {
            window.removeEventListener('pointermove', onMove);
            document.documentElement.removeEventListener('pointerleave', onLeave);
            canvas.removeEventListener('click', onClick);
            tileMesh.dispose();
            iconMeshes.forEach((m) => m.dispose());
            view.dispose();
        },
    };
}
