import {
    BoxGeometry,
    CanvasTexture,
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    Mesh,
    MeshStandardMaterial,
    PlaneGeometry,
    RepeatWrapping,
    ShaderMaterial,
    Shape,
    SRGBColorSpace,
    Texture,
    TextureLoader,
    Vector3,
} from "three";

// The room in 3D, for when the visitor stands up. The picture of the room is
// thrown back out onto simple shapes from the spot it was taken, so it matches
// from the chair and holds together from above. The table itself is modelled.

/** How the room picture was taken, in metres. Shared with the room renders. */
export const PHOTO = {
    eye: 0.99,
    /** Focal length over picture width. The film's last view is 0.58; the picture is 1.08 times wider. */
    focal: 0.58 / 1.08,
    horizon: 0.5 - 0.045 / 1.08,
    aspect: 16 / 9,
};

/** The middle of the tabletop. */
export const TABLE = new Vector3(0, 0.4, -1.35);
const TOP = { x: 0.85, z: 0.55, power: 5, thickness: 0.05 };

const vertexShader = /* glsl */ `
    varying vec3 vAt;
    void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
    }
`;

const fragmentShader = /* glsl */ `
    uniform sampler2D day;
    uniform sampler2D night;
    uniform float mixNight;
    uniform vec4 photo;
    varying vec3 vAt;
    void main() {
        float depth = max(-vAt.z, 0.05);
        vec2 uv = vec2(0.5 + vAt.x / depth * photo.y, photo.z + (photo.x - vAt.y) / depth * photo.y * photo.w);
        uv = clamp(vec2(uv.x, 1.0 - uv.y), 0.004, 0.996);
        gl_FragColor = vec4(mix(texture2D(day, uv).rgb, texture2D(night, uv).rgb, mixNight), 1.0);
    }
`;

export class RoomModel {
    readonly group = new Group();
    private readonly paint: ShaderMaterial;
    private readonly wood: MeshStandardMaterial;

    constructor(private readonly wake: () => void) {
        const blank = new Texture();
        this.paint = new ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
                day: { value: blank },
                night: { value: blank },
                mixNight: { value: 0 },
                photo: { value: [PHOTO.eye, PHOTO.focal, PHOTO.horizon, PHOTO.aspect] },
            },
        });
        const loader = new TextureLoader();
        for (const theme of ["day", "night"] as const) {
            loader.load(`/room/${theme}.webp`, (texture) => {
                texture.colorSpace = SRGBColorSpace;
                this.paint.uniforms[theme].value = texture;
                this.wake();
            });
        }

        const flat = (width: number, depth: number, x: number, y: number, z: number, wall = false) => {
            const mesh = new Mesh(new PlaneGeometry(width, depth), this.paint);
            if (!wall) mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(x, y, z);
            this.group.add(mesh);
        };
        flat(16, 9, 0, 0, -1);
        flat(16, 7, 0, 3.4, -3.75, true);
        // The sofa: its seat, then its back.
        const sofa = (width: number, height: number, depth: number, y: number, z: number) => {
            const mesh = new Mesh(new BoxGeometry(width, height, depth), this.paint);
            mesh.position.set(-0.02, y, z);
            this.group.add(mesh);
        };
        sofa(2.66, 0.32, 0.85, 0.27, -3.075);
        sofa(2.66, 0.4, 0.28, 0.6, -3.4);

        this.wood = new MeshStandardMaterial({ map: grain(), roughness: 0.55 });
        // A superellipse: a rectangle whose sides and corners are one curve.
        const outline = new Shape();
        for (let i = 0; i < 160; i++) {
            const a = (i / 160) * Math.PI * 2;
            const round = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / TOP.power);
            const [x, y] = [round(Math.cos(a)) * TOP.x, round(Math.sin(a)) * TOP.z];
            if (i) outline.lineTo(x, y);
            else outline.moveTo(x, y);
        }
        const slab = new ExtrudeGeometry(outline, {
            depth: TOP.thickness - 0.012,
            bevelSize: 0.006,
            bevelThickness: 0.006,
            bevelSegments: 3,
        });
        const top = new Mesh(slab.rotateX(-Math.PI / 2).translate(0, -TOP.thickness + 0.006, 0), this.wood);
        top.position.copy(TABLE);
        top.receiveShadow = true;
        this.group.add(top);
        for (const [x, z] of [[-0.62, 0.36], [0.62, 0.36], [-0.62, -0.36], [0.62, -0.36]]) {
            const leg = new Mesh(new CylinderGeometry(0.045, 0.045, TABLE.y - 0.04, 20), this.wood);
            leg.position.set(TABLE.x + x, (TABLE.y - 0.04) / 2, TABLE.z + z);
            this.group.add(leg);
        }
    }

    set night(value: number) {
        this.paint.uniforms.mixNight.value = value;
    }

    dispose() {
        for (const node of this.group.children) (node as Mesh).geometry.dispose();
        this.paint.uniforms.day.value.dispose();
        this.paint.uniforms.night.value.dispose();
        this.paint.dispose();
        this.wood.map?.dispose();
        this.wood.dispose();
    }
}

/** Long pale oak grain, drawn once. */
function grain() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#a98f6c";
    context.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 420; i++) {
        const y = (i * 97.3) % 256;
        const phase = i * 1.7;
        context.strokeStyle = i % 3 ? `rgba(92, 70, 46, ${0.05 + (i % 7) * 0.012})` : "rgba(226, 204, 170, 0.08)";
        context.lineWidth = 0.6 + (i % 5) * 0.35;
        context.beginPath();
        for (let x = 0; x <= 1024; x += 64) context.lineTo(x, y + Math.sin(x * 0.006 + phase) * 3);
        context.stroke();
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(0.6, 1.9);
    texture.offset.set(0.5, 0.5);
    texture.anisotropy = 8;
    return texture;
}
