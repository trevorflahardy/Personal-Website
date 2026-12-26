import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeStudio, createStage, damp, smoothstep } from '@/lib/three-stage';

export type PocketScene = ReturnType<typeof createPocketScene>;

interface Options {
    reducedMotion: boolean;
    /** Element that receives drags and taps. The canvas sits above the title, so it can't. */
    surface: HTMLElement;
    onBalls: (loaded: number) => void;
}

// One unit is 10 cm, so a 74 mm ball has a radius of 0.37.
const BALL = 0.37;
const SPREAD = 0.4;
const DEPTH = 0.42;
const SLOTS = [
    { x: -SPREAD, y: 0, out: (150 * Math.PI) / 180 },
    { x: SPREAD, y: 0, out: (30 * Math.PI) / 180 },
    { x: 0, y: -SPREAD * Math.sqrt(3), out: (270 * Math.PI) / 180 },
];
const HOOK_Y = 1.45; // where the carabiner hangs from the strap

interface Pose { x: number; y: number; size: number; yaw: number; pitch: number }
const WIDE: Pose[] = [
    { x: 0, y: 0.02, size: 0.28, yaw: -0.16, pitch: 0 },
    { x: -0.2, y: 0.1, size: 0.42, yaw: 0.62, pitch: 0.16 },
];
const TALL: Pose[] = [
    { x: 0, y: 0.18, size: 0.155, yaw: -0.16, pitch: 0 },
    { x: 0, y: 0.225, size: 0.165, yaw: 0.5, pitch: 0.14 },
];

// Turns a centre line into a flat band with round ends.
const band = (line: THREE.Vector2[], half: number) => {
    const left: THREE.Vector2[] = [];
    const right: THREE.Vector2[] = [];
    line.forEach((p, i) => {
        const dir = line[Math.min(i + 1, line.length - 1)].clone().sub(line[Math.max(i - 1, 0)]).normalize();
        const side = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(half);
        left.push(p.clone().add(side));
        right.push(p.clone().sub(side));
    });
    const cap = (p: THREE.Vector2, from: THREE.Vector2) =>
        Array.from({ length: 7 }, (_, i) => from.clone().sub(p).rotateAround(new THREE.Vector2(), -((i + 1) * Math.PI) / 8).add(p));
    const end = line[line.length - 1];
    return new THREE.Shape([
        ...left, ...cap(end, left[left.length - 1]),
        ...right.reverse(), ...cap(line[0], right[right.length - 1]),
    ]);
};

const extrude = (shape: THREE.Shape, depth: number, bevel = 0.022) => {
    const g = new THREE.ExtrudeGeometry(shape, {
        depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, bevelOffset: -bevel, curveSegments: 24,
    });
    g.translate(0, 0, -depth / 2 + bevel);
    return toCreasedNormals(g, 0.6);
};

// Fine stripes, like the layers left by a printer nozzle.
const stripes = () => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 64; y++) {
        const v = Math.round(255 * Math.sqrt(Math.abs(Math.sin((y / 64) * Math.PI))));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, 4, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
};

// The 40 holes of an outdoor ball are cut in the shader, with a soft rim.
const HOLES = 40;
const holeDirections = Array.from({ length: HOLES }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / HOLES;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
});
const drill = (material: THREE.MeshStandardMaterial) => {
    material.alphaToCoverage = true;
    // Keep the canvas opaque where a soft hole edge covers something solid.
    material.blending = THREE.CustomBlending;
    material.blendSrc = THREE.OneFactor;
    material.blendDst = THREE.ZeroFactor;
    material.blendSrcAlpha = material.blendDstAlpha = THREE.OneFactor;
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uHoles = { value: holeDirections };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vDir;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDir = position;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
varying vec3 vDir;
uniform vec3 uHoles[${HOLES}];
float holeEdge; vec3 holeAt;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
{
    vec3 d = normalize(vDir); float best = -1.0;
    for (int i = 0; i < ${HOLES}; i++) { float c = dot(d, uHoles[i]); if (c > best) { best = c; holeAt = uHoles[i]; } }
    holeEdge = acos(clamp(best, -1.0, 1.0)) - 0.108;
    float soft = max(fwidth(holeEdge), 1e-4);
    diffuseColor.a = clamp(holeEdge / soft + 0.5, 0.0, 1.0);
    if (diffuseColor.a < 0.02) discard;
}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
    float rim = 1.0 - smoothstep(0.0, 0.035, holeEdge);
    vec3 inward = normalize((viewMatrix * vec4(holeAt, 0.0)).xyz);
    normal = normalize(normal + (normal - inward * dot(normal, inward)) * -4.0 * rim);
}`);
    };
    return material;
};

export function createPocketScene(canvas: HTMLCanvasElement, options: Options) {
    const { reducedMotion, surface } = options;
    const view = createStage(canvas, { reducedMotion, update });
    const { renderer, scene, camera, invalidate } = view;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    // An open court: bright sky above, blue ground below, the sun from the left.
    scene.environment = bakeStudio(renderer, '#7d9db8', [
        { at: [0, 14, 2], size: [22, 18], color: '#dcecff', power: 2.6 },
        { at: [-9, 8, 7], size: [5, 5], color: '#fff3da', power: 14 },
        { at: [0, -12, 0], size: [26, 26], color: '#2c66a5', power: 0.7 },
        { at: [10, 1, 5], size: [3, 10], color: '#ffffff', power: 2.2 },
    ]);
    const sun = new THREE.DirectionalLight('#fff1d8', 3.1);
    sun.position.set(-4, 6.5, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 2.5;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3.4, bottom: -3, near: 1, far: 18 });
    scene.add(sun, sun.target);

    // ── Materials ───────────────────────────────────────────────────────────
    const layerMap = stripes();
    layerMap.repeat.set(1, 62);
    const sideMat = new THREE.MeshStandardMaterial({ roughness: 0.42, bumpMap: layerMap, bumpScale: 0.9 });
    const topMap = stripes();
    topMap.repeat.set(1, 34);
    topMap.rotation = Math.PI / 4;
    const topMat = new THREE.MeshStandardMaterial({ roughness: 0.46, bumpMap: topMap, bumpScale: 0.35 });
    const plastic = [topMat, sideMat];
    const metal = new THREE.MeshStandardMaterial({ color: '#c4cad0', metalness: 1, roughness: 0.27 });
    const steel = new THREE.MeshStandardMaterial({ color: '#8f979e', metalness: 1, roughness: 0.35 });
    const ballMat = drill(new THREE.MeshStandardMaterial({ color: '#d3ec15', roughness: 0.5 }));
    const ballInside = drill(new THREE.MeshStandardMaterial({ color: '#8c9d0b', roughness: 0.8, side: THREE.BackSide }));

    const weave = document.createElement('canvas');
    weave.width = weave.height = 32;
    const wctx = weave.getContext('2d')!;
    wctx.fillStyle = '#777';
    wctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x += 8) {
        wctx.fillStyle = (x + y) % 16 ? '#ddd' : '#333';
        wctx.fillRect(x + 1, y + 1, 6, 6);
    }
    const weaveMap = new THREE.CanvasTexture(weave);
    weaveMap.wrapS = weaveMap.wrapT = THREE.RepeatWrapping;
    weaveMap.repeat.set(12, 12);
    const strapMat = new THREE.MeshStandardMaterial({ color: '#1f2933', roughness: 0.92, bumpMap: weaveMap, bumpScale: 1.5 });

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
        const o = new THREE.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        return o;
    };

    // ── Model ───────────────────────────────────────────────────────────────
    const stage = new THREE.Group(); // position and size on screen
    scene.add(stage);

    // Bag strap: a loop of webbing that hangs from above and folds under the hook.
    const strap = new THREE.Group();
    const fold = Array.from({ length: 17 }, (_, i) => {
        const a = Math.PI + (i / 16) * Math.PI;
        return new THREE.Vector2(Math.cos(a) * 0.075, Math.sin(a) * 0.075);
    });
    const strapShape = band([new THREE.Vector2(-0.075, 3), ...fold, new THREE.Vector2(0.075, 3)], 0.013);
    const strapGeo = extrude(strapShape, 0.3, 0.005);
    strapGeo.rotateY(Math.PI / 2);
    strap.add(mesh(strapGeo, strapMat));
    const stitch = new THREE.MeshStandardMaterial({ color: '#e8edf0', roughness: 0.8 });
    const stitches = new THREE.InstancedMesh(new RoundedBoxGeometry(0.008, 0.035, 0.006, 1, 0.003), stitch, 80);
    const place = new THREE.Matrix4();
    for (let i = 0; i < 80; i++) stitches.setMatrixAt(i, place.makeTranslation(i % 2 ? 0.125 : -0.125, 0.14 + Math.floor(i / 2) * 0.06, 0.09));
    strap.add(stitches);
    strap.position.y = HOOK_Y + 0.02;
    stage.add(strap);

    const hang = new THREE.Group(); // pivots where the carabiner meets the strap
    const spin = new THREE.Group(); // free rotation once unclipped
    const body = new THREE.Group(); // carabiner and holder, with the origin between the top balls
    hang.add(spin);
    spin.add(body);
    stage.add(hang);

    // Carabiner: a rounded D with a sprung gate on the right.
    const spine = new THREE.CatmullRomCurve3([
        [0.2, 0.72], [0.19, 0.6], [0.1, 0.535], [0, 0.53], [-0.1, 0.545], [-0.19, 0.63], [-0.215, 0.8], [-0.225, 1.1],
        [-0.215, 1.3], [-0.14, 1.42], [0, 1.45], [0.13, 1.42], [0.21, 1.33], [0.215, 1.22],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
    body.add(mesh(new THREE.TubeGeometry(spine, 120, 0.042, 18), metal));
    const cap = new THREE.SphereGeometry(0.042, 18, 12);
    [[0.2, 0.72], [0.215, 1.22]].forEach(([x, y]) => { const s = mesh(cap, metal); s.position.set(x, y, 0); body.add(s); });
    const gate = new THREE.Group();
    const gateBar = mesh(new THREE.CapsuleGeometry(0.031, 0.46, 6, 16), steel);
    gateBar.position.y = 0.26;
    const pinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.1, 16);
    pinGeo.rotateX(Math.PI / 2);
    gate.add(gateBar, mesh(pinGeo, steel));
    gate.position.set(0.2, 0.72, 0);
    body.add(gate);

    // Holder: three open cradles that share walls, and an arch for the carabiner.
    const holder = new THREE.Group();
    body.add(holder);
    const printed = (shape: THREE.Shape, depth: number) => {
        const o = mesh(extrude(shape, depth), plastic);
        holder.add(o);
        return o;
    };
    for (const s of SLOTS) {
        const line: THREE.Vector2[] = [];
        const gap = 1.02;
        for (let i = 0; i <= 56; i++) {
            const a = s.out + gap + ((Math.PI * 2 - gap * 2) * i) / 56;
            // The tips turn outward so a ball can push its way in.
            const lip = Math.max(0, Math.abs(i / 56 - 0.5) * 2 - 0.9) * 10;
            const r = 0.392 + lip * lip * 0.05;
            line.push(new THREE.Vector2(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r));
        }
        printed(band(line, 0.034), DEPTH);
    }
    const web = new THREE.Shape([[-0.2, 0.36], [0, 0.17], [0.2, 0.36], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)));
    printed(web, DEPTH * 0.96);
    const core = new THREE.Shape([[-0.1, -0.2], [0.1, -0.2], [0.05, -0.31], [-0.05, -0.31]].map(([x, y]) => new THREE.Vector2(x, y)));
    printed(core, DEPTH * 0.9);
    const archLine = Array.from({ length: 25 }, (_, i) => {
        const a = Math.PI - (i / 24) * Math.PI;
        return new THREE.Vector2(Math.cos(a) * 0.15, 0.43 + Math.sin(a) * 0.15);
    });
    const archGeo = extrude(band([new THREE.Vector2(-0.15, 0.3), ...archLine, new THREE.Vector2(0.15, 0.3)], 0.036), 0.15);
    archGeo.rotateY(Math.PI / 2);
    holder.add(mesh(archGeo, plastic));

    // ── Balls ───────────────────────────────────────────────────────────────
    const ballGeo = new THREE.SphereGeometry(BALL, 72, 48);
    const innerGeo = new THREE.SphereGeometry(BALL * 0.94, 48, 32);
    type State = 'held' | 'coming' | 'going' | 'away';
    const balls = SLOTS.map((slot, i) => {
        const group = new THREE.Group();
        const shell = mesh(ballGeo, ballMat);
        const inside = new THREE.Mesh(innerGeo, ballInside);
        group.add(shell, inside);
        group.rotation.set(i * 1.3, i * 2.1, i * 0.7);
        group.position.set(slot.x, slot.y, 0);
        holder.add(group);
        return { group, slot, state: 'held' as State, t: 1, velocity: new THREE.Vector3(), bounces: 0 };
    });
    const held = () => balls.filter((b) => b.state === 'held' || b.state === 'coming').length;

    // ── State ───────────────────────────────────────────────────────────────
    let chapter = 0;
    let clipped = true;
    let free = 0; // 0 on the strap, 1 in your hand
    let clock = 0;
    let swing = 0;
    let swingSpeed = 0;
    let tip = 0;
    let tipSpeed = 0;
    let yaw = 0;
    let pitch = 0;
    let yawSpeed = 0;
    let night = 0;
    let nightTarget = 0;
    const pose: Pose = { ...WIDE[0] };
    const colour = new THREE.Color('#f1f0ec');
    const shown = colour.clone();
    const day = new THREE.Color('#fff1d8');
    const lamps = new THREE.Color('#dfe9ff');

    const between = (t: number, a: number, b: number) => smoothstep((t - a) / (b - a));

    function update(dt: number, still: boolean) {
        clock += dt;
        const set = camera.aspect < 0.95 ? TALL : WIDE;
        const f = smoothstep(still ? Math.round(chapter) : chapter);
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] = set[0][k] + (set[1][k] - set[0][k]) * f;
        const { w, h } = view.viewSize();
        const size = Math.min(h * pose.size, w * pose.size * (camera.aspect < 0.95 ? 2.1 : 0.72));
        stage.scale.setScalar(size);
        stage.position.set(w * pose.x, h * pose.y - 0.1 * size, 0);

        free = still ? (clipped ? 0 : 1) : THREE.MathUtils.clamp(free + (clipped ? -dt : dt) / 1.15, 0, 1);
        gate.rotation.z = 0.62 * between(free, 0, 0.18) * (1 - between(free, 0.55, 0.72));
        const aside = between(free, 0.14, 0.5) * (1 - between(free, 0.55, 1));
        const down = between(free, 0.5, 1);
        hang.position.set(-0.62 * aside, HOOK_Y - 0.36 * down, 0.55 * down);

        // Hanging: a damped pendulum, pulled off centre by an uneven load.
        const lean = balls.reduce((sum, b) => sum + (b.state === 'held' ? b.slot.x : 0), 0) * -0.22;
        if (still) { swing = lean; tip = 0; }
        else {
            const step = dt / 2;
            for (let i = 0; i < 2; i++) {
                if (!dragging) {
                    swingSpeed += (-(swing - lean * (1 - down)) * 26 - swingSpeed * 1.5) * step;
                    swing += swingSpeed * step;
                }
                tipSpeed += (-tip * 30 - tipSpeed * 1.8) * step;
                tip += tipSpeed * step;
            }
        }
        const breeze = still ? 0 : Math.sin(clock * 0.9) * 0.012;
        hang.rotation.z = swing + breeze;
        hang.rotation.x = tip;

        if (!dragging) {
            yaw += yawSpeed * dt;
            yawSpeed *= 1 - damp(1.6, dt, still);
            // On the strap it can only twist a little, then settles back.
            if (clipped) yaw += (Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 - yaw) * damp(3, dt, still);
            pitch += (0 - pitch) * damp(clipped ? 3 : 0.6, dt, still);
        }
        // In your hand it turns around its middle, not around the hook.
        const middle = THREE.MathUtils.lerp(0, HOOK_Y - 0.25, down);
        spin.position.y = -middle;
        body.position.y = -HOOK_Y + middle;
        spin.rotation.set(pose.pitch + pitch, pose.yaw + yaw, 0);

        for (const b of balls) {
            const g = b.group;
            if (b.state === 'coming') {
                b.t = still ? 1 : Math.min(1, b.t + dt / 0.55);
                const t = b.t;
                const push = 1 - between(t, 0.72, 1);
                g.position.set(
                    b.slot.x + (1 - between(t, 0, 0.75)) * 1.5,
                    b.slot.y - (1 - between(t, 0, 0.75)) * 1.4 + Math.sin(Math.PI * Math.min(1, t / 0.75)) * 0.35,
                    0.34 * push + (1 - between(t, 0, 0.75)) * 1.6,
                );
                g.rotation.x += dt * 7 * push;
                if (t === 1) {
                    b.state = 'held';
                    swingSpeed += b.slot.x * 1.8 + (b.slot.x ? 0 : 0.5);
                    tipSpeed += 1.5;
                }
            } else if (b.state === 'going') {
                if (still) { b.state = 'away'; }
                else {
                    b.velocity.y -= 13 * dt;
                    g.position.addScaledVector(b.velocity, dt);
                    g.rotation.x += dt * 5;
                    g.rotation.z -= b.velocity.x * dt * 2.4;
                    const floor = -h / 2 + BALL * size * 1.15;
                    if (g.position.y < floor && b.velocity.y < 0) {
                        g.position.y = floor;
                        b.velocity.y *= -0.62;
                        b.bounces++;
                    }
                    if (Math.abs(g.position.x) > w / 2 + size) b.state = 'away';
                }
            }
            g.visible = b.state !== 'away';
        }

        const k = damp(6, dt, still);
        shown.lerp(colour, k);
        topMat.color.copy(shown);
        sideMat.color.copy(shown);
        night += (nightTarget - night) * damp(3, dt, still);
        sun.color.lerpColors(day, lamps, night);
        sun.intensity = 3.1 - night * 0.7;
        scene.environmentIntensity = 0.75 - night * 0.5;
    }

    const load = (i = balls.findIndex((b) => b.state === 'away')) => {
        const b = balls[i] ?? balls.find((x) => x.state === 'going');
        if (!b || b.state === 'held' || b.state === 'coming') return;
        holder.add(b.group);
        b.group.scale.setScalar(1);
        b.state = 'coming';
        b.t = 0;
        options.onBalls(held());
        invalidate();
    };
    const release = (i = balls.map((b) => b.state).lastIndexOf('held')) => {
        const b = balls[i];
        if (!b || b.state !== 'held') return;
        scene.attach(b.group);
        const way = b.slot.x > 0 ? 1 : b.slot.x < 0 ? -1 : (i + clock * 10) % 2 > 1 ? 1 : -1;
        b.velocity.set(way * 1.25, 1.1, 1.5);
        b.state = 'going';
        b.bounces = 0;
        swingSpeed -= b.slot.x * 1.6;
        tipSpeed -= 1.9;
        options.onBalls(held());
        invalidate();
    };

    // ── Pointer ─────────────────────────────────────────────────────────────
    let dragging = false;
    let moved = 0;
    let px = 0;
    let py = 0;
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector2();
    const at = new THREE.Vector3();

    const aim = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(point, camera);
    };
    // The nearest slot under the pointer, or -1.
    const slotUnder = () => {
        let best = -1;
        let far = Infinity;
        SLOTS.forEach((s, i) => {
            holder.localToWorld(at.set(s.x, s.y, 0));
            if (ray.ray.distanceToPoint(at) > BALL * stage.scale.x) return;
            const d = at.distanceTo(camera.position);
            if (d < far) { far = d; best = i; }
        });
        return best;
    };
    const overThing = () => slotUnder() >= 0 || ray.intersectObject(body, true).length > 0;
    const isControl = (e: Event) => (e.target as HTMLElement).closest('a, button, p, h2');

    const onMove = (e: PointerEvent) => {
        if (!dragging) {
            if (e.pointerType !== 'mouse') return;
            aim(e);
            surface.style.cursor = !isControl(e) && overThing() ? 'grab' : '';
            return;
        }
        const dx = e.clientX - px;
        const dy = e.clientY - py;
        moved += Math.abs(dx) + Math.abs(dy);
        px = e.clientX;
        py = e.clientY;
        if (clipped) {
            swing = THREE.MathUtils.clamp(swing + dx * 0.003, -0.7, 0.7);
            swingSpeed = dx * 0.12;
            yaw = THREE.MathUtils.clamp(yaw + dx * 0.004, -0.9, 0.9);
        } else {
            yaw += dx * 0.01;
            yawSpeed = dx * 0.35;
        }
        pitch = THREE.MathUtils.clamp(pitch + dy * 0.006, -1.1, 1.1);
        invalidate();
    };
    const onDown = (e: PointerEvent) => {
        if (isControl(e)) return;
        aim(e);
        if (!overThing()) return;
        dragging = true;
        moved = 0;
        px = e.clientX;
        py = e.clientY;
        yawSpeed = 0;
        surface.setPointerCapture(e.pointerId);
        surface.style.cursor = 'grabbing';
        if (e.pointerType === 'mouse') e.preventDefault();
    };
    const onUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        surface.style.cursor = 'grab';
        if (moved < 8 && e.type === 'pointerup') {
            aim(e);
            const i = slotUnder();
            if (i >= 0) { if (balls[i].state === 'held') release(i); else load(i); }
        }
        invalidate();
    };
    surface.addEventListener('pointermove', onMove);
    surface.addEventListener('pointerdown', onDown);
    surface.addEventListener('pointerup', onUp);
    surface.addEventListener('pointercancel', onUp);

    return {
        load: () => load(),
        release: () => release(),
        setClipped(on: boolean) { clipped = on; if (on) yawSpeed = 0; else yawSpeed = 1.4; invalidate(); },
        setColour(hex: string) { colour.set(hex); invalidate(); },
        setNight(on: boolean) { nightTarget = on ? 1 : 0; invalidate(); },
        setChapter(t: number) { if (t !== chapter) { chapter = t; invalidate(); } },
        ready: view.prepare(),
        onTooSlow: view.onTooSlow,
        setRunning: view.setRunning,
        dispose() {
            surface.removeEventListener('pointermove', onMove);
            surface.removeEventListener('pointerdown', onDown);
            surface.removeEventListener('pointerup', onUp);
            surface.removeEventListener('pointercancel', onUp);
            view.dispose();
        },
    };
}
