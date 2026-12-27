export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `from`, 1 after `to`, and a soft S between them. */
export const ramp = (x: number, from: number, to: number) => {
    const t = clamp01((x - from) / (to - from));
    return t * t * (3 - 2 * t);
};
/** Like `ramp`, but it overshoots a little and settles. */
export const pop = (x: number, from: number, to: number) => {
    const t = clamp01((x - from) / (to - from)) - 1;
    return 1 + 2.4 * t * t * t + 1.4 * t * t;
};
/** Moves `value` toward `target` at the same speed on any frame rate. */
export const approach = (value: number, target: number, rate: number, dt: number) =>
    value + (target - value) * (1 - Math.exp(-dt * rate));

type Keys = readonly (readonly number[])[];

/**
 * A smooth curve through one column of a table of keys, held at both ends. The
 * first column is time. With `still`, equal keys in a row really stand still.
 */
export function sample(keys: Keys, column: number, t: number, still = false) {
    const last = keys.length - 1;
    if (t <= keys[0][0]) return keys[0][column];
    if (t >= keys[last][0]) return keys[last][column];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const slope = (n: number) => {
        if (n === 0 || n === last) return 0;
        const [before, here, after] = [keys[n - 1][column], keys[n][column], keys[n + 1][column]];
        if (still && (here - before) * (after - here) <= 0) return 0;
        return (after - before) / (keys[n + 1][0] - keys[n - 1][0]);
    };
    const span = keys[i + 1][0] - keys[i][0];
    const u = (t - keys[i][0]) / span;
    const uu = u * u;
    const uuu = uu * u;
    return (
        keys[i][column] * (2 * uuu - 3 * uu + 1) +
        slope(i) * span * (uuu - 2 * uu + u) +
        keys[i + 1][column] * (3 * uu - 2 * uuu) +
        slope(i + 1) * span * (uuu - uu)
    );
}
