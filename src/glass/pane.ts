import {
    BufferAttribute,
    BufferGeometry,
    Color,
    CustomBlending,
    DataTexture,
    Group,
    LinearFilter,
    Mesh,
    MeshPhysicalMaterial,
    OneFactor,
    OneMinusSrcAlphaFactor,
    PlaneGeometry,
    ShaderMaterial,
    Vector2,
} from "three";

// One pane of glass: a frosted slab with a polished, rounded edge, plus the
// shadow and the thin line of focused light it throws on the room behind it.
// One world unit is one CSS pixel.

const CORNER_STEPS = 14;
const EDGE_STEPS = 16;
const PERIMETER = 4 * (CORNER_STEPS + 1);
/** How far the shadow quad extends past the pane. */
const SHADOW_REACH = 90;

/**
 * Cross-section of the edge, from the flat face (t = 0) to the rim (t = 1).
 * The surface angle eases in from zero, so highlights flow from the face onto
 * the edge without the hard seam a plain chamfer would show.
 */
const PROFILE = (() => {
    const angles: number[] = [];
    const out = [0];
    const drop = [0];
    for (let i = 0; i <= EDGE_STEPS; i++) {
        const t = i / EDGE_STEPS;
        angles.push(t * t * (3 - 2 * t) * Math.PI * 0.47);
        if (i > 0) {
            const mid = (angles[i] + angles[i - 1]) / 2;
            out.push(out[i - 1] + Math.cos(mid));
            drop.push(drop[i - 1] + Math.sin(mid));
        }
    }
    const width = out[EDGE_STEPS];
    return angles.map((angle, i) => ({
        angle,
        out: out[i] / width,
        drop: drop[i] / width,
    }));
})();

/** Depth of the edge relative to its width. */
const EDGE_DEPTH = PROFILE[EDGE_STEPS].drop;

const FINISH_SIZE = 64;

/**
 * Finish of the glass across its cross-section, read through uv.x. The green
 * channel scales roughness (frosted face, polished edge). The red channel is
 * how much of the face's tone applies (all of it, down to none at the rim). The
 * blue channel is a fine line of light where the face turns over.
 */
function createFinishMap(): DataTexture {
    const data = new Uint8Array(FINISH_SIZE * 4);
    for (let i = 0; i < FINISH_SIZE; i++) {
        const t = Math.min(1, i / (FINISH_SIZE - 1) / 0.6);
        const polish = t * t * (3 - 2 * t);
        data[i * 4] = 255 * (1 - polish);
        data[i * 4 + 1] = 255 * (1 - 0.86 * polish);
        const line = (i / (FINISH_SIZE - 1) - 0.42) / 0.2;
        data[i * 4 + 2] = 255 * Math.exp(-line * line);
        data[i * 4 + 3] = 255;
    }
    const map = new DataTexture(data, FINISH_SIZE, 1);
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    return map;
}

/**
 * How the frosted face changes the light that comes through it: scale it, lift
 * it, then hold bright spots under a ceiling so white text stays readable.
 * Apple describes the same idea: glass that limits the range of the background.
 */
const toneChunk = /* glsl */ `
    #include <transmission_fragment>
    {
        vec3 through = transmitted.rgb;
        vec3 toned = through * toneGain + toneLift;
        float luma = dot(toned, vec3(0.2126, 0.7152, 0.0722));
        toned *= pow(1.0 + pow(luma / toneCeiling, 4.0), -0.25);
        totalDiffuse = mix(through, toned * toneDim, toneAmount * texelRoughness.r);
        totalDiffuse += toneRim * toneAmount * texelRoughness.b;
    }
`;

function createGeometry(): BufferGeometry {
    const rings = EDGE_STEPS + 1;
    const count = 1 + rings * PERIMETER;
    const geometry = new BufferGeometry();
    const normals = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const index: number[] = [];

    normals[2] = 1;
    for (let ring = 0; ring < rings; ring++) {
        const { angle } = PROFILE[ring];
        for (let p = 0; p < PERIMETER; p++) {
            const i = 1 + ring * PERIMETER + p;
            const [dx, dy] = perimeterDirection(p);
            normals[i * 3] = dx * Math.sin(angle);
            normals[i * 3 + 1] = dy * Math.sin(angle);
            normals[i * 3 + 2] = Math.cos(angle);
            uvs[i * 2] = ring / EDGE_STEPS;

            const next = 1 + ring * PERIMETER + ((p + 1) % PERIMETER);
            if (ring === 0) index.push(0, i, next);
            if (ring < EDGE_STEPS) {
                index.push(i, i + PERIMETER, next + PERIMETER, i, next + PERIMETER, next);
            }
        }
    }
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    return geometry;
}

/** Outward direction at a perimeter vertex, counter-clockwise from the right. */
function perimeterDirection(p: number): [number, number] {
    const corner = Math.floor(p / (CORNER_STEPS + 1));
    const step = p % (CORNER_STEPS + 1);
    const a = (corner + step / CORNER_STEPS) * (Math.PI / 2);
    return [Math.cos(a), Math.sin(a)];
}

const shadowVertex = /* glsl */ `
    uniform vec2 halfSize;
    varying vec2 vPos;
    void main() {
        vPos = position.xy * 2.0 * (halfSize + ${SHADOW_REACH.toFixed(1)});
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 0.0, 1.0);
    }
`;

const shadowFragment = /* glsl */ `
    uniform vec2 halfSize;
    uniform float radius;
    uniform float strength;
    uniform vec3 causticColor;
    uniform vec2 lightOffset;
    varying vec2 vPos;

    float box(vec2 p) {
        vec2 q = abs(p) - halfSize + radius;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
    }

    void main() {
        float falloff = 1.0 - smoothstep(-34.0, 62.0, box(vPos - lightOffset));
        float contact = 1.0 - smoothstep(-2.0, 13.0, box(vPos - lightOffset * 0.15));
        float shade = strength * max(falloff * falloff * 0.62, contact * 0.5);

        // Light the slab gathers and lets go of along the side facing away
        // from the lamp.
        float d = box(vPos);
        vec2 away = normalize(lightOffset + vec2(0.0, -0.001));
        float side = smoothstep(0.35, 1.3, dot(normalize(vPos / halfSize), away));
        float caustic = exp(-pow((d - 9.0) / 7.0, 2.0)) * side;

        gl_FragColor = vec4(causticColor * caustic, shade);
    }
`;

/** How the glass is mixed for a theme. All values are linear light. */
export interface GlassLook {
    gain: Color;
    lift: Color;
    /** Brightest luminance the frosted face may show, 0 to 1. */
    ceiling: number;
    /** Light along the edge of the face. */
    rim: number;
    /** Extra darkening for sidebars, 1 for none. */
    sidebar: number;
    shadow: number;
    caustic: Color;
}

export class GlassPane {
    readonly group = new Group();
    readonly material: MeshPhysicalMaterial;
    private readonly geometry = createGeometry();
    private readonly shadowMaterial: ShaderMaterial;
    private readonly shadowGeometry = new PlaneGeometry(1, 1);
    private readonly finish = createFinishMap();
    private readonly tone = {
        toneGain: { value: new Color(1, 1, 1) },
        toneLift: { value: new Color(0, 0, 0) },
        toneCeiling: { value: 1 },
        toneDim: { value: 1 },
        toneAmount: { value: 0 },
        toneRim: { value: 0 },
    };
    private layoutKey = "";

    width = 0;
    height = 0;
    /** 0 is no glass at all and 1 is the finished pane. */
    presence = 0;
    /** Eases to 0 while the element is marked `data-glass-off`. */
    solid = 1;
    bornAt = -1;
    tiltX = 0;
    tiltY = 0;

    constructor(
        readonly element: HTMLElement,
        private readonly radius: number,
        private readonly bevel: number,
        private readonly sidebar: boolean,
    ) {
        this.material = new MeshPhysicalMaterial({
            metalness: 0,
            transmission: 1,
            roughnessMap: this.finish,
            ior: 1.5,
            thickness: 40,
            dispersion: 2,
            // Soft on the face, so lights glow there, and sharp along the edge.
            clearcoatRoughness: 0.5,
            clearcoatRoughnessMap: this.finish,
        });
        this.material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.tone);
            shader.fragmentShader = shader.fragmentShader
                .replace(
                    "void main() {",
                    "uniform vec3 toneGain, toneLift;\nuniform float toneCeiling, toneDim, toneAmount, toneRim;\nvoid main() {",
                )
                .replace("#include <transmission_fragment>", toneChunk);
        };
        this.shadowMaterial = new ShaderMaterial({
            vertexShader: shadowVertex,
            fragmentShader: shadowFragment,
            transparent: true,
            depthWrite: false,
            // Premultiplied, so the shadow darkens and the caustic adds light.
            blending: CustomBlending,
            blendSrc: OneFactor,
            blendDst: OneMinusSrcAlphaFactor,
            uniforms: {
                halfSize: { value: new Vector2() },
                radius: { value: radius },
                strength: { value: 0 },
                causticColor: { value: new Color() },
                lightOffset: { value: new Vector2(0, -22) },
            },
        });

        const slab = new Mesh(this.geometry, this.material);
        const shadow = new Mesh(this.shadowGeometry, this.shadowMaterial);
        // The rim, not the face, sits on z = 0, so the outline matches the element.
        slab.position.z = bevel * EDGE_DEPTH;
        shadow.position.z = -1;
        slab.frustumCulled = shadow.frustumCulled = false;
        this.group.add(shadow, slab);
    }

    /** Refits the slab to its element. Cheap enough to run on every frame. */
    layout(width: number, height: number) {
        const key = `${width.toFixed(1)}x${height.toFixed(1)}`;
        if (key === this.layoutKey) return;
        this.layoutKey = key;
        this.width = width;
        this.height = height;

        const hx = width / 2;
        const hy = height / 2;
        const radius = Math.min(this.radius, hx, hy);
        const bevel = Math.min(this.bevel, radius);
        const position = this.geometry.attributes.position as BufferAttribute;
        for (let ring = 0; ring <= EDGE_STEPS; ring++) {
            const { out, drop } = PROFILE[ring];
            const r = radius - bevel * (1 - out);
            for (let p = 0; p < PERIMETER; p++) {
                const [dx, dy] = perimeterDirection(p);
                const corner = Math.floor(p / (CORNER_STEPS + 1));
                const sx = corner === 0 || corner === 3 ? 1 : -1;
                const sy = corner < 2 ? 1 : -1;
                position.setXYZ(
                    1 + ring * PERIMETER + p,
                    sx * (hx - radius) + dx * r,
                    sy * (hy - radius) + dy * r,
                    -drop * bevel,
                );
            }
        }
        position.needsUpdate = true;
        this.shadowMaterial.uniforms.halfSize.value.set(hx, hy);
        this.shadowMaterial.uniforms.radius.value = radius;
    }

    /** Applies a look at the current presence. `frost` is the face roughness. */
    shade(look: GlassLook, frost: number, lightX: number) {
        const p = this.presence;
        const m = this.material;
        this.group.visible = p > 0.002 && this.width > 2 && this.height > 2;
        this.tone.toneGain.value.copy(look.gain);
        this.tone.toneLift.value.copy(look.lift);
        this.tone.toneCeiling.value = look.ceiling;
        this.tone.toneDim.value = this.sidebar ? look.sidebar : 1;
        this.tone.toneAmount.value = p;
        this.tone.toneRim.value = look.rim;
        m.roughness = frost * p;
        m.thickness = 40 * p;
        m.specularIntensity = p;
        m.clearcoat = 0.6 * p;
        const u = this.shadowMaterial.uniforms;
        u.strength.value = look.shadow * p;
        u.causticColor.value.copy(look.caustic).multiplyScalar(p);
        u.lightOffset.value.set(-lightX * 16, -22);
    }

    dispose() {
        this.geometry.dispose();
        this.material.dispose();
        this.finish.dispose();
        this.shadowGeometry.dispose();
        this.shadowMaterial.dispose();
    }
}
