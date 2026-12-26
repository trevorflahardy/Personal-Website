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
