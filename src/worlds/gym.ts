import { Vector3, type Group, type Object3D } from "three";
import { approach, lerp, ramp } from "./ease";
import { Person, STANDING_HIPS } from "./rig";
import { World, type Moment } from "./world";

const BAR_FLOOR = 0.285;
const BAR_TOP = 0.96;

/** Plates slide on as you scroll, then the bar goes up. Hold to lift it. */
export class Gym extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-1.6, 3.2, 0.8), new Vector3(1.8, 3.2, 0.8)];
    readonly lampPower = 0.8;
    protected readonly title = "The gym";
    protected readonly titleAt: [number, number, number] = [-1.35, 3.05, -1.6];
    protected readonly callouts = [
        { text: "One more plate", part: "plate_3_r", at: [0, 0.1, 0.05], float: [1.6, 3.15, -0.2], from: -0.08 },
        { text: "Chalk up", part: "chalk", at: [0, 0.72, 0.1], float: [3.2, 1.35, 1.7], from: -0.1 },
    ] as World["callouts"];

    private readonly bar = this.part("bar");
    private readonly plates: { node: Object3D; x: number; side: number; order: number }[] = [];
    private readonly trev: Person;
    private readonly hand = new Vector3();
    private lift = 0;
    private seen = 0;
    private rep = 0;

    constructor(model: Group) {
        super(model);
        this.trev = new Person(model, "trev");
        for (let i = 0; i < 4; i++) {
            for (const [side, sign] of [["l", -1], ["r", 1]] as const) {
                const node = this.part(`plate_${i}_${side}`);
                this.plates.push({ node, x: node.position.x, side: sign, order: i });
            }
        }
    }

    protected act({ w, time, dt, hold, presses }: Moment) {
        for (const { node, x, side, order } of this.plates) {
            const on = ramp(w, -0.2 + order * 0.035, -0.15 + order * 0.035);
            node.position.x = x + side * (1 - on) * 1.1;
            node.scale.setScalar(Math.max(ramp(on, 0, 0.25), 0.001));
        }

        // A press does one full rep, and a hold keeps the bar up.
        if (presses !== this.seen) {
            this.seen = presses;
            this.rep = 0.9;
        }
        this.rep = Math.max(0, this.rep - dt);
        const scrolled = ramp(w, -0.05, 0) * (1 - ramp(w, 0.06, 0.14));
        const up = hold || this.rep > 0;
        const target = up ? 1 : scrolled * 0.42;
        this.lift = approach(this.lift, target, up ? 3.2 : 5, dt);
        const lift = this.lift;
        const strain = up ? Math.sin(time * 34) * 0.004 * (1 - Math.abs(lift * 2 - 1)) : 0;

        this.bar.position.y = lerp(BAR_FLOOR, BAR_TOP, lift) + strain;
        const trev = this.trev;
        const down = 1 - lift;
        trev.hips.position.set(0, lerp(STANDING_HIPS - 0.02, 0.56, down) + strain, lerp(0, -0.26, down));
        trev.torso.rotation.x = lerp(-0.04, 0.82, down);
        trev.head.rotation.x = lerp(0, -0.6, down);
        trev.plant("l", 0.13, 0);
        trev.plant("r", -0.13, 0);
        const y = this.bar.position.y - trev.root.position.y;
        const z = this.bar.position.z - trev.root.position.z;
        trev.reach("l", this.hand.set(0.33, y, z));
        trev.reach("r", this.hand.set(-0.33, y, z));
        return Math.abs(target - lift) > 0.002 || up;
    }
}
