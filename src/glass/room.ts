import {
    DataTexture,
    LinearFilter,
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
    day: "/room/day.webp",
    night: "/room/night.webp",
};

/** How near each point of the picture is: 1 is the nearest thing, 0 is far away. */
const NEARNESS = "/room/nearness.webp";

/** Where the whole picture falls on the screen, in CSS pixels. */
export interface RoomView {
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * Overscan, so the parallax drift never uncovers an edge. The picture was
 * rendered this much wider than the last view of the intro film, so the two
 * line up when the film ends.
 */
const OVERSCAN = 1.08;

const LITE = window.matchMedia("(pointer: coarse)").matches;

const vertexShader = /* glsl */ `
    varying vec2 vUv;
    varying vec4 vClip;
    void main() {
        vUv = uv;
        vClip = gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const fragmentShader = /* glsl */ `
    uniform sampler2D day;
    uniform sampler2D night;
    uniform float mixNight;
    uniform float dim;
    uniform vec2 cover;
    uniform sampler2D nearness;
    uniform vec2 lean;
    uniform sampler2D town;
    uniform float townMix;
    uniform float townSoft;
    varying vec2 vUv;
    varying vec4 vClip;

    // The same curve as three.js's NeutralToneMapping, for the town only.
    vec3 neutral(vec3 color) {
        float x = min(color.r, min(color.g, color.b));
        color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
        float peak = max(color.r, max(color.g, color.b));
        if (peak < 0.76) return color;
        float next = 1.0 - 0.0576 / (peak - 0.52);
        color *= next / peak;
        return mix(vec3(next), color, 1.0 / (0.15 * (peak - next) + 1.0));
    }

    // The scene on the coffee table. Its near and far edges fall out of focus,
    // which is what makes a photo of a town look like a model.
    vec3 table(vec2 uv) {
        float soft = townSoft * (smoothstep(0.1, 0.55, uv.y - 0.42) + smoothstep(0.12, 0.5, 0.42 - uv.y));
        vec3 sum = texture2D(town, uv).rgb;
        if (soft < 0.01) return neutral(sum);
        sum = texture2D(town, uv, soft * 2.2).rgb;
        for (int i = 0; i < TAPS; i++) {
            float a = float(i) * 2.399963;
            vec2 at = vec2(cos(a), sin(a)) * sqrt(float(i) + 1.0) * REACH * soft;
            sum += texture2D(town, uv + at * vec2(1.0, 1.6), soft * 2.0).rgb;
        }
        return neutral(sum / float(TAPS + 1));
    }

    void main() {
        vec2 at = (vUv - 0.5) * cover + 0.5;
        // Near things slide further than far ones. Look up what lands here by
        // stepping back along the lean until the distances agree.
        vec2 uv = at;
        for (int i = 0; i < 5; i++) uv = at - lean * texture2D(nearness, uv).r;
        vec3 color = mix(texture2D(day, uv).rgb, texture2D(night, uv).rgb, mixNight);
        if (townMix > 0.0) color = mix(color, table(vClip.xy / vClip.w * 0.5 + 0.5), townMix);

        // Vignette: settles the eye on the panes.
        float r = length((vUv - vec2(0.5, 0.6)) / vec2(1.2, 0.9));
        vec3 dayEdge = mix(color, vec3(0.005, 0.009, 0.023), 0.16);
        vec3 nightEdge = color * 0.45;
        float v = smoothstep(mix(0.6, 0.52, mixNight), 1.0, r);
        color = mix(color, mix(dayEdge, nightEdge, mixNight), v);
        color *= 1.0 - dim;

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }
`;

export class Room {
    readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
    private readonly loader = new TextureLoader();
    private readonly textures: Partial<Record<Theme, Promise<Texture>>> = {};
    private nearness?: Promise<Texture | void>;
    private aspect = 16 / 9;
    private readonly size = new Vector2(1, 1);

    constructor() {
        const blank = new Texture();
        // Black, so the room stays flat until its distances arrive.
        const far = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
        far.needsUpdate = true;
        this.mesh = new Mesh(
            new PlaneGeometry(1, 1),
            new ShaderMaterial({
                // Fewer looks at a blurrier copy on phones, where each one costs more.
                defines: LITE ? { TAPS: 5, REACH: 0.0028 } : { TAPS: 12, REACH: 0.0019 },
                vertexShader,
                fragmentShader,
                uniforms: {
                    day: { value: blank },
                    night: { value: blank },
                    mixNight: { value: 0 },
                    dim: { value: 0 },
                    cover: { value: new Vector2(1, 1) },
                    nearness: { value: far },
                    lean: { value: new Vector2(0, 0) },
                    town: { value: blank },
                    townMix: { value: 0 },
                    townSoft: { value: 0 },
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

    /** Loads the distances that give the room its depth. Without them it only drifts. */
    loadDepth() {
        return (this.nearness ??= this.loader.loadAsync(NEARNESS).then((texture) => {
            texture.minFilter = LinearFilter;
            texture.generateMipmaps = false;
            this.mesh.material.uniforms.nearness.value = texture;
            return texture;
        }).catch(() => {}));
    }

    /** Slides the nearest things this far across the picture, as a share of its size. */
    lean(x: number, y: number) {
        this.mesh.material.uniforms.lean.value.set(x, y);
    }

    set mixNight(value: number) {
        this.mesh.material.uniforms.mixNight.value = value;
    }

    /** Fades from the picture to the scene on the coffee table. */
    show(town: { texture: Texture; mix: number; soft: number } | null) {
        const { uniforms } = this.mesh.material;
        if (town) uniforms.town.value = town.texture;
        uniforms.townMix.value = town?.mix ?? 0;
        uniforms.townSoft.value = town?.soft ?? 0;
    }

    /** Where the picture sits. `x` and `y` are its drift on screen, in pixels. */
    view(width: number, height: number, x: number, y: number): RoomView {
        const cover = this.mesh.material.uniforms.cover.value;
        const w = (width * OVERSCAN) / cover.x;
        const h = (height * OVERSCAN) / cover.y;
        return { left: (width - w) / 2 + x, top: (height - h) / 2 + y, width: w, height: h };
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
        this.nearness?.then((texture) => texture?.dispose());
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }
}
