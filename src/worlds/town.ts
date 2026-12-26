import {
    AdditiveBlending,
    AnimationMixer,
    CanvasTexture,
    Color,
    Group,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    Quaternion,
    Vector3,
    type AnimationClip,
    type BufferGeometry,
    type Material,
    type MeshStandardMaterial,
    type Object3D,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { clamp01, lerp, pop, ramp } from "./ease";

// The town between the three stops: houses and trees, cars that go round the
// ring road, and people out for a walk. Built by tools/table-worlds/town.mjs.

/** The middle of the ring road, matching RING in town.mjs. */
const RING = { half: 30, z: 2.4, radius: 6 };
const PAVEMENT = 0.1;

/** A place on a line `offset` metres outside the middle of the road. */
export function onRing(distance: number, offset: number, at: Vector3) {
    const r = RING.radius + offset;
    const straight = RING.half * 2;
    const bend = Math.PI * r;
    const length = 2 * (straight + bend);
    let d = ((distance % length) + length) % length;
    if (d < straight) {
        at.set(-RING.half + d, 0, RING.z + r);
        return 0;
    }
    d -= straight;
    if (d < bend) {
        const a = d / r;
        at.set(RING.half + Math.sin(a) * r, 0, RING.z + Math.cos(a) * r);
        return a;
    }
    d -= bend;
    if (d < straight) {
        at.set(RING.half - d, 0, RING.z - r);
        return Math.PI;
    }
    const a = (d - straight) / r;
    at.set(-RING.half - Math.sin(a) * r, 0, RING.z - Math.cos(a) * r);
    return Math.PI + a;
}

interface Copy {
    mesh: InstancedMesh;
    index: number;
    position: Vector3;
    turn: Quaternion;
    scale: Vector3;
    /** 0 to 1. When it pops up, from the middle of town outward. */
    order: number;
}

interface Car {
    body: Object3D;
    wheels: Object3D[];
    beam: Mesh;
    start: number;
    lane: number;
}

interface Walker {
    body: Object3D;
    start: number;
    lane: number;
    speed: number;
}

const CAR_SCALE = 0.84;
const LANE = 1.05;
/** Metres a second. Everyone in a lane goes the same speed, so nobody crashes. */
const DRIVE = { outer: 4.2, inner: 3.5 };
const TRAFFIC: [string, number, "outer" | "inner"][] = [
    ["suv", 6, "outer"],
    ["bus", 52, "outer"],
    ["wedge", 92, "outer"],
    ["minivan", 128, "outer"],
    ["pickup", 20, "inner"],
    ["hatchback", 66, "inner"],
    ["muscle", 104, "inner"],
];
const PARKED: [string, number, number, number][] = [
    ["muscle", -28.5, 2.3, 0],
    ["wedge", -25.8, 2.3, 0],
];
const WALKING: [string, number, number, number][] = [
    ["resident", 12, 2.75, 1.15],
    ["child", 9.8, 2.75, 1.15],
    ["student", 78, 2.75, -1.05],
    ["parent", 44, -2.75, 1.0],
    ["resident", 120, -2.75, -1.1],
];
const STANDING: [string, string, number, number, number][] = [
    ["mechanic", "talking", -23.4, 3.7, -70],
    ["parent", "talking", 9.2, 3.4, 60],
    ["student", "talking", 10.2, 3.9, -120],
    ["child", "dance", 13.7, 2.4, 70],
    ["resident", "arms-folded", 13.6, 3.5, 85],
];

const matrix = new Matrix4();
const scale = new Vector3();
const UP = new Vector3(0, 1, 0);

export class Town {
    readonly group = new Group();
    private readonly land: Object3D;
    private readonly copies: Copy[] = [];
    private readonly batches: InstancedMesh[] = [];
    private readonly cars: Car[] = [];
    private readonly walkers: Walker[] = [];
    private readonly life = new Group();
    private readonly mixers: AnimationMixer[] = [];
    private readonly glows = new Set<MeshStandardMaterial>();
    private readonly beam: MeshBasicMaterial;
    private readonly pool: MeshBasicMaterial;
    private readonly pools = new Group();
    private grown = -1;

    constructor(town: GLTF, traffic: GLTF, people: GLTF) {
        this.land = this.plant(town.scene);
        this.beam = new MeshBasicMaterial({ map: fan(), color: 0xffe2a8, transparent: true, blending: AdditiveBlending, depthWrite: false });
        this.pool = new MeshBasicMaterial({ map: spot(), color: 0xffc67a, transparent: true, blending: AdditiveBlending, depthWrite: false });
        this.drive(traffic.scene);
        this.walk(people.scene, people.animations);
        this.group.add(this.life, this.pools);
        const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        for (const [x, z] of [[-28, -4.6], [-9.5, -4.6], [9.5, -4.6], [28, -4.6], [-7.9, 9.4], [11.1, 9.4]]) {
            const light = new Mesh(flat, this.pool);
            light.position.set(x, 0.16, z);
            light.scale.setScalar(8.5);
            this.pools.add(light);
        }
    }

    /** Turns repeated models into instances, so the town is few draw calls. */
    private plant(scene: Object3D): Object3D {
        scene.updateMatrixWorld(true);
        const groups = new Map<BufferGeometry, Mesh[]>();
        let land: Object3D | null = null;
        scene.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            const material = node.material as MeshStandardMaterial;
            if (material.name === "glow") this.glows.add(material);
            if (node.name.startsWith("ground")) {
                land = node;
                return;
            }
            groups.set(node.geometry, [...(groups.get(node.geometry) ?? []), node]);
        });
        for (const [geometry, nodes] of groups) {
            const mesh = new InstancedMesh(geometry, nodes[0].material as Material, nodes.length);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            nodes.forEach((node, index) => {
                const position = new Vector3();
                const turn = new Quaternion();
                const size = new Vector3();
                node.matrixWorld.decompose(position, turn, size);
                this.copies.push({ mesh, index, position, turn, scale: size, order: clamp01(Math.abs(position.x) / 46) });
            });
            this.batches.push(mesh);
            this.group.add(mesh);
        }
        const ground = land! as Mesh;
        ground.receiveShadow = true;
        ground.castShadow = true;
        // Its own transform holds the file's compression, so growth goes on a parent.
        const holder = new Group();
        holder.add(ground);
        this.group.add(holder);
        return holder;
    }

    private drive(scene: Object3D) {
        const shade = (root: Object3D) => root.traverse((node) => (node.castShadow = node.receiveShadow = true));
        const flat = new PlaneGeometry(2.4, 5).rotateX(-Math.PI / 2).translate(0, 0.09, 4.6);
        const make = (name: string) => {
            const body = scene.getObjectByName(name)!.clone();
            body.scale.setScalar(CAR_SCALE);
            shade(body);
            this.life.add(body);
            return body;
        };
        for (const [name, start, side] of TRAFFIC) {
            const body = make(name);
            const wheels: Object3D[] = [];
            body.traverse((node) => node.name.startsWith("wheel") && wheels.push(node));
            const beam = new Mesh(flat, this.beam);
            body.add(beam);
            this.cars.push({ body, wheels, beam, start, lane: side === "outer" ? 1 : -1 });
        }
        for (const [name, x, z, turn] of PARKED) {
            const body = make(name);
            body.position.set(x, 0.03, z);
            body.rotation.y = (turn * Math.PI) / 180;
        }
    }

    private walk(scene: Object3D, clips: AnimationClip[]) {
        const make = (name: string, clip: string, speed = 1) => {
            const body = clone(scene.getObjectByName(name)!);
            body.traverse((node) => {
                node.castShadow = true;
                node.frustumCulled = false;
            });
            const mixer = new AnimationMixer(body);
            const action = mixer.clipAction(clips.find((c) => c.name === `${name}-${clip}`)!);
            action.timeScale = speed;
            action.play();
            // Nobody walks in step.
            mixer.update(this.mixers.length * 0.37);
            this.mixers.push(mixer);
            this.life.add(body);
            return body;
        };
        for (const [name, start, lane, speed] of WALKING) {
            this.walkers.push({ body: make(name, "walk", Math.abs(speed) / 1.01), start, lane, speed });
        }
        for (const [name, clip, x, z, turn] of STANDING) {
            const body = make(name, clip);
            body.position.set(x, 0, z);
            body.rotation.y = (turn * Math.PI) / 180;
        }
    }

    /** `growth` runs from 0, a bare table, to 1, the whole town. */
    update(time: number, dt: number, growth: number, night: number) {
        if (Math.abs(growth - this.grown) > 0.0005) {
            this.grown = growth;
            const spread = Math.max(ramp(growth, 0, 0.42), 0.001);
            this.land.scale.set(spread, Math.max(ramp(growth, 0.05, 0.4), 0.001), spread);
            for (const copy of this.copies) {
                const from = 0.3 + copy.order * 0.42;
                const size = Math.max(pop(growth, from, from + 0.26), 0.0001);
                scale.copy(copy.scale).multiplyScalar(size);
                copy.mesh.setMatrixAt(copy.index, matrix.compose(copy.position, copy.turn, scale));
                copy.mesh.instanceMatrix.needsUpdate = true;
            }
        }
        this.life.visible = growth > 0.7;
        const arrive = Math.max(ramp(growth, 0.72, 0.98), 0.001);

        for (const { body, wheels, beam, start, lane } of this.cars) {
            const travelled = time * (lane > 0 ? DRIVE.outer : DRIVE.inner);
            const heading = onRing(start + travelled * lane, LANE * lane, body.position);
            body.position.y = 0.04;
            body.rotation.y = heading + (lane > 0 ? Math.PI / 2 : -Math.PI / 2);
            body.scale.setScalar(CAR_SCALE * arrive);
            for (const wheel of wheels) wheel.rotation.x = (travelled / 0.3) % (Math.PI * 2);
            beam.visible = night > 0.05;
        }
        for (const { body, start, lane, speed } of this.walkers) {
            const heading = onRing(start + time * speed, lane, body.position);
            body.position.y = PAVEMENT;
            body.quaternion.setFromAxisAngle(UP, heading + (speed > 0 ? Math.PI / 2 : -Math.PI / 2));
            body.scale.setScalar(arrive);
        }
        if (this.life.visible) this.mixers.forEach((mixer) => mixer.update(dt));

        for (const material of this.glows) {
            material.emissive.copy(WINDOW);
            material.emissiveIntensity = night * 1.5;
        }
        this.beam.opacity = night * 0.55;
        this.pool.opacity = night * 0.5 * ramp(growth, 0.8, 1);
        this.pools.visible = this.pool.opacity > 0.01;
    }

    /** Windows elsewhere can share the town's evening light. */
    light(root: Object3D) {
        root.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            const material = node.material as MeshStandardMaterial;
            if (material.name === "glow") this.glows.add(material);
        });
    }

    dispose() {
        this.group.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.geometry.dispose();
            (node.material as Material).dispose();
        });
        this.batches.forEach((mesh) => mesh.dispose());
        this.beam.map?.dispose();
        this.pool.map?.dispose();
    }
}

const WINDOW = new Color(0xffb65c);

function draw(size: number, alpha: (x: number, y: number) => number) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
        const value = 255 * clamp01(alpha(((i % size) / (size - 1)) * 2 - 1, (Math.floor(i / size) / (size - 1)) * 2 - 1));
        image.data.set([value, value, value, 255], i * 4);
    }
    context.putImageData(image, 0, 0);
    return new CanvasTexture(canvas);
}
/** Light on the ground under a street lamp. */
const spot = () => draw(64, (x, y) => ramp(Math.hypot(x, y), 1, 0) ** 1.6);
/** Two headlights on the road ahead. */
const fan = () =>
    draw(64, (x, y) => {
        const away = (y + 1) / 2;
        const beam = (at: number) => ramp(Math.abs(x - at * (0.4 + away * 0.25)), lerp(0.22, 0.5, away), 0);
        return (beam(-1) + beam(1)) * (1 - away) ** 1.3;
    });
