import * as THREE from 'three';
import { createStage, damp } from '@/lib/three-stage';
import { BLEED, PAGE, SCALE, drawBlock, type Block, type Kind, type Paint } from './press';

// Sheets of paper hanging in front of a coloured wall. Every block of Markdown
// is its own strip that flies in and settles on the sheet.

export interface PaperOptions {
    reducedMotion: boolean;
    onPick: (start: number, end: number) => void;
}

const UNIT = 200; // page pixels to one world unit
const PW = PAGE.w / UNIT;
const PH = PAGE.h / UNIT;
const DEPTH: Record<Kind, number> = { heading: 0.05, text: 0.012, list: 0.012, quote: 0.06, code: 0.08, rule: 0.012, table: 0.02, part: 0.1 };

interface Strip {
    block: Block;
    mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial[]>;
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    to: THREE.Vector3;
    from: THREE.Vector3;
    spin: THREE.Euler;
    t: number; // below 0 waits, 0 to 1 flies, then it follows `to`
    lift: number;
}
interface Falling { mesh: Strip['mesh']; texture: THREE.Texture; v: THREE.Vector3; w: THREE.Vector3; age: number }

export function createPaperScene(canvas: HTMLCanvasElement, options: PaperOptions) {
    const still0 = options.reducedMotion;
    const stage = createStage(canvas, { reducedMotion: still0, fov: 26, distance: 13, update });
    const { renderer, scene, camera } = stage;
    renderer.toneMapping = THREE.NoToneMapping; // paper keeps its exact colours

    const key = new THREE.DirectionalLight('#fffaf2', 1.75);
    key.position.set(-5, 7, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.012;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 26 });
    const fill = new THREE.AmbientLight('#ffffff', 1.75);
    const wallMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), wallMat);
    wall.position.z = -2.2;
    wall.receiveShadow = true;
    scene.add(key, key.target, fill, wall);

    const stack = new THREE.Group();
    scene.add(stack);
    const paperMat = new THREE.MeshLambertMaterial();
    const sheetGeo = new THREE.BoxGeometry(PW, PH, 0.02);
    interface Sheet { group: THREE.Group; pos: THREE.Vector3; rot: THREE.Euler }
    const sheets: Sheet[] = [];

    let paint: Paint = { paper: '#ffffff', text: '#1c0f0a', soft: '#8a7f7a', accent: '#ff1e00', onAccent: '#1c0f0a' };
    let strips: Strip[] = [];
    const falling: Falling[] = [];
    let pages = 1;
    let front = 0;
    let caret = -1;
    let hovered: Strip | null = null;
    let side = true;
    const stacked = window.matchMedia('(max-width: 56rem), (max-aspect-ratio: 105/100)'); // same rule as the page's CSS
    const pointer = new THREE.Vector2();
    const sway = new THREE.Vector2();

    const makeSheet = (): Sheet => {
        const group = new THREE.Group();
        const mesh = new THREE.Mesh(sheetGeo, paperMat);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        stack.add(group);
        const s = { group, pos: new THREE.Vector3(3, -0.5, -2), rot: new THREE.Euler() };
        group.position.copy(s.pos);
        return s;
    };
    const place = (b: Block, z: number) => new THREE.Vector3((b.x + b.w / 2) / UNIT - PW / 2, PH / 2 - (b.y + b.h / 2) / UNIT, 0.01 + z);

    function ink(s: Strip) {
        const { block: b } = s;
        const w = Math.ceil((b.w + BLEED * 2) * SCALE);
        const h = Math.ceil((b.h + BLEED * 2) * SCALE);
        const [edge, face] = [s.mesh.material[0], s.mesh.material[4]];
        if (s.canvas.width !== w || s.canvas.height !== h) {
            s.canvas.width = w;
            s.canvas.height = h;
            // A texture can't change size, so start a new one.
            s.texture.dispose();
            s.texture = paperTexture(s.canvas);
            face.map = s.texture;
        }
        drawBlock(s.canvas.getContext('2d')!, b, paint);
        s.texture.needsUpdate = true;
        edge.color.set(b.kind === 'code' ? '#201a18' : b.kind === 'quote' || b.kind === 'part' ? paint.accent : paint.paper);
        const d = DEPTH[b.kind];
        s.mesh.geometry.dispose();
        s.mesh.geometry = new THREE.BoxGeometry((b.w + BLEED * 2) / UNIT, (b.h + BLEED * 2) / UNIT, d);
    }
    function paperTexture(c: HTMLCanvasElement) {
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
    }

    function makeStrip(block: Block, delay: number): Strip {
        const el = document.createElement('canvas');
        const texture = paperTexture(el);
        const edge = new THREE.MeshLambertMaterial();
        const face = new THREE.MeshLambertMaterial({ map: texture });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.01), [edge, edge, edge, edge, face, edge]);
        mesh.castShadow = mesh.receiveShadow = true;
        sheets[block.page].group.add(mesh);
        const to = place(block, DEPTH[block.kind] / 2);
        const from = side ? new THREE.Vector3(-5.6, to.y * 0.5 - 0.6, 2.6) : new THREE.Vector3(to.x * 0.3, -4.4, 2.6);
        const strip: Strip = { block, mesh, canvas: el, texture, to, from, spin: new THREE.Euler(0.5, side ? 1.1 : 0.2, side ? -0.35 : 0.5), t: still0 ? 1 : -delay, lift: 0 };
        mesh.visible = still0;
        ink(strip);
        return strip;
    }
    function drop(s: Strip) {
        if (hovered === s) hovered = null;
        if (still0 || s.t < 0) { free(s.mesh, s.texture); return; }
        scene.attach(s.mesh);
        falling.push({ mesh: s.mesh, texture: s.texture, v: new THREE.Vector3((Math.random() - 0.3) * 1.6, 0.6 + Math.random(), 1.6 + Math.random()), w: new THREE.Vector3(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 2 - 1), age: 0 });
    }
    function free(mesh: Strip['mesh'], texture: THREE.Texture) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.forEach((m) => m.dispose());
        texture.dispose();
    }

    /** 'edit' keeps strips that still match; 'swap' clears the sheet first. */
    function setDoc(blocks: Block[], count: number, how: 'edit' | 'swap') {
        while (sheets.length < count) sheets.push(makeSheet());
        pages = count;
        const old = how === 'swap' ? [] : [...strips];
        if (how === 'swap') { strips.forEach(drop); front = 0; }

        const byKey = new Map(old.map((s) => [s.block.key, s]));
        const kept = new Map<Block, Strip>();
        for (const b of blocks) { const s = byKey.get(b.key); if (s) { kept.set(b, s); byKey.delete(b.key); } }
        // A block being typed in changes its text, so reuse the nearest leftover of its kind.
        const spare = old.filter((s) => byKey.has(s.block.key));
        for (const b of blocks) {
            if (kept.has(b)) continue;
            const near = spare.filter((s) => s.block.kind === b.kind || (s.block.kind === 'text' && b.kind !== 'code')).sort((x, y) => Math.abs(x.block.start - b.start) - Math.abs(y.block.start - b.start))[0];
            if (near && Math.abs(near.block.start - b.start) < 80) { kept.set(b, near); spare.splice(spare.indexOf(near), 1); }
        }
        spare.forEach(drop);
        let fresh = 0;
        strips = blocks.map((b) => {
            const s = kept.get(b);
            if (!s) return makeStrip(b, (how === 'swap' ? 0.12 : 0) + fresh++ * 0.075);
            const changed = s.block.key !== b.key;
            if (s.block.page !== b.page) sheets[b.page].group.attach(s.mesh);
            s.block = b;
            s.to = place(b, DEPTH[b.kind] / 2);
            if (changed) ink(s);
            return s;
        });
        setCaret(caret);
        stage.invalidate();
    }

    function setCaret(at: number) {
        caret = at;
        const s = at < 0 ? undefined : strips.find((x) => at >= x.block.start && at <= x.block.end + 1);
        if (s) front = s.block.page;
        front = Math.min(front, pages - 1);
        stage.invalidate();
    }

    function frame() {
        side = !stacked.matches;
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const d = Math.max((PH + (side ? 0.6 : 1)) / (2 * tan), (PW + (side ? 3.6 : 1.1)) / (2 * tan * camera.aspect * (side ? 0.72 : 1)));
        camera.position.z = d;
        const { w } = stage.viewSize(d);
        stack.position.x = side ? w * 0.23 : -0.12;
        key.target.position.set(stack.position.x, 0, 0);
        key.position.x = stack.position.x - 5;
    }

    function update(dt: number, still: boolean) {
        sway.lerp(pointer, damp(4, dt, still));
        stack.rotation.set(-0.05 + sway.y * 0.05, (side ? -0.26 : -0.14) + sway.x * 0.12, 0.015);

        sheets.forEach((s, i) => {
            const d = i - front;
            s.group.visible = i < pages;
            const far = Math.min(3, Math.abs(d));
            // Later pages wait behind to the right; finished ones slip to the left.
            const pos = d === 0 ? [0, 0, 0] : d > 0 ? [0.42 * far, 0.1 * far, -0.42 * far] : [-0.36 * far, -0.08 * far, -0.5 * far];
            const k = damp(6, dt, still);
            s.group.position.lerp(new THREE.Vector3(...(pos as [number, number, number])), k);
            s.group.rotation.z += ((d === 0 ? 0 : d > 0 ? -0.035 * far : 0.04 * far) - s.group.rotation.z) * k;
        });

        for (const s of strips) {
            const active = s === hovered || (caret >= 0 && caret >= s.block.start && caret <= s.block.end + 1);
            s.lift += ((active ? 0.13 : 0) - s.lift) * damp(10, dt, still);
            // Strips lying flat are part of the sheet; only raised ones cast a shadow.
            s.mesh.castShadow = s.t < 1 || s.lift > 0.015 || DEPTH[s.block.kind] > 0.03;
            const goal = s.to.clone();
            goal.z += s.lift;
            if (s.t < 1) {
                s.t = still ? 1 : s.t + dt / (s.t < 0 ? 1 : 0.72);
                s.mesh.visible = s.t > 0;
                const t = Math.min(1, Math.max(0, s.t));
                const e = 1 - (1 - t) ** 3;
                s.mesh.position.lerpVectors(s.from, goal, e);
                s.mesh.position.z += Math.sin(e * Math.PI) * 0.9;
                s.mesh.rotation.set(s.spin.x * (1 - e), s.spin.y * (1 - e), s.spin.z * (1 - e));
            } else {
                const k = damp(11, dt, still);
                s.mesh.position.lerp(goal, k);
                s.mesh.rotation.set(s.mesh.rotation.x * (1 - k), s.mesh.rotation.y * (1 - k), s.mesh.rotation.z * (1 - k));
            }
        }
        for (let i = falling.length - 1; i >= 0; i--) {
            const f = falling[i];
            f.age += dt;
            f.v.y -= 13 * dt;
            f.mesh.position.addScaledVector(f.v, dt);
            f.mesh.rotation.x += f.w.x * dt; f.mesh.rotation.y += f.w.y * dt; f.mesh.rotation.z += f.w.z * dt;
            if (f.age > 1.4) { free(f.mesh, f.texture); falling.splice(i, 1); }
        }
    }

    // ---------- Pointer ----------
    const ray = new THREE.Raycaster();
    const at = new THREE.Vector2();
    function hit(e: PointerEvent | MouseEvent) {
        const r = canvas.getBoundingClientRect();
        at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
        ray.setFromCamera(at, camera);
        const found = ray.intersectObjects(strips.filter((s) => s.block.page === front && s.t >= 1).map((s) => s.mesh), false)[0];
        return strips.find((s) => s.mesh === found?.object) ?? null;
    }
    const move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        const next = e.target === canvas ? hit(e) : null;
        if (next !== hovered) { hovered = next; canvas.style.cursor = next ? 'pointer' : ''; stage.invalidate(); }
    };
    const click = (e: MouseEvent) => { const s = hit(e); if (s) options.onPick(s.block.start, s.block.end); };
    window.addEventListener('pointermove', move, { passive: true });
    canvas.addEventListener('click', click);
    const observer = new ResizeObserver(() => { frame(); stage.invalidate(); });
    observer.observe(canvas);
    frame();

    return {
        setDoc,
        setCaret,
        setPaint(p: Paint, night: boolean) {
            paint = p;
            paperMat.color.set(p.paper);
            wallMat.opacity = night ? 0.5 : 0.2;
            key.intensity = 1.75;
            strips.forEach(ink);
            stage.invalidate();
        },
        turnTo(page: number) { front = Math.min(pages - 1, Math.max(0, page)); caret = -1; stage.invalidate(); },
        ready: stage.prepare(),
        onTooSlow: stage.onTooSlow,
        setRunning: stage.setRunning,
        dispose() {
            window.removeEventListener('pointermove', move);
            canvas.removeEventListener('click', click);
            observer.disconnect();
            stage.dispose(sheetGeo, paperMat);
        },
    };
}
