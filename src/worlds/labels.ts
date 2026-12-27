import {
    CanvasTexture,
    CylinderGeometry,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    TorusGeometry,
    Vector3,
    type Camera,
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

/**
 * Solid letters with a soft shadow of themselves behind, which keeps them
 * readable on white houses and sand. `material` is the face, then the sides.
 */
export function words(font: Font, text: string, size: number, material: MeshStandardMaterial[]) {
    const geometry = new TextGeometry(text, {
        font,
        size,
        depth: size * 0.16,
        curveSegments: 8,
        bevelEnabled: true,
        bevelThickness: size * 0.02,
        bevelSize: size * 0.014,
        bevelSegments: 2,
    });
    geometry.computeBoundingBox();
    // Centring moves the box too, so keep where it was.
    const { min, max } = geometry.boundingBox!.clone();
    geometry.center();
    geometry.computeBoundingBox();
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;

    const pad = size * 0.7;
    const [wide, high] = [max.x - min.x + pad * 2, max.y - min.y + pad * 2];
    const haze = new Mesh(
        new PlaneGeometry(wide, high),
        new MeshBasicMaterial({ map: blur(font, text, size, min, pad, wide, high), color: 0x10161f, transparent: true, depthWrite: false }),
    );
    haze.name = "haze";
    haze.position.z = -size * 0.13;
    mesh.add(haze);
    return mesh;
}

/** The letters, out of focus, as an opacity map. */
function blur(font: Font, text: string, size: number, min: Vector3, pad: number, wide: number, high: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = Math.round((512 * high) / wide);
    const context = canvas.getContext("2d")!;
    const k = canvas.width / wide;
    // Draw the letters off to one side, so that only their shadow shows.
    const aside = canvas.width * 2;
    context.shadowOffsetX = aside;
    context.shadowColor = "#fff";
    context.beginPath();
    for (const shape of font.generateShapes(text, size)) {
        const { shape: outline, holes } = shape.extractPoints(6);
        for (const ring of [outline, ...holes]) {
            ring.forEach(({ x, y }, i) => {
                const [px, py] = [(x - min.x + pad) * k - aside, canvas.height - (y - min.y + pad) * k];
                if (i) context.lineTo(px, py);
                else context.moveTo(px, py);
            });
            context.closePath();
        }
    }
    for (const reach of [0.5, 0.16]) {
        context.shadowBlur = size * reach * k;
        context.fill("evenodd");
    }
    return new CanvasTexture(canvas);
}

/** Frees what `words` made, apart from the materials it was given. */
export function forget(mesh: Mesh) {
    mesh.geometry.dispose();
    const haze = mesh.getObjectByName("haze") as Mesh<PlaneGeometry, MeshBasicMaterial>;
    haze.geometry.dispose();
    haze.material.map?.dispose();
    haze.material.dispose();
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
    /** 1 when it was just pressed, and fading. */
    tapped = 0;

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
        this.label.scale.setScalar(shown * (1 + this.lit * 0.08 - Math.sin(this.tapped * Math.PI) * 0.12));

        this.part.updateWorldMatrix(true, false);
        end.copy(this.offset);
        this.part.localToWorld(end);
        world.worldToLocal(end);
        this.ring.position.copy(end);
        this.ring.rotation.set(-pitch * 0.75, yaw, 0, "YXZ");
        this.ring.scale.setScalar(shown * (1 + this.lit * 0.25 + Math.sin(this.tapped * Math.PI) * 0.7));

        start.y -= 0.36;
        const length = start.distanceTo(end) * shown;
        end.sub(start).normalize();
        this.line.quaternion.setFromUnitVectors(UP, end);
        this.line.position.copy(start).addScaledVector(end, length / 2);
        this.line.scale.set(1, Math.max(length, 0.001), 1);
    }

    /** How many pixels a point on the screen is from the words. */
    distance(camera: Camera, x: number, y: number, width: number, height: number) {
        if (!this.group.visible) return Infinity;
        const { min, max } = this.label.geometry.boundingBox!;
        let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const cx of [min.x, max.x]) {
            for (const cy of [min.y, max.y]) {
                end.set(cx, cy, max.z).applyMatrix4(this.label.matrixWorld).project(camera);
                const [px, py] = [((end.x + 1) / 2) * width, ((1 - end.y) / 2) * height];
                [left, right] = [Math.min(left, px), Math.max(right, px)];
                [top, bottom] = [Math.min(top, py), Math.max(bottom, py)];
            }
        }
        return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
    }

    dispose() {
        forget(this.label);
        this.line.geometry.dispose();
        this.ring.geometry.dispose();
        this.glow.forEach(({ material }) => material.dispose());
    }
}
