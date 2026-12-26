import {
    CylinderGeometry,
    Group,
    Mesh,
    MeshStandardMaterial,
    TorusGeometry,
    Vector3,
    type Object3D,
} from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import type { Font } from "three/addons/loaders/FontLoader.js";

// Solid words that hang in the room above a world, each with a thin line down
// to the thing it names.

export interface CalloutSpec {
    text: string;
    /** Name of the model part it points at and lights up. */
    part: string;
    /** Where the line touches, relative to the part. */
    at?: [number, number, number];
    /** Where the words float, in the world's own metres. */
    float: [number, number, number];
    /** Scroll position, from the stop, at which it appears. */
    from: number;
}

const end = new Vector3();
const start = new Vector3();
const UP = new Vector3(0, 1, 0);

/** `material` is the face, then the sides, which outline it on any background. */
export function words(font: Font, text: string, size: number, material: MeshStandardMaterial[]) {
    const geometry = new TextGeometry(text, {
        font,
        size,
        depth: size * 0.14,
        curveSegments: 5,
        bevelEnabled: true,
        bevelThickness: size * 0.05,
        bevelSize: size * 0.055,
        bevelSegments: 1,
    });
    geometry.center();
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    return mesh;
}

export class Callout {
    readonly group = new Group();
    private readonly label: Mesh;
    private readonly line: Mesh;
    private readonly ring: Mesh;
    private readonly offset: Vector3;
    private readonly glow: { material: MeshStandardMaterial; base: number }[] = [];
    /** 0 to 1. Rises when the part it names is lit. */
    lit = 0;

    constructor(
        readonly spec: CalloutSpec,
        readonly part: Object3D,
        font: Font,
        ink: MeshStandardMaterial[],
        accent: MeshStandardMaterial,
    ) {
        this.label = words(font, spec.text, 0.42, ink);
        this.line = new Mesh(new CylinderGeometry(0.018, 0.018, 1, 6), accent);
        this.ring = new Mesh(new TorusGeometry(0.13, 0.028, 8, 28), accent);
        this.offset = new Vector3(...(spec.at ?? [0, 0, 0]));
        this.group.add(this.label, this.line, this.ring);

        // The part gets its own copies of its materials, so only it lights up.
        const copies = new Map<unknown, MeshStandardMaterial>();
        part.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            const original = node.material as MeshStandardMaterial;
            let copy = copies.get(original);
            if (!copy) {
                copy = original.clone();
                copies.set(original, copy);
                this.glow.push({ material: copy, base: copy.emissiveIntensity });
                if (copy.emissive.getHex() === 0) copy.emissive.copy(accent.color);
                if (original.emissive.getHex() === 0) copy.emissiveIntensity = this.glow.at(-1)!.base = 0;
            }
            node.material = copy;
        });
    }

    /** `shown` is 0 to 1. `yaw` and `pitch` turn the words to face the visitor. */
    update(world: Object3D, shown: number, yaw: number, pitch: number, time: number) {
        this.group.visible = shown > 0.01;
        for (const { material, base } of this.glow) {
            material.emissiveIntensity = base + this.lit * shown * (0.15 + 0.07 * Math.sin(time * 3.4));
        }
        if (!this.group.visible) return;
        const [x, y, z] = this.spec.float;
        start.set(x, y + Math.sin(time * 1.1 + x) * 0.025, z);
        this.label.position.copy(start);
        this.label.rotation.set(-pitch * 0.75, yaw, 0, "YXZ");
        this.label.scale.setScalar(shown * (1 + this.lit * 0.08));

        this.part.updateWorldMatrix(true, false);
        end.copy(this.offset);
        this.part.localToWorld(end);
        world.worldToLocal(end);
        this.ring.position.copy(end);
        this.ring.rotation.set(-pitch * 0.75, yaw, 0, "YXZ");
        this.ring.scale.setScalar(shown * (1 + this.lit * 0.25));

        start.y -= 0.36;
        const length = start.distanceTo(end) * shown;
        end.sub(start).normalize();
        this.line.quaternion.setFromUnitVectors(UP, end);
        this.line.position.copy(start).addScaledVector(end, length / 2);
        this.line.scale.set(1, Math.max(length, 0.001), 1);
    }

    dispose() {
        this.label.geometry.dispose();
        this.line.geometry.dispose();
        this.ring.geometry.dispose();
        this.glow.forEach(({ material }) => material.dispose());
    }
}
