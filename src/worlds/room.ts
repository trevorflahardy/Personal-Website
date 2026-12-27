import {
    BufferAttribute,
    BufferGeometry,
    DoubleSide,
    ExtrudeGeometry,
    Float32BufferAttribute,
    Group,
    type Material,
    MathUtils,
    Mesh,
    PlaneGeometry,
    ShaderMaterial,
    ShadowMaterial,
    Shape,
    ShapeGeometry,
    SRGBColorSpace,
    Texture,
    TextureLoader,
    Vector3,
    Vector4,
} from "three";
import { breath } from "./warm";

// The room around the table, for a camera that moves. It was photographed twice,
// from the chair and standing up, each time with the distance of every point.
// Both pictures are thrown back out to where things really were. What one
// could not see, the other one mostly did.

/** How the picture from the chair was taken, in metres. Shared with the room renders. */
export const PHOTO = {
    eye: 0.99,
    /** Focal length over picture width. The film's last view is 0.58; the picture is 1.08 times wider. */
    focal: 0.58 / 1.08,
    horizon: 0.5 - 0.045 / 1.08,
    aspect: 16 / 9,
};

interface Shot {
    /** File name prefix in public/room. */
    name: string;
    eye: number;
    /** How far behind the chair. */
    back: number;
    /** How far down it looks, in radians. */
    pitch: number;
    focal: number;
    horizon: number;
    /** The distance, in metres, that the nearness picture shows as white. */
    near: number;
}

const SEATED: Shot = { name: "", back: 0, pitch: 0, near: 1.044, ...PHOTO };
const STANDING: Shot = {
    name: "standing-",
    eye: 1.65,
    back: 0.12,
    pitch: (40 * Math.PI) / 180,
    focal: 0.58,
    horizon: 0.5,
    near: 1.515,
};

/** The middle of the tabletop. */
export const TABLE = new Vector3(0, 0.4, -1.35);
const TOP = { x: 0.85, z: 0.55, power: 5, thickness: 0.05 };

/** Points across and down each picture, one more than a multiple of BLOCK. Fewer on phones. */
const GRID = window.matchMedia("(pointer: coarse)").matches ? { x: 481, y: 273 } : { x: 641, y: 361 };
/** Squares along each side of a block. Blocks without an edge in them are drawn with few triangles. */
const BLOCK = 4;
/** Neighbours further apart than this ratio are different things. */
const EDGE = 1.05;

const vertexShader = /* glsl */ `
    uniform float risen;
    varying vec3 vAt;
    #ifdef PATCH
        attribute vec3 source;
    #endif
    void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        #ifdef PATCH
            vAt = source;
        #endif
        vec4 view = viewMatrix * at;
        gl_Position = projectionMatrix * view;
        #ifdef STANDING
            // Where both pictures show the same thing, the better one for this
            // height wins: the other is drawn as if it were a little further.
            float back = 1.0 + 0.04 * (STANDING == 1 ? 1.0 - risen : risen);
            vec4 pushed = projectionMatrix * vec4(view.xyz * back, 1.0);
            gl_Position.z = pushed.z / pushed.w * gl_Position.w;
        #endif
    }
`;

const fragmentShader = /* glsl */ `
    uniform sampler2D seatedDay;
    uniform sampler2D seatedNight;
    uniform sampler2D seatedNear;
    uniform sampler2D standingDay;
    uniform sampler2D standingNight;
    uniform sampler2D standingNear;
    // Eye height, distance behind the chair, pitch, focal length.
    uniform vec4 seated;
    uniform vec4 standing;
    // Horizon and nearest distance of the seated picture, then the standing one.
    uniform vec4 lens;
    uniform float mixNight;
    uniform float risen;
    varying vec3 vAt;

    // Where a point is in a picture, and how far from its camera.
    vec3 find(vec4 shot, float horizon) {
        vec3 to = vAt - vec3(0.0, shot.x, shot.y);
        float c = cos(shot.z);
        float s = sin(shot.z);
        float z = max(-to.z * c - to.y * s, 0.05);
        float up = to.y * c - to.z * s;
        return vec3(0.5 + to.x / z * shot.w, 1.0 - horizon + up / z * shot.w * ${PHOTO.aspect.toFixed(6)}, z);
    }

    // Whether a picture really shows this point, or something else in front.
    float sees(sampler2D nearness, vec3 at, float near) {
        vec2 edge = smoothstep(0.0, 0.03, at.xy) * smoothstep(1.0, 0.97, at.xy);
        float off = abs(texture2D(nearness, at.xy).r * at.z / near - 1.0);
        return edge.x * edge.y * smoothstep(0.1, 0.05, off) + 0.002;
    }

    // The backdrop puts the town through a film curve. The pictures already are
    // as they should look, so undo it here: neutral() in src/glass/room.ts.
    vec3 unfilm(vec3 color) {
        float next = min(max(color.r, max(color.g, color.b)), 0.97);
        if (next > 0.76) {
            float peak = 0.0576 / (1.0 - next) + 0.52;
            float kept = 1.0 / (0.15 * (peak - next) + 1.0);
            color = max((min(color, 0.97) - next * (1.0 - kept)) / kept, 0.0) * peak / next;
        }
        float low = min(color.r, min(color.g, color.b));
        return color + (low < 0.04 ? sqrt(low / 6.25) - low : 0.04);
    }

    void main() {
        vec3 a = find(seated, lens.x);
        vec3 b = find(standing, lens.z);
        float weightA = sees(seatedNear, a, lens.y) * (1.0 - risen);
        float weightB = sees(standingNear, b, lens.w) * risen;
        a.xy = clamp(a.xy, 0.003, 0.997);
        b.xy = clamp(b.xy, 0.003, 0.997);
        vec3 colorA = mix(texture2D(seatedDay, a.xy).rgb, texture2D(seatedNight, a.xy).rgb, mixNight);
        vec3 colorB = mix(texture2D(standingDay, b.xy).rgb, texture2D(standingNight, b.xy).rgb, mixNight);
        vec3 color = mix(colorA, colorB, weightB / (weightA + weightB));
        #ifdef BEYOND
            // Hidden from both cameras: it is under something, and dark there.
            float hidden = step(lens.y * 1.1, texture2D(seatedNear, a.xy).r * a.z) * step(lens.w * 1.1, texture2D(standingNear, b.xy).r * b.z);
            color *= 1.0 - 0.8 * hidden;
        #endif
        gl_FragColor = vec4(unfilm(color), 1.0);
    }
`;

export class RoomModel {
    readonly group = new Group();
    /** Settles once every picture is here and has been turned into a surface. */
    readonly loaded: Promise<unknown>;
    private readonly paint: ShaderMaterial;
    /** The same, for what lies behind everything else. */
    private readonly beyond: ShaderMaterial;
    /** The same, for gaps that neither picture saw into. */
    private readonly patch: ShaderMaterial;
    private readonly shade = new ShadowMaterial({ opacity: 0.5 });
    private disposed = false;

    constructor(private readonly wake: () => void) {
        const pictures = ["seatedDay", "seatedNight", "seatedNear", "standingDay", "standingNight", "standingNear"];
        const camera = (shot: Shot) => new Vector4(shot.eye, shot.back, shot.pitch, shot.focal);
        this.paint = new ShaderMaterial({
            vertexShader,
            fragmentShader,
            side: DoubleSide,
            uniforms: {
                ...Object.fromEntries(pictures.map((name) => [name, { value: new Texture() }])),
                seated: { value: camera(SEATED) },
                standing: { value: camera(STANDING) },
                lens: { value: new Vector4(SEATED.horizon, SEATED.near, STANDING.horizon, STANDING.near) },
                mixNight: { value: 0 },
                risen: { value: 0 },
            },
        });
        this.beyond = this.paint.clone();
        this.beyond.defines = { BEYOND: "" };
        this.patch = this.paint.clone();
        this.patch.defines = { PATCH: "" };
        for (const material of [this.beyond, this.patch]) {
            material.uniforms = this.paint.uniforms;
            material.depthWrite = false;
        }

        const loader = new TextureLoader();
        const waiting: Promise<void>[] = [];
        const load = (uniform: string, file: string, done?: (texture: Texture) => Promise<void>) => {
            const add = async () => {
                const texture = await loader.loadAsync(`/room/${file}.webp`);
                // Unpack it off the main thread, not in the frame that sends it.
                await (texture.image as HTMLImageElement).decode().catch(() => {});
                if (this.disposed) return texture.dispose();
                if (!done) texture.colorSpace = SRGBColorSpace;
                this.paint.uniforms[uniform].value = texture;
                await done?.(texture);
                this.wake();
            };
            waiting.push(add());
        };
        for (const [key, shot] of [["seated", SEATED], ["standing", STANDING]] as const) {
            load(`${key}Day`, `${shot.name}day`);
            load(`${key}Night`, `${shot.name}night`);
            load(`${key}Near`, `${shot.name}nearness`, (texture) => this.unfold(shot, texture.image as HTMLImageElement));
        }

        this.loaded = Promise.allSettled(waiting);

        // Behind everything, the floor and the far wall go on past the pictures.
        const flat = (width: number, depth: number, x: number, y: number, z: number, wall = false) => {
            const mesh = new Mesh(new PlaneGeometry(width, depth), this.beyond);
            if (!wall) mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(x, y, z);
            mesh.renderOrder = -3;
            this.group.add(mesh);
        };
        flat(16, 7, 0, 3.4, -3.75, true);
        flat(16, 9, 0, 0, -1);

        // The tabletop has a shape of its own, for a clean edge up close.
        const slab = new ExtrudeGeometry(outline(-0.006), {
            depth: TOP.thickness - 0.012,
            bevelSize: 0.006,
            bevelThickness: 0.006,
            bevelSegments: 3,
        });
        const top = new Mesh(slab.rotateX(-Math.PI / 2).translate(0, -TOP.thickness + 0.006, 0), this.paint);
        top.position.copy(TABLE);
        // The picture has the room's light in it, so only the town's shadows are added.
        const shadows = new Mesh(new ShapeGeometry(outline(-0.004)).rotateX(-Math.PI / 2), this.shade);
        shadows.position.copy(TABLE).y += 0.0006;
        shadows.receiveShadow = true;
        this.group.add(top, shadows);
    }

    set night(value: number) {
        this.paint.uniforms.mixNight.value = value;
        this.shade.opacity = 0.5 - value * 0.12;
    }

    /** How far the visitor has stood up, from 0 to 1. */
    set risen(value: number) {
        this.paint.uniforms.risen.value = value;
    }

    /** The pictures, to send to the graphics card ahead of time. */
    get pictures(): Texture[] {
        return Object.values(this.paint.uniforms)
            .map(({ value }) => value)
            .filter((value) => value instanceof Texture);
    }

    /** Turns a picture's distances into a surface. */
    private async unfold(shot: Shot, image: HTMLImageElement) {
        const { x: columns, y: rows } = GRID;
        // This is a lot of counting, so it lets the page draw in between. Where
        // frames are slow it does more at a time, or it would take forever.
        let since = performance.now();
        let turn = 8;
        const rest = async () => {
            const now = performance.now();
            if (now - since < turn) return;
            await breath();
            since = performance.now();
            turn = Math.max(8, (since - now) / 2);
        };
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, image.width, image.height);
        const pixel = (x: number, y: number) => {
            const i = Math.min(image.width - 1, Math.max(0, x));
            const j = Math.min(image.height - 1, Math.max(0, y));
            return data[(j * image.width + i) * 4];
        };
        const [cos, sin] = [Math.cos(shot.pitch), Math.sin(shot.pitch)];
        const distance = new Float32Array(columns * rows);
        const points = new Float32Array(columns * rows * 3);
        for (let j = 0, n = 0; j < rows; j++) {
            await rest();
            for (let i = 0; i < columns; i++, n++) {
                const u = i / (columns - 1);
                const v = j / (rows - 1);
                const px = Math.round(u * image.width - 0.5);
                const py = Math.round(v * image.height - 0.5);
                // 256 steps are coarse far away, so even them out with
                // neighbours that belong to the same thing.
                const middle = pixel(px, py);
                let sum = 0;
                let count = 0;
                for (let y = -4; y <= 4; y += 2) {
                    for (let x = -4; x <= 4; x += 2) {
                        const near = pixel(px + x, py + y);
                        if (Math.abs(near - middle) > 2) continue;
                        sum += near;
                        count++;
                    }
                }
                const z = (shot.near * 255) / Math.max(sum / count, 1);
                const up = ((shot.horizon - v) / (shot.focal * PHOTO.aspect)) * z;
                distance[n] = z;
                points[n * 3] = ((u - 0.5) / shot.focal) * z;
                points[n * 3 + 1] = shot.eye + up * cos - z * sin;
                points[n * 3 + 2] = shot.back - z * cos - up * sin;
            }
        }
        const onTable = (n: number) => {
            const y = points[n * 3 + 1];
            const x = Math.abs(points[n * 3] - TABLE.x) / (TOP.x + 0.025);
            const z = Math.abs(points[n * 3 + 2] - TABLE.z) / (TOP.z + 0.025);
            return y > TABLE.y - 0.07 && y < TABLE.y + 0.04 && x ** TOP.power + z ** TOP.power < 1;
        };
        const solid: number[] = [];
        /** Squares that are drawn, and the blocks that have others in them. */
        const squares = new Uint8Array(columns * rows);
        const across = (columns - 1) / BLOCK;
        const down = (rows - 1) / BLOCK;
        const rough = new Uint8Array(across * down);
        // Where one thing ends in front of another, the gap behind it takes the
        // colour of what is further away.
        const gaps: number[] = [];
        const sources: number[] = [];
        for (let j = 0; j < rows - 1; j++) {
            await rest();
            for (let i = 0; i < columns - 1; i++) {
                const a = j * columns + i;
                const corners = [a, a + 1, a + columns, a + columns + 1];
                const table = corners.map(onTable);
                const block = Math.floor(j / BLOCK) * across + Math.floor(i / BLOCK);
                if (table.every(Boolean)) {
                    rough[block] = 1;
                    continue;
                }
                const far = corners.map((n) => distance[n]);
                const [closest, furthest] = [Math.min(...far), Math.max(...far)];
                const order = [0, 2, 1, 1, 2, 3];
                if (furthest < closest * EDGE && !table.some(Boolean)) {
                    squares[a] = 1;
                    continue;
                }
                rough[block] = 1;
                const behind = corners.map((_, k) => (table.some(Boolean) ? !table[k] : far[k] * 2 > closest + furthest));
                // Which way is further away, along the picture.
                let [x, y] = [0, 0];
                behind.forEach((is, k) => {
                    x += (is ? 1 : -1) * (k % 2 ? 1 : -1);
                    y += (is ? 1 : -1) * (k > 1 ? 1 : -1);
                });
                const source = corners.map((n) => {
                    // Step off the blurred edge, to where the distance settles.
                    let last = corners[far.indexOf(furthest)];
                    for (let step = 1; step <= 6; step++) {
                        const column = MathUtils.clamp((n % columns) + Math.sign(x) * step, 0, columns - 1);
                        const row = MathUtils.clamp(Math.floor(n / columns) + Math.sign(y) * step, 0, rows - 1);
                        const to = row * columns + column;
                        if (onTable(to) || distance[to] < furthest * 0.98) continue;
                        const settled = Math.abs(distance[to] / distance[last] - 1) < 0.012;
                        last = to;
                        if (settled && step > 1) break;
                    }
                    return last;
                });
                for (const corner of order) {
                    gaps.push(...points.subarray(corners[corner] * 3, corners[corner] * 3 + 3));
                    sources.push(...points.subarray(source[corner] * 3, source[corner] * 3 + 3));
                }
            }
        }
        for (let j = 0; j < down; j++) {
            await rest();
            for (let i = 0; i < across; i++) {
                const corner = (j * columns + i) * BLOCK;
                const isRough = (x: number, y: number) =>
                    x >= 0 && y >= 0 && x < across && y < down && rough[y * across + x] === 1;
                if (isRough(i, j)) {
                    for (let n = 0; n < BLOCK * BLOCK; n++) {
                        const a = corner + Math.floor(n / BLOCK) * columns + (n % BLOCK);
                        if (squares[a]) solid.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
                    }
                    continue;
                }
                // A fan around the middle. Sides next to a rough block keep all
                // their points, so that the two meet without a crack.
                const middle = corner + (BLOCK / 2) * (columns + 1);
                const end = BLOCK * (columns + 1);
                const sides = [
                    [corner, 1, isRough(i, j - 1)],
                    [corner + BLOCK, columns, isRough(i + 1, j)],
                    [corner + end, -1, isRough(i, j + 1)],
                    [corner + BLOCK * columns, -columns, isRough(i - 1, j)],
                ] as const;
                for (const [start, step, fine] of sides) {
                    const stride = fine ? 1 : BLOCK;
                    for (let n = 0; n < BLOCK; n += stride) {
                        solid.push(middle, start + (n + stride) * step, start + n * step);
                    }
                }
            }
        }
        if (this.disposed) return;
        const surface = new BufferGeometry();
        surface.setAttribute("position", new BufferAttribute(points, 3));
        surface.setIndex(solid);
        const patches = new BufferGeometry();
        patches.setAttribute("position", new Float32BufferAttribute(gaps, 3));
        patches.setAttribute("source", new Float32BufferAttribute(sources, 3));
        const patched = new Mesh(patches, this.patch);
        patched.renderOrder = -2;
        const paint = this.paint.clone();
        paint.uniforms = this.paint.uniforms;
        paint.defines = { STANDING: shot === STANDING ? 1 : 0 };
        this.group.add(new Mesh(surface, paint), patched);
    }

    dispose() {
        this.disposed = true;
        for (const node of this.group.children) {
            const { geometry, material } = node as Mesh<BufferGeometry, Material>;
            geometry.dispose();
            material.dispose();
        }
        for (const { value } of Object.values(this.paint.uniforms)) if (value instanceof Texture) value.dispose();
        this.paint.dispose();
    }
}

/** A superellipse: a rectangle whose sides and corners are one curve. */
function outline(grow: number) {
    const shape = new Shape();
    const round = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / TOP.power);
    for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        const x = round(Math.cos(a)) * (TOP.x + grow);
        const y = round(Math.sin(a)) * (TOP.z + grow);
        if (i) shape.lineTo(x, y);
        else shape.moveTo(x, y);
    }
    return shape;
}
