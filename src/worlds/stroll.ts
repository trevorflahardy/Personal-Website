import { Euler, Vector3 } from "three";
import { clamp01, lerp, sample } from "./ease";
import { Feet } from "./feet";
import { STANDING_HIPS, type Person } from "./rig";

/** Where someone is, in their world's metres, and which way they face. */
export type Route = readonly (readonly [t: number, x: number, z: number, facing: number])[];
/** What the hands do on the way, from the feet: left, up, ahead. `hold` is 0 while they swing. */
export type Hands = readonly (readonly [t: number, hold: number, lx: number, ly: number, lz: number, rx: number, ry: number, rz: number])[];

/** How a body stands when it is not walking. The walk is mixed with it. */
export interface Rest {
    hips: Vector3;
    lean: number;
    nod: number;
    left: Vector3;
    right: Vector3;
}

/** Walks a person along a route to do a job, and brings them back. */
export class Stroll {
    private readonly feet = new Feet();

    constructor(private readonly person: Person) {}

    start() {
        this.feet.reset();
    }

    /**
     * Poses the person at `t` seconds. `away` is 0 at rest and 1 on the way, and
     * `bend` is how far they stoop.
     */
    pose(route: Route, hands: Hands, t: number, dt: number, away: number, bend: number, rest: Rest) {
        const { person, feet } = this;
        const at = (time: number) => ({ x: sample(route, 1, time, true), z: sample(route, 2, time, true) });
        const { x, z } = at(t);
        const facing = sample(route, 3, t, true);
        const next = at(t + 0.05);
        const pace = clamp01(Math.hypot(next.x - x, next.z - z) / 0.05 / 1.2);
        person.root.position.x = x;
        person.root.position.z = z;
        person.root.rotation.y = facing;

        feet.update({ now: t, dt, body: at, heading: facing, wide: lerp(0.13, 0.08, pace), stagger: 0, run: pace * 0.22 });
        const lead = feet.lead(facing);

        const sink = bend * 0.34;
        hips.set(0, STANDING_HIPS - 0.02 - sink + feet.bounce * 0.025 * pace, -bend * 0.16);
        person.hips.position.lerpVectors(rest.hips, hips, away);
        person.hips.rotation.y = -lead * 0.12 * pace * away;
        person.torso.rotation.set(lerp(rest.lean, 0.05 + pace * 0.05 + bend * 0.75, away), lead * 0.2 * pace * away, 0);
        person.head.rotation.set(lerp(rest.nod, 0.12 * (1 - pace) - bend * 0.3, away), 0, 0);

        for (const [name, foot] of [["l", feet.left], ["r", feet.right]] as const) {
            spot.set(foot.at.x - x, 0, foot.at.z - z).applyEuler(turn.set(0, -facing, 0));
            const { y, z: ahead } = person.hips.position;
            const flat = Math.hypot(spot.x - foot.sign * 0.095, spot.z - ahead);
            const heel = Math.min(0.2, Math.max(0, y - 0.08 - Math.sqrt(Math.max(0, 0.86 ** 2 - Math.min(flat, 0.85) ** 2))));
            person.plant(name, spot.x, spot.z, Math.max(foot.lift, heel), foot.heading - facing, Math.max(foot.pitch, Math.min(heel * 4.5, 0.9)));
        }

        const hold = sample(hands, 1, t, true);
        for (const [name, first, swing, still] of [["l", 2, -lead, rest.left], ["r", 5, lead, rest.right]] as const) {
            const sign = name === "l" ? 1 : -1;
            hand.set(sign * 0.29, 0.82 + Math.abs(swing) * 0.05, 0.08 + swing * 0.26 * pace);
            busy.set(sample(hands, first, t, true), sample(hands, first + 1, t, true), sample(hands, first + 2, t, true));
            hand.lerp(busy, hold);
            person.reach(name, spot.lerpVectors(still, hand, away));
        }
    }
}

const hips = new Vector3();
const spot = new Vector3();
const hand = new Vector3();
const busy = new Vector3();
const turn = new Euler();
