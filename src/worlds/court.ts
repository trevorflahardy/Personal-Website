import { Vector3, type Group } from "three";
import { approach, clamp01, lerp, ramp } from "./ease";
import { Person, STANDING_HIPS } from "./rig";
import { World, type Moment } from "./world";

const SHOT = 1.05;
const NET_X = 2.05;

interface Player {
    person: Person;
    /** -1 stands on the left and 1 on the right. */
    side: number;
    z: number;
    swing: number;
}

/** A rally that never ends. The cursor moves Trev, and a press smashes it. */
export class Court extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-3.3, 2.5, -1.6), new Vector3(3.3, 2.5, -1.6)];
    readonly lampPower = 1.5;
    protected readonly title = "Pickleball";
    protected readonly titleAt: [number, number, number] = [0, 3.15, -1.6];
    protected readonly callouts = [
        { text: "My serve", part: "trev", at: [0, 1.85, 0], float: [-3.1, 2.55, 0.4], from: -0.1 },
        { text: "The kitchen", part: "net", at: [0.55, 0.11, 0.9], float: [1.35, 1.95, 0.9], from: -0.07 },
    ] as World["callouts"];

    private readonly ball = this.part("ball");
    private readonly players: [Player, Player];
    private readonly from = new Vector3();
    private readonly to = new Vector3();
    private readonly hand = new Vector3();
    private clock = 0;
    private hitter = 0;
    private seen = 0;
    private smash = 0;
    private smashing = false;

    constructor(model: Group) {
        super(model);
        const player = (name: string, side: number): Player => {
            const person = new Person(model, name);
            return { person, side, z: person.root.position.z, swing: 0 };
        };
        this.players = [player("trev", -1), player("rival", 1)];
        this.aim();
    }

    /** Picks where the next shot leaves from and where it is going. */
    private aim() {
        const near = this.players[this.hitter];
        const far = this.players[1 - this.hitter];
        this.from.set(near.side * NET_X, 1.05, near.z + 0.1);
        this.to.set(far.side * NET_X, 1.05, far.z + 0.1);
        if (this.hitter === 0) this.to.z = Math.sin(this.clock * 7.3 + this.presses) * 1.0 + 0.1;
    }

    private presses = 0;

    protected act({ w, time, dt, presses, pointer }: Moment) {
        const live = Math.abs(w) < 0.24;
        if (presses !== this.seen) {
            this.seen = this.presses = presses;
            this.smashing = true;
        }
        if (live) this.clock += dt / (this.smash > 0 ? SHOT * 0.55 : SHOT);
        const t = clamp01(this.clock);

        const [trev, rival] = this.players;
        trev.z = approach(trev.z, 0.25 + pointer.y * 0.95, 6, dt);
        if (this.hitter === 0) rival.z = approach(rival.z, this.to.z - 0.1, 5, dt);
        else this.to.z = trev.z + 0.1;

        // One bounce near the end of the shot, except on a smash.
        const arc = this.smash > 0 ? 0.25 : 0.85;
        const p = this.ball.position;
        p.lerpVectors(this.from, this.to, t);
        const bounce = 0.74;
        if (t < bounce) {
            const u = t / bounce;
            p.y = lerp(this.from.y, 0.08, u * u) + arc * 4 * u * (1 - u) * 0.8;
        } else {
            const u = (t - bounce) / (1 - bounce);
            p.y = 0.08 + (this.to.y - 0.08) * (1 - (1 - u) * (1 - u));
        }
        this.ball.rotation.z -= dt * 9;
        this.ball.rotation.x += dt * 5;

        if (this.clock >= 1) {
            this.clock = 0;
            this.hitter = 1 - this.hitter;
            this.players[this.hitter].swing = 1;
            this.smash = this.hitter === 0 && this.smashing ? 1 : 0;
            if (this.hitter === 0) this.smashing = false;
            this.aim();
        }

        for (const player of this.players) this.pose(player, time, dt, p);
        return live;
    }

    private pose(player: Player, time: number, dt: number, ball: Vector3) {
        const { person, side } = player;
        player.swing = Math.max(0, player.swing - dt * 2.6);
        const s = player.swing;
        const moving = player.z - person.root.position.z;
        person.root.position.z = player.z;
        const step = Math.sin(time * 9) * clamp01(Math.abs(moving) * 60) * 0.12;

        person.hips.position.y = STANDING_HIPS - 0.13 + Math.sin(time * 5 + side) * 0.012;
        person.torso.rotation.set(0.24, (1 - s) * -0.25 + s * 0.35, 0);
        person.head.rotation.x = -0.16;
        // Both players face the net, so forward is their own +z.
        person.plant("l", 0.19, 0.1 + step, Math.max(0, step) * 0.5);
        person.plant("r", -0.19, -0.06 - step, Math.max(0, -step) * 0.5);

        const coming = ramp(-side * (ball.x - side * NET_X), 2.4, 0);
        const back = lerp(0.24, -0.02, coming);
        // The swing carries the paddle up and across the body.
        const reach = this.hand.set(lerp(-0.36, 0.12, s * (1 - s) * 2 + s * 0.3), lerp(0.98, 1.38, s), lerp(back, 0.42, s));
        person.reach("r", reach);
        person.reach("l", this.hand.set(0.28, 1.08, 0.26));
    }
}
