import { Mesh, Vector3, type Group, type MeshStandardMaterial } from "three";
import { approach, clamp01, lerp, ramp } from "./ease";
import { Match, RIVALS, type Index, type Player, type Stroke } from "./match";
import { Person, STANDING_HIPS } from "./rig";
import { Scoreboard } from "./scoreboard";
import { World, type Moment } from "./world";

const PHONE = window.matchMedia("(max-width: 640px)").matches;

/** Seconds from the ready pose to the ball, and from the ball back again. */
const WIND_UP = 0.52;
const FOLLOW = 0.62;
const DROP = 0.24;

/** How one player looks right now, eased from frame to frame. */
interface Look {
    person: Person;
    /** Where the middle of the paddle and the free hand are, from the feet. */
    paddle: Vector3;
    hand: Vector3;
    /** The paddle's place when the current stroke began. */
    begin: Vector3;
    stroke: Stroke | null;
    stride: number;
    twist: number;
    crouch: number;
    lean: number;
    mood: number;
}

/** Matches to five against a line of rivals. A press makes Trev smash the next ball. */
export class Court extends World {
    readonly lamps: [Vector3, Vector3] = [new Vector3(-3.3, 2.5, -1.6), new Vector3(3.3, 2.5, -1.6)];
    readonly lampPower = 1.5;
    protected readonly title = "Pickleball";
    protected readonly titleAt: [number, number, number] = [0.6, PHONE ? 6.3 : 5.1, -1.2];
    protected readonly callouts = [
        { text: "Me", part: "trev", at: [0, 1.75, 0], float: [-2.8, 2.5, 0.4], from: -0.1 },
        { text: "The kitchen", part: "net", at: [0.6, 0.11, -1.2], float: [2.5, 2.6, 0.3], from: -0.07 },
    ] as World["callouts"];

    private readonly ball = this.part("ball");
    private readonly match = new Match();
    private readonly board = new Scoreboard();
    private readonly looks: [Look, Look];
    private readonly shirts = new Set<MeshStandardMaterial>();
    private readonly held = new Vector3();
    private seen = 0;

    constructor(model: Group) {
        super(model);
        const look = (name: string): Look => ({
            person: new Person(model, name),
            paddle: READY.clone(),
            hand: REST.clone(),
            begin: new Vector3(),
            stroke: null,
            stride: 0,
            twist: 0,
            crouch: 0,
            lean: 0,
            mood: 0,
        });
        this.looks = [look("trev"), look("rival")];
        this.looks[1].person.root.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            const material = node.material as MeshStandardMaterial;
            if (material.name === "rival_top") this.shirts.add(material);
        });
        // Phones see it smaller, so theirs is bigger and stands in the middle.
        this.board.group.position.set(PHONE ? 0 : -1.15, PHONE ? 2.95 : 2.42, -2.28);
        this.board.group.scale.setScalar(PHONE ? 1.75 : 1.12);
        this.board.group.rotation.x = -0.12;
        model.add(this.board.group);
    }

    protected act({ w, time, dt, presses }: Moment) {
        const { match } = this;
        const live = Math.abs(w) < 0.4;
        if (presses !== this.seen) {
            this.seen = presses;
            match.smash();
        }
        if (dt > 0 && live) match.step(dt);
        // Without motion, show the middle of a rally.
        else if (dt === 0 && match.now === 0) for (let i = 0; i < 290; i++) match.step(1 / 60);

        this.board.show(match);
        this.shirts.forEach((shirt) => shirt.color.set(RIVALS[match.rival].color));
        this.looks[1].person.root.scale.setScalar(Math.max(match.rivalSize, 0.001));
        // Trev's name walks along with them.
        const { x, z } = match.players[0].at;
        this.callouts[0].float = [x - 0.25, 2.5, z];
        for (const index of [0, 1] as const) this.pose(index, time, dt);
        this.carry();
        return live;
    }

    private pose(index: Index, time: number, dt: number) {
        const { match } = this;
        const look = this.looks[index];
        const player = match.players[index];
        const { person } = look;
        const { side, at, velocity } = player;
        // Without motion there is nothing to ease from.
        const ease = (value: number, target: number, rate: number) => (dt > 0 ? approach(value, target, rate, dt) : target);
        person.root.position.set(at.x, 0, at.z);

        if (player.stroke !== look.stroke) {
            look.stroke = player.stroke;
            look.begin.copy(look.paddle);
        }
        const t = look.stroke ? match.now - look.stroke.at : -9;
        const swinging = look.stroke !== null && t > -WIND_UP && t < FOLLOW;

        // Low balls are met with bent knees, and overheads on the toes.
        const met = look.stroke?.ball.y ?? 1;
        const reaching = look.stroke ? ramp(t, -0.45, -0.05) * (1 - ramp(t, 0.1, 0.5)) : 0;
        const low = reaching * clamp01((1 - met) / 0.6) * 0.2;
        const hop = Math.max(0, look.mood) > 0.8 ? Math.abs(Math.sin(time * 7)) * 0.13 : 0;
        const rise = reaching * clamp01((met - 1.45) / 0.3) * 0.1;
        look.mood = ease(look.mood, player.mood, 6);
        look.crouch = ease(look.crouch, 0.1 + low - Math.abs(look.mood) * 0.08, 14);

        // From the hips: the back swing coils and the hit lets go.
        const back = look.stroke?.backhand ? 1 : -1;
        const coil = look.stroke ? ramp(t, -WIND_UP, -0.16) * (1 - ramp(t, -0.14, 0.1)) : 0;
        const free = look.stroke ? ramp(t, -0.12, 0.14) * (1 - ramp(t, 0.24, FOLLOW)) : 0;
        const power = look.stroke ? POWER[look.stroke.kind] : 0;
        look.twist = ease(look.twist, (coil * 0.62 - free * 0.5) * back * power, 22);
        // The figure's left is its own +x.
        const across = side * velocity.z;
        const ahead = -side * velocity.x;
        look.lean = ease(look.lean, across, 8);

        this.step(look, across, ahead, dt, hop + rise);
        person.hips.position.y = STANDING_HIPS - look.crouch + hop + rise + Math.sin(time * 2.2 + side) * 0.008;
        person.hips.rotation.y = look.twist * 0.45;
        const slump = Math.max(0, -look.mood);
        person.torso.rotation.set(0.1 + look.crouch * 1.3 + slump * 0.22, look.twist, -clamp01(Math.abs(look.lean) / 3) * Math.sign(look.lean) * 0.13);
        this.watch(look, player, slump, dt);

        const key = goal;
        if (swinging) this.stroke(look, player, t, key);
        else if (look.mood > 0.3) key.set(-0.34, 1.95 + Math.sin(time * 9) * 0.06, 0.16);
        else if (slump > 0.3) key.set(-0.32, 0.55, 0.22);
        else if (match.holder === index) key.set(-0.38, 0.72, 0.26);
        else key.copy(READY).setY(READY.y - look.crouch * 0.6 + Math.sin(time * 2.2 + side) * 0.012);
        // Strokes are exact. Everything between them flows.
        const rate = swinging ? 60 : 9;
        for (const axis of ["x", "y", "z"] as const) look.paddle[axis] = ease(look.paddle[axis], key[axis], rate);
        const facing = swinging && look.stroke!.kind === "smash" && met > 1.2 ? DOWNWARD : FORWARD;
        person.swing(look.paddle, facing, ELBOW);

        const other = goal;
        if (match.holder === index) other.set(0.05, 1, 0.42);
        else if (look.mood > 0.3) other.set(0.32, 1.5, 0.2);
        else if (slump > 0.3) other.set(0.26, 0.86, 0.1);
        else if (swinging) other.set(0.36 + coil * 0.05, 1.08 + coil * 0.16, 0.24 + coil * 0.16 - free * 0.2);
        else other.copy(REST).setY(REST.y - look.crouch * 0.6);
        for (const axis of ["x", "y", "z"] as const) look.hand[axis] = ease(look.hand[axis], other[axis], 11);
        person.reach("l", look.hand);
    }

    /** Eyes on the ball, always. */
    private watch(look: Look, player: Player, slump: number, dt: number) {
        const { ball } = this.match;
        const dx = -player.side * (ball.x - player.at.x);
        const dz = player.side * (ball.z - player.at.z);
        const away = Math.max(Math.hypot(dx, dz), 0.4);
        const head = look.person.head.rotation;
        const turn = Math.max(-1, Math.min(1, Math.atan2(dz, Math.max(dx, 0.3)))) - look.twist;
        const nod = Math.max(-0.5, Math.min(0.5, Math.atan2(1.55 - ball.y, away))) - look.crouch * 1.3 - 0.1;
        head.y = dt > 0 ? approach(head.y, turn * 0.8, 10, dt) : turn * 0.8;
        head.x = dt > 0 ? approach(head.x, lerp(nod * 0.8, 0.4, slump), 10, dt) : nod * 0.8;
    }

    /** Feet follow the ground they cover, so nobody slides. */
    private step(look: Look, across: number, ahead: number, dt: number, lift: number) {
        const speed = Math.hypot(across, ahead);
        look.stride = (look.stride + (speed * dt * Math.PI) / 0.62) % (Math.PI * 2);
        const size = clamp01(speed / 1.6);
        const reach = 0.155 * size;
        const [x, z] = speed > 0.01 ? [across / speed, ahead / speed] : [0, 0];
        for (const [foot, sign] of [["l", 1], ["r", -1]] as const) {
            const phase = look.stride + (sign > 0 ? 0 : Math.PI);
            const swing = -Math.cos(phase) * reach;
            const up = Math.max(0, Math.sin(phase)) * 0.13 * size;
            look.person.plant(foot, sign * (0.17 + look.crouch * 0.25) + x * swing, sign * 0.05 + z * swing, up + lift);
        }
    }

    /** The paddle's path through a stroke, in the figure's own space. */
    private stroke({ stroke, begin }: Look, { side, at }: Player, t: number, out: Vector3) {
        const { kind, ball, backhand } = stroke!;
        const hit = contact.set(side * (ball.z - at.z), ball.y, -side * (ball.x - at.x));
        // Out of reach: swing at the air beside them.
        const away = Math.hypot(hit.x, hit.z);
        if (away > 0.95) {
            hit.x *= 0.95 / away;
            hit.z *= 0.95 / away;
        }
        // A low ball cannot be hit down, so it is driven instead.
        const { load, finish } = PATHS[kind === "smash" && ball.y < 1.2 ? "drive" : kind];
        const flip = backhand ? -1 : 1;
        const times = [-WIND_UP, -0.2, 0, 0.2, FOLLOW];
        const points = [
            begin,
            keyA.copy(hit).add(offset.set(load[0] * flip, load[1], load[2])),
            hit,
            keyB.copy(hit).add(offset.set(finish[0] * flip, finish[1], finish[2])),
            READY,
        ];
        let i = 0;
        while (i < 3 && t > times[i + 1]) i++;
        const span = times[i + 1] - times[i];
        const u = clamp01((t - times[i]) / span);
        // A curve through all five that keeps its speed at each of them.
        const slope = (n: number, axis: "x" | "y" | "z") =>
            n === 0 || n === 4 ? 0 : (points[n + 1][axis] - points[n - 1][axis]) / (times[n + 1] - times[n - 1]);
        const at3 = (axis: "x" | "y" | "z") => {
            const [a, b] = [points[i][axis], points[i + 1][axis]];
            const uu = u * u;
            const uuu = uu * u;
            return (
                a * (2 * uuu - 3 * uu + 1) +
                slope(i, axis) * span * (uuu - 2 * uu + u) +
                b * (3 * uu - 2 * uuu) +
                slope(i + 1, axis) * span * (uuu - uu)
            );
        };
        const [x, y, z] = [at3("x"), at3("y"), at3("z")];
        out.set(x, y, z);
    }

    /** Puts the ball in the server's hand, on the floor and back, or in flight. */
    private carry() {
        const { match, ball } = this;
        const { holder } = match;
        if (holder === null) {
            const rolled = ball.position.x - match.ball.x;
            ball.position.copy(match.ball);
            ball.rotation.z += rolled * 4;
            ball.scale.setScalar(1);
            return;
        }
        const look = this.looks[holder];
        const { side, at, stroke, walk } = match.players[holder];
        const { x, y, z } = look.hand;
        this.held.set(at.x - side * (z + 0.05), y + 0.09, at.z + side * x);
        const ready = match.now - walk.start;
        ball.scale.setScalar(match.score.some((points) => points > 4) ? 0.001 : Math.max(ramp(ready, 0.7, 1), 0.001));
        // Two bounces to settle the nerves.
        const beat = (ready - 1.55) / 0.5;
        if (beat > 0 && beat < 2) {
            const fall = Math.abs((beat % 1) * 2 - 1);
            this.held.y = lerp(0.08, this.held.y, 1 - (1 - fall) ** 2);
        }
        // Then it is let go, and meets the paddle.
        if (stroke?.kind === "serve") {
            const drop = ramp(match.now, stroke.at - DROP, stroke.at);
            this.held.lerp(stroke.ball, drop);
        }
        ball.position.copy(this.held);
        match.ball.copy(this.held);
    }

    dispose() {
        this.board.dispose();
        super.dispose();
    }
}

const READY = new Vector3(-0.1, 1.08, 0.52);
const REST = new Vector3(0.14, 1.02, 0.36);
const FORWARD = new Vector3(0, 0.1, 1);
const DOWNWARD = new Vector3(0, -0.5, 1);
const ELBOW = new Vector3(-0.5, -0.8, -0.5);
/** How much of the body goes into each shot. */
const POWER = { serve: 0.7, drive: 1, dink: 0.35, lob: 0.6, smash: 1.1, tap: 0 };
/** From the ball: where the paddle starts its swing, and where it ends. For a forehand. */
const PATHS: Record<Stroke["kind"], { load: [number, number, number]; finish: [number, number, number] }> = {
    serve: { load: [-0.02, -0.12, -0.72], finish: [0.3, 0.62, 0.2] },
    drive: { load: [-0.16, 0.02, -0.62], finish: [0.5, 0.36, 0.12] },
    dink: { load: [-0.02, -0.1, -0.26], finish: [0.06, 0.18, 0.2] },
    lob: { load: [-0.04, -0.24, -0.5], finish: [0.12, 0.72, 0.16] },
    smash: { load: [-0.08, 0.02, -0.6], finish: [0.3, -0.72, 0.2] },
    tap: { load: [0, -0.1, -0.2], finish: [0, 0.1, -0.12] },
};
const goal = new Vector3();
const contact = new Vector3();
const offset = new Vector3();
const keyA = new Vector3();
const keyB = new Vector3();
