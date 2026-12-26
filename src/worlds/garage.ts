import { Vector3, type Group } from "three";
import { approach, lerp, ramp } from "./ease";
import { Person } from "./rig";
import { World, type Moment } from "./world";

const BOOM = 1.46;
const BOOM_LOW = -0.17;
const BOOM_HIGH = 0.44;
/** Distance from the engine's pivot up to the ring the hoist holds. */
const ENGINE_RING = 0.75;

/** The hood opens and the hoist lifts the engine out. Press to rev it. */
export class Garage extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-1.2, 2.0, -1.1), new Vector3(2.0, 2.0, -1.1)];
    protected readonly title = "Cars";
    protected readonly titleAt: [number, number, number] = [-1.35, 3.05, -1.6];
    protected readonly callouts = [
        { text: "Engine out", part: "engine", at: [0, 0.32, 0.12], float: [1.1, 3.0, -0.9], from: -0.05 },
        { text: "Tools", part: "chest", at: [0, 0.6, 0.32], float: [3.6, 2.95, -0.9], from: -0.09 },
    ] as World["callouts"];

    private readonly car = this.part("car");
    private readonly hood = this.part("hood");
    private readonly engine = this.part("engine");
    private readonly boom = this.part("boom");
    private readonly pulleys = [this.part("pulley_crank"), this.part("pulley_10"), this.part("pulley_12")];
    private readonly trev: Person;
    private readonly hook = new Vector3();
    private readonly hand = new Vector3();
    private revs = 0;
    private seen = 0;

    constructor(model: Group) {
        super(model);
        this.trev = new Person(model, "trev");
    }

    protected act({ w, time, dt, hold, presses }: Moment) {
        const out = ramp(w, -0.16, -0.02) * (1 - ramp(w, 0.1, 0.2));
        this.hood.rotation.z = ramp(w, -0.22, -0.13) * 1.05;

        if (presses !== this.seen) {
            this.seen = presses;
            this.revs = Math.max(this.revs, 0.75);
        }
        this.revs = approach(this.revs, hold ? 1 : 0, hold ? 4 : 1.6, dt);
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

        const trev = this.trev;
        trev.torso.rotation.x = 0.06 + Math.sin(time * 1.6) * 0.012;
        trev.head.rotation.x = -0.12 - out * 0.22;
        trev.plant("l", 0.13, 0.04);
        trev.plant("r", -0.13, -0.05);
        // One hand steadies the engine and the other rests.
        trev.reach("r", this.hand.set(-0.2, lerp(1.2, 1.6, out), 0.45));
        trev.reach("l", this.hand.set(0.3, 0.95, 0.12));
        return this.revs > 0.01;
    }
}
