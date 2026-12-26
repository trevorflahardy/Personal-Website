import {
    BufferGeometry,
    Color,
    DoubleSide,
    Float32BufferAttribute,
    Group,
    IcosahedronGeometry,
    LineBasicMaterial,
    LineSegments,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp01, lerp, ramp } from "./ease";
import { onPlot, PLACES, Way } from "./map";

// The sky over the town. Rain falls round the garage, the sun is
// out by the gym, and birds circle over the court.

interface Cloud {
    mesh: Mesh;
    x: number;
    y: number;
    z: number;
    size: number;
    speed: number;
}

const SPAN = 52;
const DROPS = 700;
const BIRDS = 5;
const FAIR = new Color(0xffffff);
const STORM = new Color(0x77818f);
const DUSK = new Color(0x59648a);
/** Clouds drift along this line, behind each stop as its visitor sees it. */
const DRIFT = new Way([[-66, -30], [-42, -21], [-20, -14], [2, -9], [24, -9], [44, -13], [66, -22]]);
/** Along the line, height, distance off it, size and speed. */
const CLOUDS: [number, number, number, number, number][] = [
    [-40, 9.4, 0.0, 1.15, 0.5],
    [-25, 8.9, 0.4, 1.35, 0.5],
    [-13, 9.8, -0.4, 0.95, 0.5],
    [4, 9.2, 0.2, 1.2, 0.5],
    [17, 9.7, -0.2, 1.05, 0.5],
    [31, 9.0, 0.3, 1.3, 0.5],
    [44, 9.6, -0.3, 1, 0.5],
];

export class Weather {
    readonly group = new Group();
    /** How overcast it is, for the light. */
    gloom = 0;
    private readonly clouds: Cloud[] = [];
    private readonly fluff = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0xffffff });
    private readonly rain: LineSegments<BufferGeometry, LineBasicMaterial>;
    private readonly drops: { x: number; z: number; at: number; speed: number }[] = [];
    private readonly birds: { root: Group; wings: [Mesh, Mesh] }[] = [];
    private readonly feather = new MeshBasicMaterial({ color: 0xf4f1ea, side: DoubleSide });

    constructor() {
        const puff = cloud();
        for (const [x, y, z, size, speed] of CLOUDS) {
            const mesh = new Mesh(puff, this.fluff);
            mesh.castShadow = true;
            this.group.add(mesh);
            this.clouds.push({ mesh, x, y, z, size, speed });
        }

        // Rain stays off the garage floor, whose roof is up while it falls.
        for (let i = 0; this.drops.length < DROPS; i++) {
            const across = (random(i * 3) - 0.5) * 32;
            const forward = (random(i * 3 + 1) - 0.5) * 27;
            if (Math.abs(across) < 5.2 && Math.abs(forward) < 3) continue;
            const [x, z] = onPlot("garage", across, forward);
            if (Math.abs(x) > 50 || Math.abs(z) > 30) continue;
            this.drops.push({ x, z, at: random(i * 3 + 2), speed: 1.1 + random(i) * 0.5 });
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(DROPS * 6), 3));
        this.rain = new LineSegments(geometry, new LineBasicMaterial({ color: 0xdbe9f7, transparent: true, depthWrite: false }));
        this.rain.frustumCulled = false;
        this.group.add(this.rain);

        const wing = new BufferGeometry();
        wing.setAttribute("position", new Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.22, 0.85, 0, -0.12], 3));
        for (let i = 0; i < BIRDS; i++) {
            const root = new Group();
            const wings: [Mesh, Mesh] = [new Mesh(wing, this.feather), new Mesh(wing, this.feather)];
            wings[1].scale.x = -1;
            root.add(...wings);
            this.birds.push({ root, wings });
            this.group.add(root);
        }
    }

    /** `p` is the scroll position in stops, and `shown` fades the sky in. */
    update(time: number, p: number, shown: number, night: number) {
        const wet = ramp(p, 0.45, 0.75) * (1 - ramp(p, 1.3, 1.6));
        this.gloom = wet * shown;
        this.group.visible = shown > 0.01;
        if (!this.group.visible) return;

        this.fluff.color.copy(FAIR).lerp(STORM, wet * 0.8).lerp(DUSK, night * 0.75);
        this.fluff.emissive.copy(this.fluff.color);
        this.fluff.emissiveIntensity = lerp(0.32, 0.1, night);
        for (const { mesh, x, y, z, size, speed } of this.clouds) {
            const at = ((((x + time * speed + SPAN) % (SPAN * 2)) + SPAN * 2) % (SPAN * 2)) - SPAN;
            // Clouds gather and thin at the ends of the table, not in mid-air.
            const edge = ramp(Math.abs(at), SPAN, SPAN - 12);
            const over = DRIFT.at(((at + SPAN) / (SPAN * 2)) * DRIFT.length, z);
            mesh.position.set(over.x, y + Math.sin(time * 0.4 + x) * 0.2, over.z);
            mesh.scale.setScalar(Math.max(size * edge * shown * (1 + wet * 0.25), 0.001));
        }

        this.rain.visible = this.gloom > 0.02;
        if (this.rain.visible) {
            const points = this.rain.geometry.attributes.position;
            this.drops.forEach(({ x, z, at, speed }, i) => {
                const y = 11 * (1 - ((at + time * speed) % 1));
                points.setXYZ(i * 2, x, y, z);
                points.setXYZ(i * 2 + 1, x + 0.05, y + 0.55, z);
            });
            points.needsUpdate = true;
            this.rain.material.opacity = this.gloom * 0.5;
        }

        this.birds.forEach(({ root, wings }, i) => {
            const a = time * 0.32 + i * 0.16;
            root.position.set(PLACES.court.x + 6 + Math.cos(a) * 11, 8.4 + Math.sin(time * 0.7 + i) * 0.4 + i * 0.25, -8 + Math.sin(a) * 6);
            root.rotation.y = -a - Math.PI;
            const flap = Math.sin(time * 9 + i * 1.3) * 0.55 * clamp01(Math.sin(time * 0.9 + i) + 0.7);
            wings[0].rotation.z = flap;
            wings[1].rotation.z = -flap;
            root.visible = p > 1.6;
        });
    }

    dispose() {
        this.group.traverse((node) => {
            if (node instanceof Mesh || node instanceof LineSegments) node.geometry.dispose();
        });
        this.fluff.dispose();
        this.feather.dispose();
        this.rain.material.dispose();
    }
}

/** The same scatter on every visit. */
function random(i: number) {
    const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return x - Math.floor(x);
}

function cloud() {
    const puffs: [number, number, number, number][] = [
        [0, 0.1, 0, 1.15],
        [-1.3, -0.12, 0.1, 0.82],
        [1.35, -0.1, -0.05, 0.88],
        [-0.6, 0.55, -0.1, 0.8],
        [0.65, 0.5, 0.1, 0.74],
        [-2.2, -0.3, 0, 0.5],
        [2.25, -0.28, 0.1, 0.55],
    ];
    const parts = puffs.map(([x, y, z, r]) => new IcosahedronGeometry(r, 2).scale(1, 0.82, 0.9).translate(x, y, z));
    const merged = mergeGeometries(parts)!;
    // A flat bottom, the way toy clouds have.
    const at = merged.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, Math.max(at.getY(i), -0.5));
    merged.computeVertexNormals();
    return merged;
}

