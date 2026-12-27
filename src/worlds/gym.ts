import { Vector3, type Group, type Object3D } from "three";
import { approach, lerp, ramp } from "./ease";
import { Puffs } from "./puffs";
import { Person, STANDING_HIPS } from "./rig";
import { Stroll, type Hands, type Route } from "./stroll";
import { World, type Moment } from "./world";

const BAR_FLOOR = 0.285;
const BAR_TOP = 0.96;
/** Height of the lifting platform, and half its width. */
const PLATFORM = 0.05;
const PLATFORM_HALF = 1.5;
/** Where the plates that Trev fetches go on the bar, from its middle. */
const SLEEVE = [0.944, 1.003];
/** The bar's place, along the depth of the room. */
const BAR_Z = 0.75;

// Trev's errands. They walk round the ends of the bar, never through it.
const TO_CHALK: Route = [
    [0, 0, 0.62, 0],
    [0.8, 0, 0.62, 0],
    [1.5, 0.3, 0.1, 1.2],
    [2.5, 1.45, 0.15, 1.2],
    [3.2, 2, 0.72, 0],
    [6, 2, 0.72, 0],
    [6.8, 1.45, 0.15, -1.3],
    [7.8, 0.3, 0.1, -1.2],
    [8.5, 0, 0.62, 0],
    [9.1, 0, 0.62, 0],
];
const CLAPS = [4.86, 5.24];
const CHALKING: Hands = [
    [3, 0, 0.2, 0.9, 0.3, -0.2, 0.9, 0.3],
    [3.4, 1, 0.09, 0.82, 0.5, -0.09, 0.82, 0.5],
    [3.62, 1, 0.03, 0.8, 0.54, -0.05, 0.83, 0.46],
    [3.84, 1, 0.05, 0.83, 0.46, -0.03, 0.8, 0.54],
    [4.06, 1, 0.03, 0.8, 0.54, -0.05, 0.83, 0.46],
    [4.4, 1, 0.12, 1.14, 0.42, -0.12, 1.14, 0.42],
    [4.68, 1, 0.24, 1.22, 0.42, -0.24, 1.22, 0.42],
    [CLAPS[0], 1, 0.045, 1.24, 0.44, -0.045, 1.24, 0.44],
    [5.05, 1, 0.24, 1.24, 0.42, -0.24, 1.24, 0.42],
    [CLAPS[1], 1, 0.045, 1.26, 0.44, -0.045, 1.26, 0.44],
    [5.5, 1, 0.22, 1.1, 0.36, -0.22, 1.1, 0.36],
    [5.9, 0, 0.29, 0.82, 0.08, -0.29, 0.82, 0.08],
];
/** To the plate tree for a pair, then one goes on each end of the bar. */
const TO_PLATES: Route = [
    [0, 0, 0.62, 0],
    [0.7, 0, 0.62, 0],
    [1.3, -0.3, 0.12, -1.2],
    [2.3, -1.1, -0.84, -2.7],
    [2.6, -1.15, -0.88, -3.1],
    [3.3, -1.15, -0.88, -3.1],
    [4.2, -1.72, -0.05, -0.4],
    [4.8, -1.6, 0.75, 1.57],
    [5.7, -1.6, 0.75, 1.57],
    [6.3, -1.5, 0.1, 1.9],
    [7.9, 1.4, 0.1, 1.2],
    [8.5, 1.6, 0.75, -1.57],
    [9.4, 1.6, 0.75, -1.57],
    [10, 1.35, 0.12, -2],
    [11, 0.3, 0.1, -1.2],
    [11.6, 0, 0.62, 0],
    [12.2, 0, 0.62, 0],
];
const CARRY = [0.3, 0.74, 0.08, -0.3, 0.74, 0.08] as const;
const LIFTING: Hands = [
    [2.3, 0, 0.16, 0.9, 0.4, -0.16, 0.9, 0.4],
    [2.8, 1, 0.16, 0.95, 0.5, -0.16, 0.95, 0.5],
    [3.4, 1, ...CARRY],
    [4.6, 1, ...CARRY],
    // The right hand's plate goes on first, then the left's.
    [5, 1, 0.3, 0.7, 0.06, -0.06, 0.48, 0.36],
    [5.4, 1, 0.3, 0.7, 0.06, -0.06, 0.48, 0.62],
    [5.9, 1, ...CARRY],
    [8.3, 1, ...CARRY],
    [8.7, 1, 0.06, 0.48, 0.36, -0.3, 0.7, 0.06],
    [9.1, 1, 0.06, 0.48, 0.62, -0.3, 0.7, 0.06],
    [9.6, 0, 0.29, 0.82, 0.08, -0.29, 0.82, 0.08],
];

const ERRANDS = {
    "Chalk up": { route: TO_CHALK, hands: CHALKING, end: 9.1 },
    "One more plate": { route: TO_PLATES, hands: LIFTING, end: 12.2 },
} as const;
type Errand = keyof typeof ERRANDS;

/** Plates slide on as you scroll, then the bar goes up. Hold to lift it. */
export class Gym extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-1.6, 3.2, 0.8), new Vector3(1.8, 3.2, 0.8)];
    readonly lampPower = 0.8;
    protected readonly title = "The gym";
    protected readonly titleAt: [number, number, number] = [0.4, 5.3, -1.2];
    protected readonly callouts = [
        { text: "One more plate", part: "plate_3_r", at: [0, 0.1, 0.05], float: [1.8, 3.5, -0.4], from: -0.08 },
        { text: "Chalk up", part: "chalk", at: [0, 0.72, 0.1], float: [4.0, 2.0, 1.6], from: -0.1 },
    ] as World["callouts"];
    protected readonly pastimes = ["rep", "Chalk up", "rep", "One more plate"];

    private readonly bar = this.part("bar");
    private readonly plates: { node: Object3D; x: number; side: number; order: number }[] = [];
    /** Pairs that Trev has fetched or can fetch: the left end's, then the right's. */
    private readonly spares: [Object3D, Object3D][] = [];
    private readonly trev: Person;
    private readonly stroll: Stroll;
    private readonly chalk = new Puffs(36, 0xf7f5f0);
    private readonly rest = { hips: new Vector3(), lean: 0, nod: 0, left: new Vector3(), right: new Vector3() };
    private lift = 0;
    private seen = 0;
    private rep = 0;
    private loaded = 0;
    private errand: Errand | null = null;
    private clock = 0;

    constructor(model: Group) {
        super(model);
        this.trev = new Person(model, "trev");
        this.stroll = new Stroll(this.trev);
        for (let i = 0; i < 4; i++) {
            for (const [side, sign] of [["l", -1], ["r", 1]] as const) {
                const node = this.part(`plate_${i}_${side}`);
                this.plates.push({ node, x: node.position.x, side: sign, order: i });
            }
        }
        // The spares are more of the blue ones, which hang on the plate tree.
        for (let i = 0; i < SLEEVE.length; i++) {
            const pair = (["l", "r"] as const).map((side) => {
                const node = this.part(`plate_1_${side}`).clone();
                node.name = `spare_${i}_${side}`;
                node.scale.setScalar(0.001);
                this.bar.add(node);
                return node;
            });
            this.spares.push(pair as [Object3D, Object3D]);
        }
        this.chalk.group.name = "chalk_dust";
        model.add(this.chalk.group);
    }

    protected get busy() {
        return this.errand !== null || this.rep > 0;
    }

    protected act({ w, time, dt, hold, presses }: Moment) {
        for (const { node, x, side, order } of this.plates) {
            const on = ramp(w, -0.2 + order * 0.035, -0.15 + order * 0.035);
            node.position.x = x + side * (1 - on) * 1.1;
            node.scale.setScalar(Math.max(ramp(on, 0, 0.25), 0.001));
        }

        // A press does one full rep, and a hold keeps the bar up.
        const wanted = this.request();
        if (presses !== this.seen || wanted === "rep") {
            this.seen = presses;
            this.rep = 0.9;
        }
        if (wanted && wanted in ERRANDS && !this.errand) this.begin(wanted as Errand);
        if (this.errand) this.carryOn(w, dt, hold);
        else this.rep = Math.max(0, this.rep - dt);

        const scrolled = ramp(w, -0.05, 0) * (1 - ramp(w, 0.06, 0.14));
        const up = !this.errand && (hold || this.rep > 0);
        const target = up ? 1 : this.errand ? 0 : scrolled * 0.42;
        this.lift = approach(this.lift, target, up ? 3.2 : 5, dt);
        const lift = this.lift;
        const strain = up ? Math.sin(time * 34) * 0.004 * (1 - Math.abs(lift * 2 - 1)) : 0;

        this.bar.position.y = lerp(BAR_FLOOR, BAR_TOP, lift) + strain;
        const { trev, rest } = this;
        const down = 1 - lift;
        const breath = Math.sin(time * 2) * 0.006;
        rest.hips.set(0, lerp(STANDING_HIPS - 0.02, 0.56, down) + strain, lerp(0, -0.26, down));
        rest.lean = lerp(-0.04, 0.82, down) + breath;
        rest.nod = lerp(0, -0.6, down) - breath;
        const y = this.bar.position.y - PLATFORM;
        rest.left.set(0.33, y, BAR_Z - 0.62);
        rest.right.set(-0.33, y, BAR_Z - 0.62);

        const errand = ERRANDS[this.errand ?? "Chalk up"];
        const t = this.errand ? this.clock : 0;
        // First they let go of the bar and stand up. At the end they take it again.
        const away = ramp(t, 0.3, 0.85) * (1 - ramp(t, errand.end - 0.6, errand.end - 0.05));
        this.stroll.pose(errand.route, errand.hands, t, dt, away, this.errand ? this.stoop(t) : 0, rest);
        const off = Math.abs(trev.root.position.x);
        trev.root.position.y = PLATFORM * (1 - ramp(off, PLATFORM_HALF - 0.1, PLATFORM_HALF + 0.15));
        this.load(t, dt);
        this.chalk.update(dt);
        return Math.abs(target - lift) > 0.002 || up || this.errand !== null;
    }

    private begin(errand: Errand) {
        this.errand = errand;
        this.clock = 0;
        this.stroll.start();
        if (errand === "One more plate") {
            if (this.loaded === this.spares.length) this.loaded = 0;
            this.loaded++;
        }
    }

    private carryOn(w: number, dt: number, hold: boolean) {
        const before = this.clock;
        // Nobody has to wait for the bar: they hurry back to it.
        this.clock += dt * (hold || this.rep > 0 ? 3 : 1);
        if (this.errand === "Chalk up") {
            for (const clap of CLAPS) {
                if (before < clap && this.clock >= clap) {
                    this.trev.root.localToWorld(dust.set(0, 1.25, 0.46));
                    this.model.worldToLocal(dust);
                    this.chalk.burst(dust, 18);
                }
            }
        }
        if (this.clock < ERRANDS[this.errand!].end && Math.abs(w) < 0.3) return;
        // Then they show that it was worth the trip.
        if (Math.abs(w) < 0.3) this.rep = 1.1;
        this.errand = null;
        this.stroll.start();
    }

    /** How far they bend down, to the bowl or to the ends of the bar. */
    private stoop(t: number) {
        const bump = (from: number, to: number) => ramp(t, from, from + 0.4) * (1 - ramp(t, to - 0.4, to));
        return this.errand === "Chalk up" ? bump(3.1, 4.5) * 0.3 : bump(2.4, 3.4) * 0.12 + bump(4.6, 5.9) * 0.85 + bump(8.3, 9.6) * 0.85;
    }

    /** Puts every spare plate on the bar, in a hand, or out of sight. */
    private load(t: number, dt: number) {
        const fetching = this.errand === "One more plate";
        for (const [i, pair] of this.spares.entries()) {
            const carried = fetching && i === this.loaded - 1;
            for (const [end, node] of pair.entries()) {
                const sign = end ? 1 : -1;
                const x = sign * SLEEVE[i];
                if (!carried) {
                    const on = i < this.loaded ? 1 : 0;
                    node.position.set(x, 0, 0);
                    node.rotation.y = 0;
                    node.scale.setScalar(Math.max(approach(node.scale.x, on, 8, dt), 0.001));
                    continue;
                }
                // One in each hand, until it is that end's turn.
                const { root } = this.trev;
                const start = end ? 8.45 : 4.75;
                const placing = ramp(t, start, start + 0.35);
                const slid = ramp(t, start + 0.3, start + 0.65);
                inHand.set(end ? 0.33 : -0.33, 0.72 - 0.17, 0.08);
                root.localToWorld(inHand);
                this.bar.worldToLocal(inHand);
                lined.set(x + sign * 0.3 * (1 - slid), 0, 0);
                node.position.lerpVectors(inHand, lined, placing);
                node.rotation.y = root.rotation.y * (1 - placing);
                node.scale.setScalar(Math.max(ramp(t, 2.8, 3.1), 0.001));
            }
        }
    }

    dispose() {
        this.chalk.dispose();
        super.dispose();
    }
}

const dust = new Vector3();
const inHand = new Vector3();
const lined = new Vector3();
