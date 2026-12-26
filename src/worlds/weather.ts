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
    RingGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp01, lerp, ramp } from "./ease";

// The sky over the town. Rain falls round the garage, the sun comes out with a
// rainbow on the way to the gym, and it is clear and breezy by the court.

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
/** x, height, z, size and speed. They hang over the back road, clear of the stops. */
const CLOUDS: [number, number, number, number, number][] = [
    [-40, 7.4, -5.6, 1.15, 0.5],
    [-25, 6.9, -5.2, 1.35, 0.5],
    [-13, 7.8, -6, 0.95, 0.5],
    [4, 7.2, -5.4, 1.2, 0.5],
    [17, 7.7, -5.8, 1.05, 0.5],
    [31, 7, -5.3, 1.3, 0.5],
    [44, 7.6, -5.9, 1, 0.5],
];

export class Weather {
    readonly group = new Group();
    /** How overcast it is, for the light. */
    gloom = 0;
    private readonly clouds: Cloud[] = [];
    private readonly fluff = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0xffffff });
    private readonly rain: LineSegments<BufferGeometry, LineBasicMaterial>;
    private readonly drops: { x: number; z: number; at: number; speed: number }[] = [];
    private readonly rainbow = new Group();
    private readonly bands: MeshBasicMaterial[] = [];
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
            const x = -19 + (random(i * 3) - 0.5) * 30;
            const z = (random(i * 3 + 1) - 0.5) * 27;
            if (Math.abs(x + 19) < 5.2 && Math.abs(z - 2.4) < 3) continue;
            this.drops.push({ x, z, at: random(i * 3 + 2), speed: 1.1 + random(i) * 0.5 });
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(DROPS * 6), 3));
        this.rain = new LineSegments(geometry, new LineBasicMaterial({ color: 0xdbe9f7, transparent: true, depthWrite: false }));
        this.rain.frustumCulled = false;
        this.group.add(this.rain);

        [0xe8504a, 0xf2953c, 0xf6d64f, 0x62c06a, 0x4f9fe0, 0x8a6fd1].forEach((color, i) => {
            const material = new MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: DoubleSide });
            const outer = 7.6 - i * 0.3;
            this.rainbow.add(new Mesh(new RingGeometry(outer - 0.3, outer, 64, 1, 0, Math.PI), material));
            this.bands.push(material);
        });
        this.rainbow.position.set(3.4, 0, -7.1);
        this.group.add(this.rainbow);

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
            mesh.position.set(at, y + Math.sin(time * 0.4 + x) * 0.2, z);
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

        const arc = ramp(p, 1.45, 1.8) * (1 - ramp(p, 2.2, 2.5)) * shown;
        this.rainbow.visible = arc > 0.01;
        this.rainbow.scale.setScalar(lerp(0.9, 1, arc));
        for (const band of this.bands) band.opacity = arc * lerp(0.5, 0.14, night);

        this.birds.forEach(({ root, wings }, i) => {
            const a = time * 0.32 + i * 0.16;
            root.position.set(19 + Math.cos(a) * 13, 8.2 + Math.sin(time * 0.7 + i) * 0.4 + i * 0.25, -6 + Math.sin(a) * 4.5);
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
        this.bands.forEach((band) => band.dispose());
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

