import {
    AdditiveBlending,
    AnimationMixer,
    CanvasTexture,
    Color,
    Frustum,
    Group,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    Quaternion,
    Sphere,
    Vector3,
    type AnimationClip,
    type BufferGeometry,
    type Camera,
    type Material,
    type MeshStandardMaterial,
    type Object3D,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { clamp01, lerp, pop, ramp } from "./ease";
import { onPlot, ROAD, Way } from "./map";
import { weld, weldParts } from "./weld";

// The map between the three stops: homes, shops and woods, cars on the road,
// boats in the bay and people out for a walk. Built by tools/table-worlds/town.mjs.

const road = new Way(ROAD, true);
const PAVEMENT = 0.12;
/** Where Main Street and its pavements are. */
const onMain = (x: number, z: number) => z > 9 && z < 23 && Math.abs(x) < 17;

interface Copy {
    position: Vector3;
    turn: Quaternion;
    scale: Vector3;
    /** 0 to 1. When it pops up, from the middle of town outward. */
    order: number;
    /** Boats rise and fall with the water. */
    afloat: boolean;
    /** Where it is now, and how far it reaches from there. */
    now: Matrix4;
    reach: number;
}

/** A repeated model. Only the copies in view are handed to the graphics card. */
interface Batch {
    mesh: InstancedMesh;
    copies: Copy[];
    /** Which copies were handed over last, to skip the work when nothing changed. */
    shown: string;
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
/** Model, how far round the road it starts (0 to 1), its lane, and a colour of its own. */
const TRAFFIC: [string, number, "outer" | "inner", number?][] = [
    ["sedan", 0.02, "outer"],
    ["kei", 0.2, "outer"],
    ["bus", 0.45, "outer"],
    ["coupe", 0.74, "outer", 0xf2c230],
    ["super", 0.14, "inner"],
    ["hatchback", 0.47, "inner"],
    ["muscle", 0.76, "inner"],
];
/** Model, place, turn in degrees, and a colour of its own. */
const PARKED: [string, number, number, number, number?][] = [
    ["coupe", ...onPlot("garage", -6.7, 2.6), 48],
    ["sedan", ...onPlot("garage", -9.6, 4.4), 62, 0x3d434b],
    ["pickup", -40.4, 24.4, 200],
    ["super", 1.4, -17.1, 90, 0x7ac943],
    ["suv", 14.9, -15.6, 118],
    ["coupe", 35.2, 17, 180, 0xf4f2ec],
    ["kei", 26.6, 18.2, 100],
];
/** Model, start round the road, side of the road, and speed. */
const WALKING: [string, number, number, number][] = [
    ["resident", 0.05, -3.4, 1.15],
    ["child", 0.036, -3.4, 1.15],
    ["student", 0.17, 3.4, -1.05],
    ["parent", 0.55, 3.2, 1.0],
    ["resident", 0.9, 3.3, -1.1],
];
const STANDING: [string, string, number, number, number][] = [
    ["mechanic", "talking", ...onPlot("garage", -4.9, 4), -50],
    ["parent", "talking", 7.0, 12.6, 60],
    ["student", "talking", 7.9, 13.1, -120],
    ["child", "dance", 12.4, 23.0, 0],
    ["resident", "arms-folded", ...onPlot("court", 6.3, 2), -110],
    ["child", "dance", ...onPlot("court", -2.4, -9.2), 10],
];

/** How far a tall house throws its shadow, in metres. */
const SHADOW = 7;
/** How far a person and their shadow reach. */
const PERSON = 3;
const view = new Frustum();
const sphere = new Sphere();
const matrix = new Matrix4();
const scale = new Vector3();
const place = new Vector3();
const tilt = new Quaternion();
const UP = new Vector3(0, 1, 0);
const FORE = new Vector3(0, 0, 1);

export class Town {
    readonly group = new Group();
    private readonly land = new Group();
    private readonly sea = new Group();
    private readonly copies: Copy[] = [];
    private readonly batches: Batch[] = [];
    private readonly cars: Car[] = [];
    private readonly walkers: Walker[] = [];
    private readonly life = new Group();
    private readonly people: { body: Object3D; mixer: AnimationMixer }[] = [];
    private readonly glows = new Set<MeshStandardMaterial>();
    private readonly water = new Set<MeshStandardMaterial>();
    private readonly beam: MeshBasicMaterial;
    private readonly pool: MeshBasicMaterial;
    private readonly pools = new Group();
    private grown = -1;

    constructor(town: GLTF, traffic: GLTF, people: GLTF, private readonly lite: boolean) {
        const lamps = this.plant(town.scene);
        this.beam = new MeshBasicMaterial({ map: fan(), color: 0xffe2a8, transparent: true, blending: AdditiveBlending, depthWrite: false });
        this.pool = new MeshBasicMaterial({ map: spot(), color: 0xffc67a, transparent: true, blending: AdditiveBlending, depthWrite: false });
        this.drive(traffic.scene);
        this.walk(people.scene, people.animations);
        this.group.add(this.life, this.pools);
        const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        for (const { x, z } of lamps) {
            const light = new Mesh(flat, this.pool);
            light.position.set(x, 0.16, z);
            light.scale.setScalar(7.5);
            this.pools.add(light);
        }
    }

    /** Turns repeated models into instances, so the town is few draw calls. */
    private plant(scene: Object3D): Vector3[] {
        scene.updateMatrixWorld(true);
        const groups = new Map<BufferGeometry, Mesh[]>();
        const lamps: Vector3[] = [];
        const boats = new Set<Mesh>();
        const bases: [Group, Mesh][] = [];
        scene.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            const material = node.material as MeshStandardMaterial;
            if (material.name === "glow") this.glows.add(material);
            if (material.name === "pool") this.water.add(material);
            // Their own transforms hold the file's compression, so growth goes on a parent.
            const base = { ground: this.land, sea: this.sea }[node.name];
            if (base) {
                bases.push([base, node]);
                return;
            }
            if (node.name.startsWith("boat")) boats.add(node);
            if (node.name.startsWith("lamp") && material.name === "glow") lamps.push(node.getWorldPosition(new Vector3()));
            groups.set(node.geometry, [...(groups.get(node.geometry) ?? []), node]);
        });
        for (const [geometry, nodes] of groups) {
            const mesh = new InstancedMesh(geometry, nodes[0].material as Material, nodes.length);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            geometry.computeBoundingSphere();
            const { center, radius } = geometry.boundingSphere!;
            const copies = nodes.map((node): Copy => {
                const position = new Vector3();
                const turn = new Quaternion();
                const size = new Vector3();
                node.matrixWorld.decompose(position, turn, size);
                return {
                    position,
                    turn,
                    scale: size,
                    order: clamp01(Math.hypot(position.x, position.z * 1.3) / 58),
                    afloat: boats.has(node),
                    now: node.matrixWorld.clone(),
                    reach: (center.length() + radius) * Math.max(size.x, size.y, size.z),
                };
            });
            this.copies.push(...copies);
            this.batches.push({ mesh, copies, shown: "" });
            this.group.add(mesh);
        }
        for (const [base, mesh] of bases) {
            mesh.receiveShadow = true;
            mesh.castShadow = base === this.land;
            base.add(mesh);
            this.group.add(base);
        }
        return lamps;
    }

    private drive(scene: Object3D) {
        // The road is far away on a phone, so there the wheels need not turn.
        for (const name of new Set([...TRAFFIC, ...PARKED].map(([name]) => name))) {
            (this.lite ? weld : weldParts)(scene.getObjectByName(name)!);
        }
        const shade = (root: Object3D) =>
            root.traverse((node) => {
                node.receiveShadow = true;
                node.castShadow = !node.parent?.name.startsWith("wheel");
            });
        const flat = new PlaneGeometry(2.4, 5).rotateX(-Math.PI / 2).translate(0, 0.09, 4.6);
        const make = (name: string, color?: number) => {
            const body = scene.getObjectByName(name)!.clone();
            body.scale.setScalar(CAR_SCALE);
            shade(body);
            if (color !== undefined) this.respray(body, color);
            this.life.add(body);
            return body;
        };
        for (const [name, start, side, color] of TRAFFIC) {
            const body = make(name, color);
            const wheels: Object3D[] = [];
            body.traverse((node) => node.name.startsWith("wheel") && wheels.push(node));
            const beam = new Mesh(flat, this.beam);
            body.add(beam);
            this.cars.push({ body, wheels, beam, start: start * road.length, lane: side === "outer" ? 1 : -1 });
        }
        for (const [name, x, z, turn, color] of PARKED) {
            const body = make(name, color);
            body.position.set(x, 0.03, z);
            body.rotation.y = (turn * Math.PI) / 180;
        }
    }

    private respray(body: Object3D, color: number) {
        let coat: MeshStandardMaterial | null = null;
        body.traverse((node) => {
            if (!(node instanceof Mesh) || !(node.material as Material).name.endsWith("_paint")) return;
            coat ??= (node.material as MeshStandardMaterial).clone();
            coat.color.set(color);
            node.material = coat;
        });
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
            mixer.update(this.people.length * 0.37);
            this.people.push({ body, mixer });
            this.life.add(body);
            return body;
        };
        for (const [name, start, lane, speed] of WALKING) {
            this.walkers.push({ body: make(name, "walk", Math.abs(speed) / 1.01), start: start * road.length, lane, speed });
        }
        for (const [name, clip, x, z, turn] of STANDING) {
            const body = make(name, clip);
            body.position.set(x, onMain(x, z) ? PAVEMENT : 0.02, z);
            body.rotation.y = (turn * Math.PI) / 180;
        }
    }

    /** `growth` runs from 0, a bare table, to 1, the whole town. */
    update(time: number, dt: number, growth: number, night: number) {
        if (Math.abs(growth - this.grown) > 0.0005) {
            this.grown = growth;
            const spread = Math.max(ramp(growth, 0, 0.42), 0.001);
            this.land.scale.set(spread, Math.max(ramp(growth, 0.05, 0.4), 0.001), spread);
            this.sea.scale.copy(this.land.scale);
            for (const copy of this.copies) {
                const from = 0.3 + copy.order * 0.42;
                const size = Math.max(pop(growth, from, from + 0.26), 0.0001);
                scale.copy(copy.scale).multiplyScalar(size);
                copy.now.compose(copy.position, copy.turn, scale);
            }
            this.batches.forEach((batch) => (batch.shown = ""));
        }
        // The tide moves the water's edge up and down the sand.
        const swell = Math.sin(time * 0.7) * 0.05;
        this.sea.position.y = swell * growth;
        for (const copy of this.copies) {
            if (!copy.afloat || growth < 0.9) continue;
            place.copy(copy.position);
            place.y += swell + Math.sin(time * 1.1 + copy.position.x) * 0.07;
            tilt.setFromAxisAngle(FORE, Math.sin(time * 0.9 + copy.position.z) * 0.04).premultiply(copy.turn);
            copy.now.compose(place, tilt, copy.scale);
        }
        this.life.visible = growth > 0.7;
        const arrive = Math.max(ramp(growth, 0.72, 0.98), 0.001);

        for (const { body, wheels, beam, start, lane } of this.cars) {
            const travelled = time * (lane > 0 ? DRIVE.outer : DRIVE.inner);
            const { x, z, heading } = road.at(start + travelled * lane, LANE * lane);
            body.position.set(x, 0.06, z);
            body.rotation.y = lane > 0 ? heading : heading + Math.PI;
            body.scale.setScalar(CAR_SCALE * arrive);
            for (const wheel of wheels) wheel.rotation.x = (travelled / 0.3) % (Math.PI * 2);
            beam.visible = night > 0.05;
        }
        for (const { body, start, lane, speed } of this.walkers) {
            const { x, z, heading } = road.at(start + time * speed, lane);
            body.position.set(x, onMain(x, z) && z > 13 ? PAVEMENT : 0.02, z);
            body.quaternion.setFromAxisAngle(UP, speed > 0 ? heading : heading + Math.PI);
            body.scale.setScalar(arrive);
        }
        this.group.visible = growth > 0.01;

        for (const material of this.glows) {
            material.emissive.copy(WINDOW);
            material.emissiveIntensity = night * 1.5;
        }
        // Pools are lit from below after dark.
        for (const material of this.water) {
            material.emissive.copy(POOL);
            material.emissiveIntensity = night * 0.9;
        }
        this.beam.opacity = night * 0.55;
        this.pool.opacity = night * 0.5 * ramp(growth, 0.8, 1);
        this.pools.visible = this.pool.opacity > 0.01;
    }

    /** Leaves out and holds still what is off screen, apart from what could throw a shadow into view. */
    cull(camera: Camera, dt: number) {
        this.group.updateWorldMatrix(true, false);
        view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld));
        for (const { body, mixer } of this.people) {
            sphere.center.copy(body.position);
            sphere.radius = PERSON;
            body.visible = view.intersectsSphere(sphere);
            if (body.visible && this.life.visible) mixer.update(dt);
        }
        for (const batch of this.batches) {
            const { mesh, copies } = batch;
            let shown = "";
            let count = 0;
            for (const [i, copy] of copies.entries()) {
                sphere.center.setFromMatrixPosition(copy.now);
                sphere.radius = copy.reach + SHADOW;
                if (!view.intersectsSphere(sphere)) continue;
                shown += `${i},`;
                mesh.setMatrixAt(count++, copy.now);
            }
            mesh.visible = count > 0;
            if (shown === batch.shown && !copies[0].afloat) continue;
            batch.shown = shown;
            mesh.count = count;
            mesh.instanceMatrix.needsUpdate = true;
        }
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
        this.batches.forEach(({ mesh }) => mesh.dispose());
        this.beam.map?.dispose();
        this.pool.map?.dispose();
    }
}

const WINDOW = new Color(0xffb65c);
const POOL = new Color(0x2fc4e0);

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
