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
    varying vec2 vUv;

    void main() {
        vec2 uv = (vUv - 0.5) * cover + 0.5;
        vec3 color = mix(texture2D(day, uv).rgb, texture2D(night, uv).rgb, mixNight);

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
