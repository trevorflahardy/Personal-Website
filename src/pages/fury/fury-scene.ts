import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, damp } from '@/lib/three-stage';
import type { RoundId, Team, Verdict } from './club-night';

export type FuryScene = ReturnType<typeof createFuryScene>;

interface Options {
    reducedMotion: boolean;
    catsUrl: string;
    onPlayer: (team: Team, index: number) => void;
}

/** Everything the page tells the room. The scene works out how to look like it. */
export interface RoomState {
    round: RoundId | 'done';
    solved: boolean;
    finished: boolean; // this round is over
    votes: Record<Team, boolean[]>;
    verdict: Verdict | null;
    away: number; // players who left the practice
}

const INK = '#1a1426';

// ── Drawing helpers ─────────────────────────────────────────────────────────

const toonRamp = () => {
    const t = new THREE.DataTexture(new Uint8Array([130, 205, 255]), 3, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
};

const outline = (width: number) => {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${width.toFixed(3)};`);
    };
    m.customProgramCacheKey = () => `ink${width}`;
    return m;
};

// A flat shape wrapped onto a sphere, like a printed sticker. Long edges are
// split up first, or they would cut under the curve.
const sticker = (corners: [number, number][], radius: number, lift: number) => {
    const edge = corners.flatMap(([x, y], i): [number, number][] => {
        const [nx, ny] = corners[(i + 1) % corners.length];
        const n = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y) / (radius * 0.05)));
        return Array.from({ length: n }, (_, k) => [x + ((nx - x) * k) / n, y + ((ny - y) * k) / n]);
    });
    const rings = 6;
    const cx = edge.reduce((s, p) => s + p[0], 0) / edge.length;
    const cy = edge.reduce((s, p) => s + p[1], 0) / edge.length;
    const pos: number[] = [];
    const idx: number[] = [];
    const n = edge.length;
    for (let r = 0; r <= rings; r++) {
        for (const [ex, ey] of edge) {
            const x = cx + ((ex - cx) * r) / rings;
            const y = cy + ((ey - cy) * r) / rings;
            const v = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, radius * radius - x * x - y * y))).setLength(radius + lift);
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

const ellipse = (x: number, y: number, rx: number, ry: number, from = 0, to = Math.PI * 2, steps = 28): [number, number][] =>
    Array.from({ length: steps }, (_, i) => {
        const a = from + ((to - from) * i) / (to - from >= Math.PI * 2 ? steps : steps - 1);
        return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
    });

const sheet = (w: number, h: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture, ctx: canvas.getContext('2d')! };
};

// Goes to 1 with a cartoon overshoot.
const boing = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 3.2) * Math.exp(-5.5 * t));

export function createFuryScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion } = options;
    const view = createStage(canvas, { reducedMotion, fov: 20, distance: 24, update });
    const { renderer, scene, camera, invalidate } = view;
    renderer.toneMapping = THREE.NoToneMapping;

    const sun = new THREE.DirectionalLight('#ffffff', 2.6);
    sun.position.set(-5, 9, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 1, far: 30 });
    scene.add(sun, new THREE.HemisphereLight('#ffffff', '#c9b8ff', 1.25));

    const ramp = toonRamp();
    const paint = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
    const thick = outline(0.055);
    const thin = outline(0.035);
    const black = new THREE.MeshBasicMaterial({ color: INK });
    const white = paint('#ffffff');

    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, at: [number, number, number] = [0, 0, 0], ink: THREE.Material | null = thin) => {
        const m = new THREE.Mesh(geometry, material);
        m.position.set(...at);
        m.castShadow = m.receiveShadow = true;
        if (ink) m.add(new THREE.Mesh(geometry, ink));
        parent.add(m);
        return m;
    };
    const box = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

    // ── The club room ───────────────────────────────────────────────────────
    const room = new THREE.Group();
    scene.add(room);
    const wallMat = paint('#3657c9');
    mesh(box(11.4, 0.45, 6.2, 0.2), paint('#ffd27a'), room, [0, -0.22, 0], thick);
    mesh(box(11.4, 5.1, 0.35, 0.16), wallMat, room, [0, 2.35, -2.95], thick);
    mesh(box(11.1, 0.3, 0.12, 0.05), white, room, [0, 0.2, -2.72], null);
    mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.05, 48), paint('#ff5a5f'), room, [0, 0.03, 0.75], thin);
    mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.06, 48), paint('#fff3d6'), room, [0, 0.035, 0.75], null);

    // Pennants on a string.
    const flagShape = new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, -0.46)]);
    const flagGeo = new THREE.ShapeGeometry(flagShape);
    const flagColors = ['#ff5a5f', '#ffffff', '#4edbfc', '#ffc83d'].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    const sag = (x: number) => 4.62 - 0.32 * (1 - ((Math.abs(x) - 3.95) / 1.35) ** 2);
    const flags: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
        const pts = Array.from({ length: 16 }, (_, i) => new THREE.Vector3(side * (2.6 + i * 0.18), sag(2.6 + i * 0.18), -2.7));
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 6), black, room, [0, 0, 0], null);
        for (let i = 0; i < 5; i++) {
            const x = 2.88 + i * 0.54;
            const f = new THREE.Mesh(flagGeo, flagColors[(i + (side > 0 ? 2 : 0)) % 4]);
            f.position.set(side * x, sag(x), -2.68);
            room.add(f);
            flags.push(f);
        }
    }

    // Shelf with a cup on the left, a plant in the right corner.
    mesh(box(1.7, 0.12, 0.5), white, room, [-4.35, 2.75, -2.5]);
    const gold = paint('#ffc83d');
    const cup = new THREE.Group();
    cup.position.set(-4.6, 2.82, -2.45);
    room.add(cup);
    mesh(box(0.34, 0.14, 0.3), black, cup, [0, 0.07, 0], null);
    mesh(new THREE.LatheGeometry([[0.1, 0.14], [0.05, 0.3], [0.24, 0.42], [0.28, 0.75], [0.25, 0.75], [0.0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 24), gold, cup);
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 20), gold, cup, [s * 0.32, 0.6, 0], null);
    for (const [i, c] of ['#ff5a5f', '#4edbfc', '#ffffff'].entries()) mesh(box(0.14, 0.55 + i * 0.07, 0.36, 0.02), paint(c), room, [-4.05 + i * 0.17, 3.09 + i * 0.035, -2.5]);
    mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 24), white, room, [4.95, 0.28, -2.15]);
    const leafGeo = new THREE.SphereGeometry(0.5, 16, 12);
    leafGeo.scale(0.32, 1.25, 0.14);
    leafGeo.translate(0, 0.55, 0);
    leafGeo.computeVertexNormals();
    const leaves = [-0.7, -0.3, 0.1, 0.5, 0.85].map((a, i) => {
        const l = mesh(leafGeo, paint(i % 2 ? '#2f9e6b' : '#3fbf7f'), room, [4.95, 0.5, -2.15 + (i % 2) * 0.12]);
        l.rotation.z = a;
        return l;
    });

    // The big screen.
    const board = sheet(1280, 720);
    mesh(box(4.95, 2.95, 0.18, 0.12), black, room, [0, 2.95, -2.66], null);
    const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(4.66, 2.62), new THREE.MeshBasicMaterial({ map: board.texture }));
    boardFace.position.set(0, 2.95, -2.56);
    room.add(boardFace);

    // ── Players ─────────────────────────────────────────────────────────────
    interface Player {
        team: Team; index: number; group: THREE.Group; arm: THREE.Group; hoodie: THREE.MeshToonMaterial; mark: THREE.Sprite;
        seat: THREE.Vector3; start: THREE.Vector3; gone: number; arrive: number; raise: number; hop: number; pop: number;
    }
    const bodyGeo = new THREE.CapsuleGeometry(0.36, 0.42, 8, 24);
    const headGeo = new THREE.SphereGeometry(0.4, 32, 24);
    const hairGeo = new THREE.SphereGeometry(0.435, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.46);
    const armGeo = new THREE.CapsuleGeometry(0.1, 0.42, 6, 12);
    armGeo.translate(0, 0.28, 0);
    const eyeGeo = new THREE.SphereGeometry(0.05, 12, 8);
    const bandGeo = new THREE.TorusGeometry(0.44, 0.045, 8, 32, Math.PI);
    const cupGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 20);
    cupGeo.rotateZ(Math.PI / 2);

    const badge = (draw: (c: CanvasRenderingContext2D) => void, color: string) => {
        const s = sheet(256, 256);
        s.ctx.lineWidth = 16;
        s.ctx.strokeStyle = INK;
        s.ctx.fillStyle = color;
        s.ctx.beginPath();
        s.ctx.arc(128, 128, 104, 0, Math.PI * 2);
        s.ctx.fill();
        s.ctx.stroke();
        s.ctx.lineCap = s.ctx.lineJoin = 'round';
        draw(s.ctx);
        return new THREE.SpriteMaterial({ map: s.texture, transparent: true, depthTest: false });
    };
    const yes = badge((c) => {
        c.lineWidth = 28;
        c.strokeStyle = '#ffffff';
        c.beginPath();
        c.moveTo(82, 132);
        c.lineTo(114, 166);
        c.lineTo(176, 92);
        c.stroke();
    }, '#23a55a');
    const bang = badge((c) => {
        c.lineWidth = 28;
        c.strokeStyle = '#ffffff';
        c.beginPath();
        c.moveTo(128, 72);
        c.lineTo(128, 138);
        c.moveTo(128, 182);
        c.lineTo(128, 183);
        c.stroke();
    }, '#f0383f');

    const colors: Record<Team, THREE.Color> = { RL1: new THREE.Color('#ff5a5f'), RL2: new THREE.Color('#34c27b') };
    const grey = new THREE.Color('#b9b4c9');
    const looks: [string, string][] = [['#8d5a3c', '#241a2e'], ['#f2c29b', '#c65a2e'], ['#c98a5e', '#3b2415'], ['#ffd9bd', '#6b3fa0']];
    const players: Player[] = (['RL1', 'RL2'] as Team[]).flatMap((team, t) => [0, 1].map((index): Player => {
        const [skin, hair] = looks[t * 2 + index];
        const group = new THREE.Group();
        room.add(group);
        const hoodie = paint('#ffffff');
        mesh(bodyGeo, hoodie, group, [0, 0.62, 0]);
        const head = mesh(headGeo, paint(skin), group, [0, 1.52, 0]);
        const h = mesh(hairGeo, paint(hair), head, [0, 0.02, -0.03]);
        h.rotation.x = -0.28;
        for (const s of [-1, 1]) {
            mesh(eyeGeo, black, head, [s * 0.14, -0.02, 0.37], null);
            mesh(cupGeo, black, head, [s * 0.44, -0.02, 0], null);
        }
        mesh(bandGeo, black, head, [0, 0, 0], null);
        const rest = new THREE.Group();
        const s = index ? 1 : -1;
        rest.position.set(-s * 0.36, 0.95, 0.05);
        rest.rotation.z = Math.PI + s * -0.35;
        mesh(armGeo, hoodie, rest);
        const arm = new THREE.Group();
        arm.position.set(s * 0.36, 0.95, 0.05);
        mesh(armGeo, hoodie, arm);
        group.add(rest, arm);
        const mark = new THREE.Sprite(yes);
        mark.position.set(0, 2.45, 0.2);
        mark.renderOrder = 5;
        group.add(mark);
        const seat = new THREE.Vector3((t ? 1 : -1) * 3.75 + (index - 0.5) * 1.5, 0, -0.75);
        const start = team === 'RL1' ? seat.clone() : new THREE.Vector3(1.75 + index * 1.25, 0, 0.5 + index * 0.25);
        group.userData = { team, index };
        return { team, index, group, arm, hoodie, mark, seat, start, gone: 0, arrive: team === 'RL1' ? 1 : 0, raise: 0, hop: 0, pop: 0 };
    }));

    // ── Desks ───────────────────────────────────────────────────────────────
    const desk = (x: number) => {
        const g = new THREE.Group();
        g.position.set(x, 0, 0.15);
        room.add(g);
        mesh(box(3.2, 0.16, 1.05), white, g, [0, 0.74, 0], thick);
        for (const s of [-1, 1]) mesh(box(0.16, 0.7, 0.85), paint('#7a5cff'), g, [s * 1.4, 0.35, 0]);
        const glow = [0, 1].map((i) => {
            const lx = (i - 0.5) * 1.5;
            const lid = mesh(box(0.86, 0.56, 0.06, 0.04), paint('#e6e4f0'), g, [lx, 1.08, 0.1]);
            lid.rotation.x = 0.22;
            mesh(box(0.86, 0.05, 0.5, 0.02), paint('#cfccdf'), g, [lx, 0.84, -0.15], null);
            const dot = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20), new THREE.MeshBasicMaterial({ color: '#4edbfc' }), lid, [0, 0, 0.035], null);
            dot.rotation.x = Math.PI / 2;
            return dot;
        });
        return { g, glow };
    };
    desk(-3.75);
    const deskTwo = desk(3.75);
    let deskIn = 0;

    // ── Fury ────────────────────────────────────────────────────────────────
    const R = 0.95;
    const u = R / 100; // logo units to world units
    const fury = new THREE.Group();
    room.add(fury);
    const head = mesh(new THREE.SphereGeometry(R, 48, 32), paint('#4edbfc'), fury, [0, 0, 0], thick);
    const face = new THREE.Group();
    head.add(face);
    const eyes = [-65.5, 66.5].map((x) => {
        const e = new THREE.Mesh(sticker(ellipse(x * u, 17.5 * u, 12.5 * u, 12.5 * u), R, 0.012), black);
        face.add(e);
        return e;
    });
    const mouth = new THREE.Group();
    face.add(mouth);
    mouth.add(new THREE.Mesh(sticker([...ellipse(-0.5 * u, -10 * u, 23.5 * u, 22 * u, Math.PI, Math.PI * 2), [23 * u, 12 * u], [-24 * u, 12 * u]], R, 0.012), black));
    mouth.add(new THREE.Mesh(sticker([...ellipse(-0.5 * u, -10 * u, 22.2 * u, 20.7 * u, Math.PI * 1.1, Math.PI * 1.52, 14), [-6 * u, -23.5 * u], [-13 * u, -18 * u]], R, 0.02), new THREE.MeshBasicMaterial({ color: '#ff6868', side: THREE.DoubleSide })));
    const gloveGeo = new THREE.SphereGeometry(0.24, 24, 16);
    const hands = [-1, 1].map((s) => {
        const h = mesh(gloveGeo, white, fury, [s * 1.3, -0.35, 0.3], thick);
        mesh(new THREE.CapsuleGeometry(0.07, 0.14, 4, 10), white, h, [-s * 0.16, 0.16, 0.08]).rotation.z = s * 0.6;
        return h;
    });

    // ── Confetti ────────────────────────────────────────────────────────────
    const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 140);
    bits.frustumCulled = false;
    const paper = ['#ff5a5f', '#ffc83d', '#4edbfc', '#34c27b', '#ffffff'].map((c) => new THREE.Color(c));
    const bitSeed = Array.from({ length: 140 }, (_, i) => {
        bits.setColorAt(i, paper[i % 5]);
        return { x: (Math.random() - 0.5) * 11, z: Math.random() * 4 - 1.5, d: Math.random() * 1.2, v: 1.7 + Math.random() * 1.4, s: 2 + Math.random() * 5 };
    });
    bits.visible = false;
    scene.add(bits);

    // ── What the big screen shows ───────────────────────────────────────────
    const FONT = '"Grandstander Variable", system-ui, sans-serif';
    const cats = new Image();
    cats.src = options.catsUrl;
    cats.onload = () => { drawn = ''; invalidate(); };
    let drawn = '';

    function drawBoard() {
        const s = state;
        const minutes = practising() ? Math.min(90, Math.floor(clock * 30)) : 90;
        const key = JSON.stringify([s, s.round === 'practice' && s.solved ? minutes : 0]);
        if (key === drawn) return;
        drawn = key;
        const c = board.ctx;
        const W = 1280;
        const text = (str: string, x: number, y: number, size: number, color = '#ffffff', weight = 700, align: CanvasTextAlign = 'left') => {
            c.font = `${weight} ${size}px ${FONT}`;
            c.fillStyle = color;
            c.textAlign = align;
            c.fillText(str, x, y);
        };
        const slab = (x: number, y: number, w: number, h: number, color: string, r = 26) => {
            c.fillStyle = color;
            c.beginPath();
            c.roundRect(x, y, w, h, r);
            c.fill();
        };
        c.fillStyle = '#231c3a';
        c.fillRect(0, 0, W, 720);
        slab(0, 0, 26, 720, '#4edbfc', 0);

        if (s.round === 'team') {
            text(s.solved ? 'RL2' : 'Teams', 90, 140, 92);
            const list = s.solved ? ['#  team-chat', '♪  Voice Chat'] : ['RL1'];
            list.forEach((l, i) => { slab(90, 200 + i * 150, 760, 120, '#3a3160'); text(l, 135, 282 + i * 150, 64); });
            if (!s.solved) { c.setLineDash([22, 18]); c.strokeStyle = '#8d82bd'; c.lineWidth = 6; c.beginPath(); c.roundRect(93, 353, 754, 114, 26); c.stroke(); c.setLineDash([]); text('Nobody here yet', 135, 428, 52, '#c8c0ea', 500); }
        } else if (s.round === 'scrim') {
            text(!s.solved ? 'No matches yet' : s.finished ? 'Scrim Scheduled' : 'Confirm The Scrim', 90, 140, 86);
            (['RL2', 'RL1'] as Team[]).forEach((team, i) => {
                const x = 90 + i * 600;
                slab(x, 210, 500, 340, team === 'RL2' ? '#1f7a4f' : '#b52f3a');
                text(team, x + 250, 335, 120, '#ffffff', 800, 'center');
                s.votes[team].forEach((v, k) => {
                    c.beginPath();
                    c.arc(x + 180 + k * 140, 450, 48, 0, Math.PI * 2);
                    c.fillStyle = v ? '#ffffff' : 'rgba(0,0,0,.28)';
                    c.fill();
                    if (v) { c.strokeStyle = '#1f7a4f'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 158 + k * 140, 452); c.lineTo(x + 174 + k * 140, 470); c.lineTo(x + 204 + k * 140, 430); c.stroke(); }
                });
            });
            if (s.solved) text('Tomorrow at 3:00 PM', 640, 650, 60, '#ffd27a', 600, 'center');
        } else if (s.round === 'photo') {
            text(s.verdict === 'deny' ? 'Denied' : s.verdict ? 'Posted' : s.solved ? 'Image requested' : 'One photo waiting', 90, 140, 66);
            slab(90, 200, 560, 300, '#3a3160');
            const lines = s.verdict === 'quiet' ? ['No note attached'] : s.solved ? ['“Pls approve I want', 'to share my cats”'] : ['A moderator has', 'to see it first'];
            lines.forEach((l, i) => text(l, 130, 300 + i * 78, 54, '#ffffff', 500));
            c.save();
            c.beginPath();
            c.roundRect(740, 60, 450, 600, 30);
            c.clip();
            slab(740, 60, 450, 600, '#3a3160', 0);
            if (s.solved && cats.complete) c.drawImage(cats, 740, 60, 450, 600);
            else text('?', 965, 460, 300, '#8d82bd', 800, 'center');
            if (s.verdict === 'deny') { c.fillStyle = 'rgba(200,30,40,.6)'; c.fillRect(740, 60, 450, 600); }
            c.restore();
        } else if (s.round === 'automod') {
            text('AutoMod blocked a message', 90, 140, 74);
            slab(90, 210, 1100, 400, s.solved ? '#b52f3a' : '#3a3160');
            if (s.solved) { text('3', 270, 520, 330, '#ffffff', 800, 'center'); text('total infractions', 460, 450, 82); } else text('How many is that?', 640, 440, 84, '#ffffff', 600, 'center');
        } else if (s.round === 'practice') {
            text(!s.solved ? 'RL2 is in Voice Chat' : s.finished ? 'RL2 Practice Ended.' : 'RL2 is practicing', 90, 140, 80);
            slab(90, 210, 1100, 400, '#1f7a4f');
            const m = s.solved ? minutes : 0;
            text(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, 640, 500, 270, '#ffffff', 800, 'center');
        } else {
            text('Good club night', 640, 330, 124, '#ffffff', 800, 'center');
            text('See you tomorrow at 3', 640, 450, 68, '#ffd27a', 600, 'center');
        }
        board.texture.needsUpdate = true;
    }

    // ── State ───────────────────────────────────────────────────────────────
    let state: RoomState = { round: 'team', solved: false, finished: false, votes: { RL1: [false, false], RL2: [false, false] }, verdict: null, away: 0 };
    let time = 0;
    let clock = 0;
    let mood = 0; // counts down after a right (+) or wrong (-) answer
    let talk = 0;
    let party = -1;
    const pointer = { x: 0, y: 0, on: false };
    const look = { x: 0, y: 0 };
    const practising = () => state.round === 'practice' && state.solved && !state.finished;

    function update(dt: number, still: boolean) {
        time += dt;
        const s = state;
        if (practising()) clock += dt;
        drawBoard();

        // Frame the room, whatever the shape of the canvas.
        const tall = camera.aspect < 1.15;
        const fit = Math.max((tall ? 11 : 13.2) / camera.aspect, tall ? 6 : 7.7);
        const dist = fit / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        const sway = still ? 0 : look.x * 0.05;
        camera.position.set(Math.sin(sway) * dist, 2.15 + dist * 0.2, Math.cos(sway) * dist * 0.98);
        camera.lookAt(0, tall ? 2.1 : 1.85, -0.4);

        const hasTeam = s.round !== 'team' || s.solved;
        deskIn = still ? +hasTeam : Math.min(1, Math.max(0, deskIn + (hasTeam ? dt : -dt * 3) * 1.1));
        deskTwo.g.visible = deskIn > 0;
        deskTwo.g.position.y = (1 - Math.min(1, deskIn * 2.6)) * 7;
        const squash = deskIn > 0.38 && deskIn < 1 ? Math.sin((deskIn - 0.38) * 22) * Math.exp(-(deskIn - 0.38) * 9) * 0.22 : 0;
        deskTwo.g.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);

        for (const p of players) {
            const seated = p.team === 'RL1' || hasTeam;
            const wait = p.team === 'RL2' ? 0.45 + p.index * 0.2 : 0;
            const go = seated && (still || deskIn > wait || p.team === 'RL1');
            p.arrive = still ? +go : Math.min(1, Math.max(0, p.arrive + (go ? dt : -dt) * 1.5));
            const left = s.round === 'practice' && p.team === 'RL2' && p.index >= 2 - s.away ? 1 : 0;
            p.gone = still ? left : Math.min(1, Math.max(0, p.gone + (left ? dt : -dt) * 1.1));
            const a = p.arrive;
            const jumps = Math.abs(Math.sin(a * Math.PI * 2)) * 0.7 * (a < 1 ? 1 : 0) + Math.abs(Math.sin(p.gone * Math.PI * 4)) * 0.45 * (p.gone < 1 ? 1 : 0);
            p.group.position.lerpVectors(p.start, p.seat, a);
            p.group.position.x += p.gone * 0.6;
            p.group.position.z += p.gone * 2.3;
            p.hop = Math.max(0, p.hop - dt * 1.8);
            const cheer = s.round === 'done' || (s.round === 'photo' && (s.verdict === 'approve' || s.verdict === 'quiet'));
            const bob = still ? 0 : cheer ? Math.abs(Math.sin(time * 6 + p.index * 1.3 + (p.team === 'RL1' ? 0.8 : 0))) * 0.24 : Math.sin(time * 2.2 + p.index * 2) * 0.018;
            p.group.position.y = jumps + bob + Math.abs(Math.sin(p.hop * Math.PI * 2)) * 0.55;
            p.group.rotation.y = still ? 0 : Math.sin(time * 0.8 + p.index * 3) * 0.12;

            const voted = s.round === 'scrim' && s.solved && s.votes[p.team][p.index];
            const up = voted || cheer ? 1 : 0;
            p.raise += (up - p.raise) * damp(12, dt, still);
            const side = p.index ? 1 : -1;
            p.arm.rotation.z = THREE.MathUtils.lerp(Math.PI + side * 0.35, -side * 0.2, p.raise);
            const target = p.team === 'RL1' ? colors.RL1 : seated ? colors.RL2 : grey;
            p.hoodie.color.lerp(target, damp(7, dt, still));

            const naughty = s.round === 'automod' && p.team === 'RL1' && p.index === 1;
            const show = voted || naughty ? 1 : 0;
            p.mark.material = naughty ? bang : yes;
            p.pop = still ? show : Math.min(1, Math.max(0, p.pop + (show ? dt * 1.9 : -dt * 7)));
            p.mark.visible = p.pop > 0;
            p.mark.scale.setScalar(Math.max(0.001, boing(p.pop) * 0.72));
        }

        // Fury hosts from the middle of the rug.
        look.x += ((pointer.on ? pointer.x : 0) - look.x) * damp(6, dt, still);
        look.y += ((pointer.on ? pointer.y : 0) - look.y) * damp(6, dt, still);
        const wasMood = mood;
        mood = mood > 0 ? Math.max(0, mood - dt) : Math.min(0, mood + dt);
        const no = wasMood < 0 && !still ? Math.sin(time * 17) * 0.4 * Math.min(1, -mood * 2) : 0;
        const joy = s.round === 'done' ? 1 : still ? 0 : Math.max(0, mood);
        const leap = still ? 0 : s.round === 'done' ? Math.abs(Math.sin(time * 4)) * 0.6 : Math.abs(Math.sin(Math.min(1, joy) * Math.PI * 2)) * 0.75;
        fury.position.set(0, 1.16 + leap + (still ? 0 : Math.sin(time * 1.9) * 0.05), 1.05);
        head.rotation.y = look.x * 0.5 + no;
        head.rotation.x = -look.y * 0.22 + 0.02;
        head.rotation.z = still ? 0 : Math.sin(time * 1.2) * 0.03;
        const stretch = still ? 0 : leap * 0.08;
        head.scale.set(1 - stretch, 1 + stretch, 1 - stretch);
        talk = Math.max(0, talk - dt);
        const open = still || talk === 0 ? 1 : 0.72 + Math.abs(Math.sin(time * 13)) * 0.42;
        mouth.scale.set(1, open, 1);
        const blink = !still && time % 3.7 < 0.12 ? 0.12 : 1;
        for (const e of eyes) { e.scale.y = blink; e.position.y = 17.5 * u * (1 - blink); }
        hands.forEach((h, i) => {
            const side = i ? 1 : -1;
            const wave = still ? 0 : Math.sin(time * 2.4 + i * 2) * 0.05 + (talk > 0 ? Math.sin(time * 8 + i * 2.2) * 0.12 : 0);
            const lift = Math.min(1, joy * 2);
            h.position.set(side * (1.3 + lift * 0.05), -0.35 + wave + lift * 1.15, 0.3);
        });

        if (!still) {
            flags.forEach((f, i) => { f.rotation.x = Math.sin(time * 1.8 + i) * 0.14; });
            leaves.forEach((l, i) => { l.rotation.x = Math.sin(time * 1.1 + i) * 0.05; });
        }

        bits.visible = party >= 0;
        if (party >= 0) {
            party += dt;
            const o = new THREE.Object3D();
            bitSeed.forEach((b, i) => {
                const t = still ? 0.9 + b.d * 1.6 : Math.max(0, party - b.d);
                const y = 7.4 - t * b.v;
                o.position.set(b.x + Math.sin(t * b.s) * 0.3, Math.max(y, 0.04), b.z);
                if (y > 0.04) o.rotation.set(t * b.s, t * b.s * 0.7 + i, 0); else o.rotation.set(-Math.PI / 2, 0, i);
                o.scale.setScalar(t > 0 ? 1 : 0.001);
                o.updateMatrix();
                bits.setMatrixAt(i, o.matrix);
            });
            bits.instanceMatrix.needsUpdate = true;
        }
    }

    // ── Pointer: players can be clicked to vote ─────────────────────────────
    const ray = new THREE.Raycaster();
    const place = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const hit = () => {
        ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
        return players.find((p) => ray.intersectObject(p.group, true).some((h) => !(h.object instanceof THREE.Sprite)));
    };
    const canVote = () => state.round === 'scrim' && state.solved && !state.finished;
    const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        place(e);
        pointer.on = true;
        canvas.style.cursor = canVote() && hit() ? 'pointer' : '';
        invalidate();
    };
    const onLeave = () => { pointer.on = false; invalidate(); };
    const onClick = (e: MouseEvent) => {
        place(e as PointerEvent);
        const p = hit();
        if (!p) return;
        p.hop = 1;
        options.onPlayer(p.team, p.index);
    };
    canvas.addEventListener('click', onClick);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.fonts.load(`700 40px ${FONT}`).then(() => { drawn = ''; invalidate(); });

    return {
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        setRoom(next: RoomState) {
            if (next.round !== state.round || !next.solved) clock = 0;
            if (next.round === 'done' && state.round !== 'done') party = 0;
            if (next.round !== 'done') party = -1;
            state = JSON.parse(JSON.stringify(next));
            invalidate();
        },
        setNight(on: boolean) {
            wallMat.color.set(on ? '#2b3f9b' : '#3657c9');
            sun.intensity = on ? 2 : 2.6;
            sun.color.set(on ? '#cfd6ff' : '#ffffff');
            invalidate();
        },
        react(right: boolean) { mood = right ? 1 : -1; talk = 1.6; invalidate(); },
        speak() { talk = 1.6; invalidate(); },
        dispose() {
            window.removeEventListener('pointermove', onMove);
            document.documentElement.removeEventListener('pointerleave', onLeave);
            canvas.removeEventListener('click', onClick);
            bits.dispose();
            view.dispose(ramp, yes, bang, yes.map!, bang.map!, board.texture, ...flagColors);
        },
    };
}
