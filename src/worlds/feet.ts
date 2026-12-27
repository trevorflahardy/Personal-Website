import { clamp01, lerp, ramp } from "./ease";

// Footwork. A planted foot stays exactly where it is until the body has moved
// on, then steps to where the body is about to be. Shuffles, runs, lunges and
// small corrections all come out of that one rule, and nobody slides.
//
// Positions are on the floor, in the player's own directions: x to their left
// and z ahead, towards the net.

export interface Spot {
    x: number;
    z: number;
}

interface Foot {
    /** 1 is the left foot and -1 the right. */
    sign: 1 | -1;
    at: Spot;
    from: Spot;
    /** 1 while planted, and less on its way to the next place. */
    step: number;
    time: number;
    heading: number;
    lift: number;
    /** Toes down is positive. */
    pitch: number;
}

export interface Ground {
    now: number;
    dt: number;
    /** Where the body is, or will be, at a moment. */
    body: (time: number) => Spot;
    /** Which way the hips point. 0 is the net. */
    heading: number;
    wide: number;
    stagger: number;
    /** 0 is a shuffle and 1 a full run. */
    run: number;
}

const foot = (sign: 1 | -1): Foot => ({ sign, at: { x: sign * 0.2, z: 0 }, from: { x: 0, z: 0 }, step: 1, time: 0.25, heading: 0, lift: 0, pitch: 0 });

export class Feet {
    readonly left = foot(1);
    readonly right = foot(-1);
    private latest: Foot = this.right;
    private set = false;

    /** Puts both feet down where they belong, on the next update. */
    reset() {
        this.set = false;
    }

    /** The place for a foot at a moment, half a stride ahead of the body. */
    private aim(foot: Foot, ground: Ground, time: number): Spot {
        const { body, heading, wide, stagger } = ground;
        const here = body(time);
        const next = body(time + 0.03);
        const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
        const [x, z] = [foot.sign * wide, foot.sign * stagger];
        const half = foot.time * 0.55;
        return {
            x: here.x + x * cos + z * sin + ((next.x - here.x) / 0.03) * half,
            z: here.z - x * sin + z * cos + ((next.z - here.z) / 0.03) * half,
        };
    }

    update(ground: Ground) {
        const { now, dt, run, heading } = ground;
        const { left, right } = this;
        const pair = [left, right];
        if (!this.set || dt <= 0) {
            this.set = true;
            for (const one of pair) {
                one.at = this.aim(one, ground, now);
                one.heading = heading;
                one.step = 1;
                one.lift = one.pitch = 0;
            }
            return;
        }
        const [a, b] = [ground.body(now), ground.body(now + 0.03)];
        const speed = Math.hypot(b.x - a.x, b.z - a.z) / 0.03;
        const pace = clamp01(speed / 3);

        // Who should step next?
        let best: Foot | null = null;
        let most = lerp(0.07, 0.2, clamp01(speed / 1.2));
        for (const one of pair) {
            if (one.step < 1) continue;
            const other = one === left ? right : left;
            // In a run the next foot leaves before the last one lands.
            if (other.step < lerp(1, 0.72, run)) continue;
            one.time = lerp(0.27, 0.19, pace);
            const goal = this.aim(one, ground, now + one.time);
            const off = Math.hypot(goal.x - one.at.x, goal.z - one.at.z) + Math.abs(one.heading - heading) * 0.12;
            const score = off * (one === this.latest ? 0.55 : 1);
            if (score > most) {
                most = score;
                best = one;
            }
        }
        if (best) {
            best.step = 0;
            best.from = { ...best.at };
            this.latest = best;
        }

        for (const one of pair) {
            if (one.step >= 1) {
                one.lift = one.pitch = 0;
                continue;
            }
            one.step = Math.min(1, one.step + dt / one.time);
            const u = one.step;
            const goal = this.aim(one, ground, now + (1 - u) * one.time);
            const way = ramp(u, 0, 1);
            one.at.x = lerp(one.from.x, goal.x, way);
            one.at.z = lerp(one.from.z, goal.z, way);
            one.heading = lerp(one.heading, heading, u);
            const length = clamp01(Math.hypot(goal.x - one.from.x, goal.z - one.from.z) / 0.5);
            // A runner's heel kicks up behind, then the toes come up to land.
            const kick = Math.sin(Math.PI * clamp01(u / 0.78));
            one.lift = Math.sin(Math.PI * u) * lerp(0.03, 0.1, length) + kick * run * 0.2 * length;
            one.pitch = kick * lerp(0.25, 1.15, run) * length - ramp(u, 0.72, 0.95) * (1 - ramp(u, 0.95, 1)) * 0.35 * run;
        }
    }

    /** How far through its stride the pair is: 1 with the left foot well ahead. */
    lead(heading: number) {
        const { left, right } = this;
        const [x, z] = [left.at.x - right.at.x, left.at.z - right.at.z];
        return Math.max(-1, Math.min(1, (x * Math.sin(heading) + z * Math.cos(heading)) / 0.6));
    }

    /** 1 at the top of a stride. */
    get bounce() {
        const rise = ({ step }: Foot) => (step < 1 ? Math.sin(Math.PI * step) : 0);
        return Math.max(rise(this.left), rise(this.right));
    }
}
