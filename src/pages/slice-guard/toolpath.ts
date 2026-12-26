// A toolpath is every line of plastic the nozzle lays down, in printing order.
// Units are millimetres, with x and y centred on the bed.
export interface Toolpath {
    layers: number;
    layerHeight: number;
    /** Width of one line of plastic. */
    bead: number;
    /** x1, y1, x2, y2 for each line. */
    lines: Float32Array;
    /** Index of the first line in each layer, plus one final entry for the total. */
    starts: Uint32Array;
}

const pack = (layers: number[][], layerHeight: number, bead: number): Toolpath => {
    const starts = new Uint32Array(layers.length + 1);
    layers.forEach((l, i) => { starts[i + 1] = starts[i] + l.length / 4; });
    const lines = new Float32Array(starts[layers.length] * 4);
    layers.forEach((l, i) => lines.set(l, starts[i] * 4));
    return { layers: layers.length, layerHeight, bead, lines, starts };
};

// Real G-code from slice-guard/backend/tests/slices/benchy_sliced.3mf, with
// gap filling dropped and near-straight runs merged. Stored as 16-bit
// hundredths of a millimetre: layer count, then per layer the number of
// paths, then per path its kind, its point count and its points.
export async function loadBenchy(): Promise<Toolpath> {
    const response = await fetch('/slice-guard/benchy.bin');
    if (!response.ok) throw new Error(`Toolpath missing: ${response.status}`);
    const data = new Int16Array(await response.arrayBuffer());
    let at = 0;
    const layers: number[][] = [];
    const count = data[at++];
    for (let l = 0; l < count; l++) {
        const out: number[] = [];
        for (let paths = data[at++]; paths > 0; paths--) {
            at++; // kind, unused here
            const points = data[at++];
            for (let i = 0; i < points - 1; i++) {
                const p = at + i * 2;
                out.push(data[p] / 100, data[p + 1] / 100, data[p + 2] / 100, data[p + 3] / 100);
            }
            at += points * 2;
        }
        layers.push(out);
    }
    return pack(layers, 0.2, 0.46);
}

/** Distance from the middle at an angle and height. Zero leaves a gap. */
type Outline = (angle: number, z: number) => number;

// Slices a simple solid: `rings` of outline, walked round once per layer.
const slice = (height: number, steps: number, rings: (z: number) => Outline[]) => {
    const layerHeight = 0.6;
    const layers: number[][] = [];
    for (let i = 0; i < height / layerHeight; i++) {
        const z = i * layerHeight;
        const out: number[] = [];
        for (const radius of rings(z)) {
            for (let s = 0; s < steps; s++) {
                const a = (s / steps) * Math.PI * 2;
                const b = ((s + 1) / steps) * Math.PI * 2;
                const ra = radius(a, z);
                const rb = radius(b, z);
                if (!ra || !rb) continue; // an opening
                out.push(Math.cos(a) * ra, Math.sin(a) * ra, Math.cos(b) * rb, Math.sin(b) * rb);
            }
        }
        layers.push(out);
    }
    return pack(layers, layerHeight, 1.2);
};

const solid = (outline: Outline, from: number, to: number, gap = 1.1): Outline[] =>
    Array.from({ length: Math.ceil((to - from) / gap) }, (_, i) => (a, z) => outline(a, z) - from - i * gap);

export const planter = () => {
    const outline: Outline = (a, z) => 17 + z * 0.17 + 2.6 * Math.cos(6 * a + z * 0.055);
    return slice(40, 96, (z) => (z < 2 ? solid(outline, 0, 16) : solid(outline, 0, 2.4)));
};

export const gear = () => {
    const tooth: Outline = (a) => 24 + 3.4 * Math.max(-1, Math.min(1, Math.cos(14 * a) * 2.6));
    const hub: Outline = () => 11;
    const spokes = (a: number) => (Math.cos(5 * a) > 0.55 ? 1 : 0);
    return slice(12, 168, () => [
        ...solid(tooth, 0, 7),
        ...solid(hub, 0, 6),
        ...Array.from({ length: 9 }, (_, i): Outline => (a) => (spokes(a) ? 11 + i * 1.05 : 11)),
    ]);
};

export const helmet = () => {
    const shell: Outline = (_, z) => (z < 14 ? 25 : Math.max(0.6, Math.sqrt(Math.max(0, 25 ** 2 - (z - 14) ** 2))));
    const visor = (a: number, z: number) => z > 9 && z < 20 && Math.sin(a) < -0.35;
    return slice(38.5, 120, () => solid(shell, 0, 2.2).map((ring): Outline => (a, z) => (visor(a, z) ? 0 : ring(a, z))));
};
