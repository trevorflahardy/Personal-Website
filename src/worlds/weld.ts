import { Color, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, BufferGeometry, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Joins small models into bigger ones. Every separate piece costs a draw call,
// and phones run out of those long before they run out of triangles.

/** Surfaces that light up or change colour later, so they stay as they are. */
const KEEP = /^(glow|pool|rival_.*|.*_paint)$/;

/** One material for all plain surfaces of the same shine. Their colour moves to the points. */
const dull = new Map<number, MeshStandardMaterial>();

function plain(material: Material): MeshStandardMaterial | null {
    if (!(material instanceof MeshStandardMaterial) || KEEP.test(material.name)) return null;
    if (material.transparent || material.map || material.metalness > 0.3 || material.emissive.getHex() !== 0) return null;
    const shine = material.roughness < 0.5 ? 0.4 : 0.8;
    let shared = dull.get(shine);
    if (!shared) {
        shared = new MeshStandardMaterial({ vertexColors: true, roughness: shine, metalness: 0 });
        dull.set(shine, shared);
    }
    return shared;
}

/** A copy of a mesh's shape in another space, in plain numbers. */
function unpack(mesh: Mesh, to: Matrix4, tint: Color | null) {
    const { index, attributes } = mesh.geometry as BufferGeometry;
    const geometry = new BufferGeometry();
    const { position, normal, color } = attributes;
    const read = (from: typeof position, size = 3) => {
        const values = new Float32Array(from.count * size);
        for (let i = 0; i < from.count; i++) for (let k = 0; k < size; k++) values[i * size + k] = from.getComponent(i, k);
        return new Float32BufferAttribute(values, size);
    };
    geometry.setAttribute("position", read(position));
    if (normal) geometry.setAttribute("normal", read(normal));
    else geometry.computeVertexNormals();
    if (tint) {
        const paint = color ? read(color) : new Float32BufferAttribute(new Float32Array(position.count * 3).fill(1), 3);
        for (let i = 0; i < paint.count; i++) paint.setXYZ(i, paint.getX(i) * tint.r, paint.getY(i) * tint.g, paint.getZ(i) * tint.b);
        geometry.setAttribute("color", paint);
    } else if (color) geometry.setAttribute("color", read(color));
    geometry.setIndex(index ? Array.from(index.array) : Array.from({ length: position.count }, (_, i) => i));
    return geometry.applyMatrix4(to);
}

/** Joins these meshes, which must not move apart, into as few as possible inside `root`. */
function join(root: Object3D, meshes: Mesh[]) {
    if (meshes.length < 2) return;
    root.updateWorldMatrix(true, true);
    const back = root.matrixWorld.clone().invert();
    const groups = new Map<string, { material: Material; shapes: BufferGeometry[] }>();
    for (const mesh of meshes) {
        const material = mesh.material as MeshStandardMaterial;
        const shared = plain(material);
        const key = `${(shared ?? material).uuid}${!shared && mesh.geometry.attributes.color ? "c" : ""}`;
        const group = groups.get(key) ?? { material: shared ?? material, shapes: [] };
        const to = back.clone().multiply(mesh.matrixWorld);
        group.shapes.push(unpack(mesh, to, shared ? material.color : null));
        groups.set(key, group);
        mesh.removeFromParent();
    }
    for (const { material, shapes } of groups.values()) {
        root.add(new Mesh(mergeGeometries(shapes)!, material));
        shapes.forEach((shape) => shape.dispose());
    }
}

/** Joins everything in a model that never moves by itself. */
export function weld(root: Object3D) {
    const meshes: Mesh[] = [];
    root.traverse((node) => node instanceof Mesh && meshes.push(node));
    join(root, meshes);
}

/** Joins the pieces of each part, and leaves the parts free to move. */
export function weldParts(root: Object3D) {
    const parts: Object3D[] = [];
    root.traverse((node) => parts.push(node));
    // A model with several materials is a group of its own that never moves.
    for (const part of parts) join(part, part.children.filter((child): child is Mesh => child instanceof Mesh));
}
