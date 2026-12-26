// The map on the table, shared by the site and tools/table-worlds/town.mjs, so
// it must stay plain data and maths. Units are metres in town: x runs along the
// table, +z points at the visitor, and the middle of the map is the origin.

export type Point = [x: number, z: number];

/** The board is a rounded rectangle, this far from the middle to each edge. */
export const LAND = { x: 52, z: 32, corner: 13 };
/** Tabletop to street level. */
export const DEPTH = 1.9;

/** The three stops. `turn` is the way each one faces, and the visitor with it. */
export const PLACES = {
    garage: { x: -34, z: -8, turn: 0.52 },
    gym: { x: 0, z: 8.6, turn: 0 },
    court: { x: 34, z: 4.5, turn: -0.56 },
};
export const PLOT_LIFT = 0.2;

/** The road that cars drive: Main Street in front, a lane of homes behind. */
export const ROAD: Point[] = [
    [-15, 17.2], [-5, 17.4], [5, 17.4], [14, 17], [20.5, 13], [22, 4], [18.5, -7],
    [9, -14], [-3, -14.6], [-14, -13], [-20.5, -5.5], [-20.8, 5], [-20, 13],
];
/** A dirt track from the road, over the creek and past the garage. */
export const TRACK: Point[] = [[-20.6, 6], [-25, 5.4], [-30, 3.4], [-36, 4.6], [-43, 9], [-51.4, 11]];
/** A sandy path from the road to the court and the beach. */
export const PATH: Point[] = [[21.8, 6], [25, 9.5], [29.5, 10.8], [34, 10.4], [39, 7.5], [42.5, 3], [45, -1.5]];
export const CREEK: Point[] = [[-20, -32], [-23.5, -24], [-24, -15], [-26.4, -4], [-25.4, 5], [-28, 15], [-26.5, 24], [-29, 32]];
/** Land is on the right of this line and the sea is on its left. */
export const SHORE: Point[] = [[8, -33], [14, -26.5], [23, -21.5], [32, -16.5], [40, -11], [46, -4], [49.5, 3], [53, 9]];

/** A smooth line through points, measured in metres along its length. */
export class Way {
    readonly length: number;
    private readonly points: Point[] = [];
    private readonly marks: number[] = [0];
    private readonly closed: boolean;

    constructor(through: Point[], closed = false) {
        this.closed = closed;
        const n = through.length;
        const at = (i: number) => (closed ? through[(i + n) % n] : through[Math.min(n - 1, Math.max(0, i))]);
        const spans = closed ? n : n - 1;
        for (let i = 0; i < spans; i++) {
            const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            for (let k = 0; k < 16; k++) this.points.push(curve(a, b, c, d, k / 16));
        }
        this.points.push(at(spans));
        for (let i = 1; i < this.points.length; i++) {
            const [p, q] = [this.points[i - 1], this.points[i]];
            this.marks.push(this.marks[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
        }
        this.length = this.marks[this.marks.length - 1];
    }

    /** A place `offset` metres to the right of the line, and the way it heads. */
    at(distance: number, offset = 0): { x: number; z: number; heading: number } {
        const { points, marks, length } = this;
        const d = this.closed ? ((distance % length) + length) % length : Math.min(length, Math.max(0, distance));
        let low = 0;
        let high = marks.length - 1;
        while (high - low > 1) {
            const middle = (low + high) >> 1;
            if (marks[middle] <= d) low = middle;
            else high = middle;
        }
        const t = (d - marks[low]) / (marks[high] - marks[low]);
        const [x, z] = [0, 1].map((k) => points[low][k] + (points[high][k] - points[low][k]) * t);
        // Blend the direction across the joints, so nothing turns in steps.
        const from = this.direction(low);
        const to = this.direction(low + 1);
        const dx = from[0] + (to[0] - from[0]) * t;
        const dz = from[1] + (to[1] - from[1]) * t;
        const size = Math.hypot(dx, dz);
        return { x: x - (dz / size) * offset, z: z + (dx / size) * offset, heading: Math.atan2(dx, dz) };
    }

    private direction(i: number): Point {
        const { points, closed } = this;
        const n = points.length - 1;
        const before = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
        const after = closed ? points[(i + 1) % n] : points[Math.min(n, i + 1)];
        const [dx, dz] = [after[0] - before[0], after[1] - before[1]];
        const size = Math.hypot(dx, dz) || 1;
        return [dx / size, dz / size];
    }

    /** Metres to the nearest part of the line, positive on its right. */
    distance(x: number, z: number) {
        let best = Infinity;
        let side = 1;
        for (let i = 1; i < this.points.length; i++) {
            const [ax, az] = this.points[i - 1];
            const [dx, dz] = [this.points[i][0] - ax, this.points[i][1] - az];
            const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
            const away = Math.hypot(x - ax - dx * t, z - az - dz * t);
            if (away >= best) continue;
            best = away;
            side = dx * (z - az) - dz * (x - ax) >= 0 ? 1 : -1;
        }
        return best * side;
    }
}

function curve(a: Point, b: Point, c: Point, d: Point, t: number): Point {
    const mix = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return [mix(0), mix(1)];
}

/** Turns a point in a stop's own metres into one on the map. */
export function onPlot(place: keyof typeof PLACES, x: number, z: number): Point {
    const { x: px, z: pz, turn } = PLACES[place];
    return [px + x * Math.cos(turn) + z * Math.sin(turn), pz - x * Math.sin(turn) + z * Math.cos(turn)];
}
