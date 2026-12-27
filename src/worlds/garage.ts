import { BoxGeometry, Mesh, MeshStandardMaterial, TorusGeometry, Vector3, type Group } from "three";
import { approach, lerp, ramp } from "./ease";
import { Person, STANDING_HIPS } from "./rig";
import { Stroll, type Hands, type Route } from "./stroll";
import { World, type Moment } from "./world";

const BOOM = 1.46;
const BOOM_LOW = -0.17;
const BOOM_HIGH = 0.44;
/** Distance from the engine's pivot up to the ring the hoist holds. */
const ENGINE_RING = 0.75;

/** To the tool chest for a wrench, and back to the engine with it. */
const TO_CHEST: Route = [
    [0, 2.1, 1.15, -1.08],
    [0.2, 2.1, 1.15, -1.08],
    [0.9, 2.3, 1.05, 1.5],
    [2.1, 3.8, -0.1, 2.7],
    [2.4, 3.9, -0.16, 3.14],
    [3.7, 3.9, -0.16, 3.14],
    [4.4, 3.5, 0.2, 4.9],
    [5.6, 2.15, 1.12, 5.2],
    [5.8, 2.1, 1.15, 5.2],
    [9, 2.1, 1.15, 5.2],
];
const FETCHING: Hands = [
    [2.2, 0, 0.2, 0.95, 0.3, -0.2, 0.95, 0.3],
    [2.6, 1, 0.16, 0.98, 0.46, -0.16, 0.98, 0.46],
    [2.9, 1, 0.1, 0.94, 0.5, -0.2, 0.92, 0.5],
    [3.2, 1, 0.2, 0.96, 0.44, -0.08, 0.94, 0.5],
    [3.6, 1, 0.26, 0.9, 0.2, -0.24, 1.28, 0.34],
    [4.2, 0.4, 0.29, 0.82, 0.08, -0.28, 0.95, 0.2],
    [5.5, 0.4, 0.29, 0.82, 0.08, -0.28, 0.95, 0.2],
    [6, 1, 0.12, 1.3, 0.44, -0.16, 1.5, 0.48],
    [8, 1, 0.12, 1.3, 0.44, -0.16, 1.5, 0.48],
    [8.5, 1, 0.3, 0.95, 0.12, -0.26, 0.86, -0.06],
    [9, 1, 0.3, 0.95, 0.12, -0.26, 0.86, -0.06],
];
const FETCHED = 9;
/** Seconds to put the engine back in, run it, and take it out again. */
const TEST_RUN = 5.6;

/** The hood opens and the hoist lifts the engine out. Press to rev it. */
export class Garage extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-1.2, 2.0, -1.1), new Vector3(2.0, 2.0, -1.1)];
    protected readonly title = "Cars";
    protected readonly titleAt: [number, number, number] = [0.2, 5.3, -1.2];
    protected readonly pastimes = ["rev", "Tools", "rev", "Engine out"];
    protected readonly callouts = [
        { text: "Engine out", part: "engine", at: [0, 0.32, 0.12], float: [1.2, 3.7, -0.6], from: -0.05 },
        { text: "Tools", part: "chest", at: [0, 0.6, 0.32], float: [4.1, 3.1, -0.4], from: -0.09 },
    ] as World["callouts"];

    private readonly car = this.part("car");
    private readonly hood = this.part("hood");
    private readonly engine = this.part("engine");
    private readonly boom = this.part("boom");
    private readonly pulleys = [this.part("pulley_crank"), this.part("pulley_10"), this.part("pulley_12")];
    private readonly trev: Person;
    private readonly hook = new Vector3();
    private readonly stroll: Stroll;
    private readonly wrench = new Mesh(new BoxGeometry(0.03, 0.3, 0.018), new MeshStandardMaterial({ color: 0xd5d9de, roughness: 0.3, metalness: 0.7 }));
    private readonly rest = { hips: new Vector3(0, STANDING_HIPS, 0), lean: 0, nod: 0, left: new Vector3(), right: new Vector3() };
    private revs = 0;
    private seen = 0;
    /** Seconds into each errand, or -1. */
    private fetch = -1;
    private test = -1;

    constructor(model: Group) {
        super(model);
        this.trev = new Person(model, "trev");
        this.stroll = new Stroll(this.trev);
        const jaw = new Mesh(new TorusGeometry(0.034, 0.012, 6, 14, 4.6), this.wrench.material);
        jaw.position.y = -0.17;
        this.wrench.geometry.translate(0, -0.01, 0);
        this.wrench.add(jaw);
        this.trev.hold(this.wrench);
    }

    protected get busy() {
        return this.fetch >= 0 || this.test >= 0;
    }

    protected act({ w, time, dt, hold, presses }: Moment) {
        const wanted = this.request();
        if (wanted === "rev") this.revs = 0.9;
        if (wanted === "Engine out" && this.test < 0) this.test = 0;
        if (wanted === "Tools" && this.fetch < 0) {
            this.fetch = 0;
            this.stroll.start();
        }
        const gone = Math.abs(w) > 0.3;
        if (this.test >= 0) this.test = this.test > TEST_RUN || gone ? -1 : this.test + dt;
        if (this.fetch >= 0) this.fetch = this.fetch > FETCHED || gone ? -1 : this.fetch + dt;

        // The engine goes back in to be tried, and comes out again.
        const inside = ramp(this.test, 0.1, 1.9) * (1 - ramp(this.test, 3.6, TEST_RUN));
        const trying = this.test > 1.9 && this.test < 3.3;
        const out = ramp(w, -0.16, -0.02) * (1 - ramp(w, 0.1, 0.2)) * (1 - inside);
        this.hood.rotation.z = ramp(w, -0.22, -0.13) * 1.05;

        if (presses !== this.seen) {
            this.seen = presses;
            this.revs = Math.max(this.revs, 0.75);
        }
        this.revs = approach(this.revs, hold || trying ? 1 : 0, hold || trying ? 4 : 1.6, dt);
        const shake = this.revs * 0.012;
        for (const [i, pulley] of this.pulleys.entries()) pulley.rotation.x -= dt * this.revs * (26 + i * 9);

        // The engine hangs from the tip of the boom.
        this.boom.rotation.z = -lerp(BOOM_LOW, BOOM_HIGH, out);
        this.boom.updateWorldMatrix(true, false);
        this.hook.set(-BOOM, -0.12, 0);
        this.boom.localToWorld(this.hook);
        this.car.worldToLocal(this.hook);
        const sway = Math.sin(time * 1.3) * 0.03 * out;
        this.engine.position.set(
            this.hook.x + Math.sin(time * 71) * shake,
            this.hook.y - ENGINE_RING + Math.sin(time * 83) * shake,
            this.hook.z,
        );
        this.engine.rotation.set(sway, sway * 1.4, sway * 0.5);

        // One hand steadies the engine and the other rests.
        const { rest } = this;
        rest.hips.y = STANDING_HIPS - 0.01 + Math.sin(time * 1.6) * 0.004;
        rest.lean = 0.06 + Math.sin(time * 1.6) * 0.012;
        rest.nod = -0.12 - out * 0.22;
        rest.right.set(-0.2, lerp(1.2, 1.6, out), 0.45);
        rest.left.set(0.3, 0.95, 0.12);
        const t = Math.max(this.fetch, 0);
        const away = ramp(t, 0.1, 0.6) * (1 - ramp(t, FETCHED - 0.5, FETCHED));
        this.stroll.pose(TO_CHEST, FETCHING, t, dt, away, ramp(t, 2.3, 2.7) * (1 - ramp(t, 3.1, 3.6)) * 0.3, rest);
        // The wrench turns a few bolts, then goes in a back pocket.
        this.wrench.scale.setScalar(Math.max(ramp(t, 3.05, 3.2) * (1 - ramp(t, 8.35, 8.5)), 0.001));
        this.wrench.rotation.x = Math.PI / 2 + ramp(t, 5.9, 6.1) * (1 - ramp(t, 8, 8.2)) * Math.sin((t - 6) * 7) * 0.7;
        return this.revs > 0.01 || this.busy;
    }
}
