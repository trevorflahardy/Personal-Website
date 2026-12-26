import {
    LinearMipmapLinearFilter,
    Mesh,
    PlaneGeometry,
    ShaderMaterial,
    SRGBColorSpace,
    Texture,
    TextureLoader,
    Vector2,
} from "three";

// The room behind the glass. It lives in the same scene as the panes, because
// glass can only refract what is drawn with it.

export type Theme = "day" | "night";

const SOURCES: Record<Theme, string> = {
    day: "/AptDay.png",
    night: "/AptNight.png",
};

/** Where the whole picture falls on the screen, in CSS pixels. */
export interface RoomView {
    left: number;
    top: number;
    width: number;
    height: number;
}

/** Overscan, so the parallax drift never uncovers an edge. */
const OVERSCAN = 1.06;

const vertexShader = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const fragmentShader = /* glsl */ `
    uniform sampler2D day;
    uniform sampler2D night;
    uniform float mixNight;
    uniform vec2 cover;
    uniform vec2 anchor;
    uniform float zoom;
    uniform float lean;
    varying vec2 vUv;

    vec3 room(vec2 uv, float blur) {
        return mix(texture2D(day, uv, blur).rgb, texture2D(night, uv, blur).rgb, mixNight);
    }

    void main() {
        vec2 uv = (vUv - 0.5) * cover / zoom + anchor;
        vec3 color = room(uv, 0.0);

        // Leaned in to the table, the far side of the room falls out of focus.
        float soft = lean * smoothstep(0.27, 0.46, uv.y);
        if (soft > 0.01) {
            vec3 sum = room(uv, soft * 3.0);
            for (int i = 0; i < 12; i++) {
                float a = float(i) * 2.399963;
                vec2 at = vec2(cos(a), sin(a)) * sqrt(float(i) + 1.0) * 0.0021 * soft;
                sum += room(uv + at * vec2(1.0, 1.777), soft * 2.6);
            }
            // By day it also dims, so the lettering stands clear of it.
            color = sum / 13.0 * (1.0 - 0.5 * soft * (1.0 - mixNight));
        }

        // Vignette: settles the eye on the panes.
        float r = length((vUv - vec2(0.5, 0.6)) / vec2(1.2, 0.9));
        vec3 dayEdge = mix(color, vec3(0.005, 0.009, 0.023), 0.16);
        vec3 nightEdge = color * 0.45;
        float v = smoothstep(mix(0.6, 0.52, mixNight), 1.0, r);
        color = mix(color, mix(dayEdge, nightEdge, mixNight), v);

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }
`;

export class Room {
    readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
    private readonly loader = new TextureLoader();
    private readonly textures: Partial<Record<Theme, Promise<Texture>>> = {};
    private aspect = 16 / 9;
    private readonly size = new Vector2(1, 1);

    constructor() {
        const blank = new Texture();
        this.mesh = new Mesh(
            new PlaneGeometry(1, 1),
            new ShaderMaterial({
                vertexShader,
                fragmentShader,
                uniforms: {
                    day: { value: blank },
                    night: { value: blank },
                    mixNight: { value: 0 },
                    cover: { value: new Vector2(1, 1) },
                    anchor: { value: new Vector2(0.5, 0.5) },
                    zoom: { value: 1 },
                    lean: { value: 0 },
                },
            }),
        );
    }

    /** Loads one theme's image. Repeat calls share the first request. */
    load(theme: Theme): Promise<Texture> {
        return (this.textures[theme] ??= this.loader
            .loadAsync(SOURCES[theme])
            .then((texture) => {
                texture.colorSpace = SRGBColorSpace;
                texture.minFilter = LinearMipmapLinearFilter;
                texture.anisotropy = 4;
                this.mesh.material.uniforms[theme].value = texture;
                this.aspect = texture.image.width / texture.image.height;
                this.fit();
                return texture;
            }));
    }

    set mixNight(value: number) {
        this.mesh.material.uniforms.mixNight.value = value;
    }

    /** Size of the whole picture on a screen this large, before any zoom. */
    picture(width: number, height: number) {
        const cover = this.mesh.material.uniforms.cover.value;
        return { width: (width * OVERSCAN) / cover.x, height: (height * OVERSCAN) / cover.y };
    }

    /**
     * Moves in on part of the picture. `u` and `v` say which point, from its
     * top left, lands in the middle of the screen. Edges never come into view.
     */
    focus({ lean, zoom, u, v }: { lean: number; zoom: number; u: number; v: number }) {
        const { uniforms } = this.mesh.material;
        const cover = uniforms.cover.value;
        const inside = (at: number, half: number) => Math.min(1 - half, Math.max(half, at));
        uniforms.lean.value = lean;
        uniforms.zoom.value = zoom;
        uniforms.anchor.value.set(inside(u, cover.x / zoom / 2), 1 - inside(v, cover.y / zoom / 2));
    }

    /** Where the picture is now. `x` and `y` are its drift on screen, in pixels. */
    view(width: number, height: number, x: number, y: number): RoomView {
        const { anchor, zoom } = this.mesh.material.uniforms;
        const picture = this.picture(width, height);
        const w = picture.width * zoom.value;
        const h = picture.height * zoom.value;
        return {
            left: width / 2 + x - anchor.value.x * w,
            top: height / 2 + y - (1 - anchor.value.y) * h,
            width: w,
            height: h,
        };
    }

    /** Sizes the backdrop to fill a view of this width and height. */
    resize(width: number, height: number) {
        this.size.set(width, height);
        this.mesh.scale.set(width * OVERSCAN, height * OVERSCAN, 1);
        this.fit();
    }

    /** The shader equivalent of `background-size: cover`. */
    private fit() {
        const view = this.size.x / this.size.y;
        this.mesh.material.uniforms.cover.value.set(
            Math.min(1, view / this.aspect),
            Math.min(1, this.aspect / view),
        );
    }

    dispose() {
        Object.values(this.textures).forEach((t) => t.then((x) => x.dispose(), () => {}));
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }
}
