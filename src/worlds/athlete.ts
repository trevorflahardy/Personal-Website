import { Euler, Quaternion, Vector3, type Object3D } from "three";
import { approach, clamp01, lerp, ramp, sample } from "./ease";
import { Feet } from "./feet";
import type { Index, Match, Player } from "./match";
import { Person, STANDING_HIPS } from "./rig";
import { SHOTS } from "./strokes";

/** Poses one pickleball player from what the match says they are doing. */
export class Athlete {
    readonly person: Person;
    /** The free hand, from the feet. */
    readonly hand = REST.clone();
    private readonly paddle = READY.clone();
    private readonly feet = new Feet();
    private readonly player: Player;
    private clock = 0;
    private heading = 0;
    private run = 0;
    private alert = 0;
    private mood = 0;
    private readonly tilt = { x: 0, z: 0 };
    /** Seconds left of a wave to the visitor. */
    private greeting = 0;

    constructor(
        model: Object3D,
        name: string,
        private readonly match: Match,
        private readonly index: Index,
    ) {
        this.person = new Person(model, name);
        this.player = match.players[index];
    }

    wave() {
        this.greeting = 2.4;
    }

    /** From the court's directions to the player's own. */
    private readonly own = (time: number) => {
        const { x, z } = this.match.spot(this.player, time);
        return { x: this.player.side * z, z: -this.player.side * x };
    };

    pose(time: number, frame: number) {
        const { match, person, player, feet, tilt } = this;
        const { side, at, stroke } = player;
        const { now } = match;
        const dt = frame > 0 ? Math.max(0, now - this.clock) : 0;
        this.clock = now;
        // Without motion there is nothing to ease from.
        const ease = (value: number, target: number, rate: number) => (frame > 0 ? approach(value, target, rate, dt) : target);
        person.root.position.set(at.x, 0, at.z);

        // How they are moving, and where they are about to be.
        const [before, here, after] = [this.own(now - 0.05), this.own(now), this.own(now + 0.05)];
        const speed = { x: (after.x - before.x) / 0.1, z: (after.z - before.z) / 0.1 };
        const push = { x: (after.x - 2 * here.x + before.x) / 0.0025, z: (after.z - 2 * here.z + before.z) / 0.0025 };
        const pace = Math.hypot(speed.x, speed.z);

        // The shot, from the wind up until they are ready for the next one.
        const shot = stroke && SHOTS[stroke.kind === "smash" && stroke.ball.y < 1.2 ? "drive" : stroke.kind];
        const t = stroke ? now - stroke.at : -9;
        const seen = stroke ? ramp(now, stroke.known + 0.04, stroke.known + 0.3) : 0;
        const first = shot ? shot.paddle[0][0] : 0;
        const last = shot ? shot.paddle.at(-1)![0] : 0;
        const swing = shot ? seen * ramp(t, first - 0.24, first) * (1 - ramp(t, last - 0.04, last + 0.26)) : 0;
        const flip = stroke?.backhand ? -1 : 1;
        /** They turn their shoulders as soon as they read the ball, still running. */
        const read = stroke && stroke.kind !== "tap" && stroke.kind !== "serve" ? seen * (1 - ramp(t, 0, 0.2)) : 0;

        // Alert through a rally, and loose between points.
        const serving = match.holder === this.index;
        const waiting = match.holder !== null && !serving && !!match.players[match.holder].stroke;
        const playing = match.holder === null && Math.abs(player.mood) < 0.5;
        this.alert = ease(this.alert, playing || waiting ? 1 : 0, 6);
        this.mood = ease(this.mood, player.mood, 6);
        const { alert, mood } = this;
        const slump = Math.max(0, -mood);
        const cheer = ramp(mood, 0.45, 0.9);

        // Long runs turn the hips into the run. Short ones are shuffled.
        const way = Math.atan2(speed.x, speed.z);
        const running = ramp(pace, lerp(0.5, 1.5, alert), lerp(1.2, 2.5, alert)) * (1 - ramp(t, -0.3, -0.12) * (1 - ramp(t, 0.2, 0.4)));
        this.run = ease(this.run, running, 12);
        const { run } = this;
        const back = Math.abs(way) > 1.9;
        const into = back ? way - Math.sign(way) * Math.PI : way;
        this.heading = ease(this.heading, Math.max(-1.35, Math.min(1.35, into)) * running, 10);
        const { heading } = this;

        // A split step: a small hop that lands as the other player hits the ball.
        const other = match.players[1 - this.index].stroke;
        const since = other && other.kind !== "tap" ? now - other.at : 9;
        const split = alert * (1 - run) * (1 - swing);
        const hop = Math.max(0, 1 - ((since + 0.06) / 0.13) ** 2) * split * 0.09;
        const land = ramp(since, 0.04, 0.12) * (1 - ramp(since, 0.14, 0.4)) * split;

        const jump = shot?.jump ? shot.jump * Math.max(0, 1 - ((t + 0.02) / 0.2) ** 2) * seen * ramp(stroke!.ball.y, 1.5, 1.9) : 0;
        const joy = cheer * Math.abs(Math.sin(time * 7)) * 0.13;
        const air = hop + jump + joy;
        this.greeting = Math.max(0, this.greeting - frame);
        const wave = ramp(this.greeting, 0, 0.35) * (1 - ramp(this.greeting, 2.05, 2.4)) * (1 - swing);

        // Body. Everything the shot does is mixed over how they stand and run.
        const mix = (base: number, column: number, sign = 1) => (shot && swing > 0 ? lerp(base, sample(shot.body, column, t) * sign, swing) : base);
        const low = stroke ? clamp01((0.8 - stroke.ball.y) / 0.6) * ramp(t, -0.4, -0.05) * (1 - ramp(t, 0.1, 0.45)) * 0.14 : 0;
        const breath = Math.sin(time * 2.4 + side) * 0.008;
        const sway = Math.sin(time * 3.1 + side * 2) * alert * (1 - run) * (1 - swing);
        const hips = mix(heading + sway * 0.05, 1, flip);
        const turn = mix(heading * 0.35 - read * flip * 0.5 + sway * 0.04, 2, flip);
        const lean = mix(lerp(0.05, 0.36, alert) + run * 0.1 + slump * 0.26 - cheer * 0.1, 3);
        const tip = mix(0, 4, flip);
        const sink = mix(lerp(0.02, 0.17, alert) + land * 0.09 - run * 0.05 + slump * 0.03, 5) + low * 0.6;
        const shift = mix(0, 6);
        tilt.x = ease(tilt.x, clamp(push.x * 0.022 + speed.x * 0.03, 0.3), 10);
        tilt.z = ease(tilt.z, clamp(push.z * 0.022 + speed.z * 0.03, 0.3), 10);

        const bob = feet.bounce * lerp(0.02, 0.05, run) * clamp01(pace / 1.5);
        person.hips.position.set(sway * 0.03, STANDING_HIPS - sink + air + bob + breath, shift);
        hipsTurn.setFromEuler(euler.set(lean * 0.3, hips, tip * 0.35, "YXZ"));
        torsoTurn.setFromEuler(euler.set(lean, turn, tip, "YXZ"));
        torsoTurn.premultiply(quaternion.setFromEuler(euler.set(tilt.z, 0, -tilt.x, "XYZ")));
        person.hips.quaternion.copy(hipsTurn);
        person.torso.quaternion.copy(hipsTurn).invert().multiply(torsoTurn);

        // Paddle.
        const swingArm = -feet.lead(heading) * lerp(0.1, 0.24, run) * clamp01(pace / 0.8);
        goal.copy(LOOSE).lerp(READY, alert);
        goal.y -= sink * 0.6 * alert - Math.sin(time * 3.1 + side) * 0.014 * alert;
        goal.z -= swingArm * lerp(0.8, 0.5, alert);
        goal.lerp(TURNED.setX(flip > 0 ? -0.42 : 0.3), read * 0.8);
        if (serving) goal.set(-0.36, 0.86, 0.3);
        if (cheer > 0) goal.lerp(PUMP.setY(1.86 + Math.sin(time * 9) * 0.07), cheer);
        if (slump > 0) goal.lerp(DOWN, slump);
        flow(this.paddle, goal, ease, 10);
        goal.copy(this.paddle);
        if (stroke && shot && swing > 0) {
            hit.set(side * (stroke.ball.z - at.z), stroke.ball.y, -side * (stroke.ball.x - at.x));
            // Out of reach: swing at the air beside them.
            const away = Math.hypot(hit.x, hit.z);
            if (away > 1.1) {
                hit.x *= 1.1 / away;
                hit.z *= 1.1 / away;
            }
            place.set(sample(shot.paddle, 1, t) * flip, sample(shot.paddle, 2, t), sample(shot.paddle, 3, t)).add(hit);
            // A high ball does not need an even higher finish.
            if (t > 0 && place.y > 1.55) place.y = Math.max(hit.y, 1.55) + (place.y - Math.max(hit.y, 1.55)) * 0.35;
            goal.lerp(place, swing);
            if (t > last - 0.1) this.paddle.copy(goal);
            // Whatever the arm cannot reach, the legs do.
            person.short(hit, place).multiplyScalar(ramp(t, -0.3, -0.04) * (1 - ramp(t, 0.06, 0.4)) * swing);
            person.hips.position.x += clamp(place.x, 0.28);
            person.hips.position.z += clamp(place.z, 0.28);
            person.hips.position.y += clamp(place.y, 0.1);
        }

        // Feet.
        const stance = shot ? seen * (1 - ramp(t, 0.2, 0.5)) : 0;
        feet.update({
            now,
            dt,
            body: this.own,
            heading: hips * 0.75,
            wide: lerp(lerp(lerp(0.13, 0.3, alert), shot?.stance.wide ?? 0, stance), 0.09, run),
            stagger: lerp(lerp(0.03, (shot?.stance.stagger ?? 0) * flip, stance), 0, run),
            run,
        });
        for (const [name, foot] of [["l", feet.left], ["r", feet.right]] as const) {
            const [x, z] = [foot.at.x - here.x, foot.at.z - here.z];
            // A leg left behind comes up on its toes.
            const { x: hx, y: hy, z: hz } = person.hips.position;
            const flat = Math.hypot(x - hx - foot.sign * 0.095, z - hz);
            const heel = Math.max(0, hy - 0.08 - Math.sqrt(Math.max(0, 0.86 ** 2 - Math.min(flat, 0.85) ** 2)));
            const raised = Math.max(foot.lift, Math.min(heel, 0.2)) + air;
            const point = Math.max(foot.pitch, Math.min(heel * 4.5, 0.9)) + (air > 0.01 ? Math.min(air * 4, 0.6) : 0);
            person.plant(name, x, z, raised, foot.heading + foot.sign * 0.22 * (1 - run), point);
        }

        const facing = stroke?.kind === "smash" && swing > 0.3 && stroke.ball.y > 1.2 ? DOWNWARD : FORWARD;
        person.swing(goal, facing, ELBOW);

        // The free hand balances, points, pumps or helps to hold the paddle.
        const both = stroke?.backhand && (stroke.kind === "drive" || stroke.kind === "lob") ? swing : 0;
        goal.copy(HANG).lerp(REST, alert);
        goal.y -= sink * 0.6 * alert;
        goal.z += swingArm;
        if (serving) goal.set(0.03, 1.02, 0.46);
        if (cheer > 0) goal.lerp(FIST.setY(1.42 + Math.sin(time * 9) * 0.05), cheer);
        if (slump > 0) goal.lerp(HIP, slump);
        if (shot && swing > 0) {
            place.set(sample(shot.body, 7, t), sample(shot.body, 8, t), sample(shot.body, 9, t));
            // On a backhand the free arm goes the other way, for balance.
            if (flip < 0) place.set(0.42, place.y, -place.z * 0.6 - 0.1);
            place.y -= low;
            goal.lerp(place, swing);
        }
        if (wave > 0) goal.lerp(HELLO.setX(0.42 + Math.sin(time * 13) * 0.13), wave);
        flow(this.hand, goal, ease, 14);
        goal.copy(this.hand);
        if (both > 0) goal.lerp(person.grip(place), both);
        person.reach("l", goal, ELBOW_L);
        if (both > 0) this.hand.copy(goal);

        this.watch(slump, wave, ease);
    }

    /** Eyes on the ball, unless they are waving at the visitor. */
    private watch(slump: number, wave: number, ease: (value: number, target: number, rate: number) => number) {
        const { ball } = this.match;
        const { side, at } = this.player;
        const [x, z] = [side * (ball.z - at.z), -side * (ball.x - at.x)];
        const turn = clamp(Math.atan2(x, Math.max(z, 0.25)), 1.2);
        const nod = clamp(Math.atan2(1.5 - ball.y, Math.max(Math.hypot(x, z), 0.4)), 0.6);
        const shake = slump * Math.sin(this.clock * 6) * 0.25;
        quaternion.setFromEuler(euler.set(lerp(lerp(nod * 0.85, 0.5, slump), -0.35, wave), lerp(lerp(turn, 0, slump) + shake, -side * 1.3, wave), 0, "YXZ"));
        quaternion.premultiply(torsoTurn.invert());
        const { head } = this.person;
        // A neck only goes so far.
        const angle = 2 * Math.acos(Math.min(1, Math.abs(quaternion.w)));
        if (angle > 1.25) quaternion.slerp(NONE, 1 - 1.25 / angle);
        head.quaternion.slerp(quaternion, ease(0, 1, 14));
    }
}

const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));

function flow(from: Vector3, to: Vector3, ease: (value: number, target: number, rate: number) => number, rate: number) {
    from.set(ease(from.x, to.x, rate), ease(from.y, to.y, rate), ease(from.z, to.z, rate));
}

// Places for the paddle and the free hand, from the feet: left, up, ahead.
const READY = new Vector3(-0.06, 1.16, 0.58);
const REST = new Vector3(0.12, 1.1, 0.44);
const LOOSE = new Vector3(-0.32, 0.72, 0.2);
const HANG = new Vector3(0.3, 0.84, 0.08);
const TURNED = new Vector3(-0.42, 1.14, 0.2);
const PUMP = new Vector3(-0.34, 1.86, 0.16);
const FIST = new Vector3(0.3, 1.42, 0.3);
const HELLO = new Vector3(0.42, 1.86, 0.12);
const DOWN = new Vector3(-0.3, 0.55, 0.22);
const HIP = new Vector3(0.28, 0.9, 0.06);

const FORWARD = new Vector3(0, 0.1, 1);
const DOWNWARD = new Vector3(0, -0.5, 1);
const ELBOW = new Vector3(-0.6, -0.8, -0.5);
const ELBOW_L = new Vector3(0.5, -0.7, -0.6);
const NONE = new Quaternion();

const goal = new Vector3();
const hit = new Vector3();
const place = new Vector3();
const euler = new Euler();
const quaternion = new Quaternion();
const hipsTurn = new Quaternion();
const torsoTurn = new Quaternion();
