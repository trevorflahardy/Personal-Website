import { Vector3 } from "three";
import { clamp01, lerp } from "./ease";

// The rules, the ball and the running of a pickleball match. It knows nothing
// about how the players look: court.ts poses them from what is here.
//
// Rally scoring, first to 5. The winner of a point serves, from the right side
// on an even score, across to the far box past the kitchen. The ball must bounce
// once on each side before anyone may hit it out of the air.

export type Kind = "serve" | "drive" | "dink" | "lob" | "smash" | "tap";
/** Trev is player 0, on the left. */
export type Index = 0 | 1;

export interface Stroke {
    kind: Kind;
    /** When the player saw it coming. */
    known: number;
    /** When paddle and ball meet. */
    at: number;
    /** Where they meet. */
    ball: Vector3;
    backhand: boolean;
}

export interface Player {
    /** -1 is the left end and 1 the right. */
    side: -1 | 1;
    at: { x: number; z: number };
    velocity: { x: number; z: number };
    stroke: Stroke | null;
    /** 1 is delighted and -1 is not. */
    mood: number;
    walk: { from: { x: number; z: number }; to: { x: number; z: number }; pull: { x: number; z: number }; start: number; time: number };
}

interface Rival {
    name: string;
    color: number;
    /** How often each shot is played in this match. */
    drive: number;
    dink: number;
    lob: number;
}

export const RIVALS: Rival[] = [
    { name: "The Banger", color: 0xe9e4da, drive: 0.72, dink: 0.14, lob: 0.14 },
    { name: "The Dinker", color: 0x6cb8a6, drive: 0.12, dink: 0.78, lob: 0.1 },
    { name: "The Lobber", color: 0x8c7bd1, drive: 0.26, dink: 0.2, lob: 0.54 },
];

export const GOAL = 5;
/** The middle of the court, and its half sizes. Matches tools/table-worlds/court.py. */
const MIDDLE = 0.2;
const COURT = { x: 3.8, z: 1.75, kitchen: 1.2 };
const NET = 0.91;
/** A bit under real gravity, so the small ball is easy to follow. */
const GRAVITY = 7;
const RADIUS = 0.08;
const TOP_SPEED = 4.1;
/** Height over the net's foot that each shot passes at. */
const CLEAR: Record<Kind, number> = { serve: 1.45, drive: 1.16, dink: 1.24, lob: 3.1, smash: 1.02, tap: 0 };
/** How far to the side and in front of a player the ball is struck. */
const FOREHAND = 0.44;
const BACKHAND = 0.34;
const FRONT = 0.42;

interface Leg {
    start: number;
    from: Vector3;
    speed: Vector3;
}

export class Match {
    now = 0;
    readonly ball = new Vector3(0, RADIUS, MIDDLE);
    /** Who holds the ball before a serve, if anyone. */
    holder: Index | null = null;
    readonly players: [Player, Player] = [make(-1), make(1)];
    score: [number, number] = [0, 0];
    games: [number, number] = [0, 0];
    server: Index = 0;
    rival = 0;
    note = "";
    /** Counts changes to what the scoreboard shows. */
    changes = 0;
    private legs: Leg[] = [];
    private queue: { at: number; run: () => void }[] = [];
    private shots = 0;
    private smashAsked = false;
    /** Soft shots still to come, after someone asked for them. */
    private soft = 0;
    private slowUntil = -1;
    private leaving = -1;

    constructor(private readonly random: () => number = Math.random) {
        this.newPoint(0.4);
    }

    /** Trev smashes the next ball they reach. */
    smash() {
        this.smashAsked = true;
    }

    /** Both players play it soft for a while, from the lines at the net. */
    kitchen() {
        this.soft = 8;
        this.say("Dink rally");
    }

    step(dt: number) {
        // The world holds its breath for the visitor's smash.
        const slow = this.now < this.slowUntil && this.now > this.slowUntil - 0.42;
        this.now += dt * (slow ? 0.4 : 1);
        for (;;) {
            const next = this.queue[0];
            if (!next || next.at > this.now) break;
            this.queue.shift();
            next.run();
        }
        for (const player of this.players) this.move(player, dt);
        this.fly();
    }

    private when(at: number, run: () => void) {
        this.queue.push({ at, run });
        this.queue.sort((a, b) => a.at - b.at);
    }

    private say(note: string) {
        this.note = note;
        this.changes++;
    }

    private between(low: number, high: number) {
        return lerp(low, high, this.random());
    }

    // Players

    private walkTo(player: Player, x: number, z: number, time: number) {
        player.walk = {
            from: { ...player.at },
            to: { x, z },
            pull: { ...player.velocity },
            start: this.now,
            time: Math.max(time, 0.12),
        };
    }

    /** Where a player is at any moment, if nothing changes their mind. */
    spot({ walk: { from, to, pull, start, time } }: Player, when: number) {
        const t = clamp01((when - start) / time);
        // Sets off at the speed they already had, and comes to rest at the end.
        const along = (axis: "x" | "z") =>
            from[axis] * (1 + 2 * t) * (1 - t) ** 2 + pull[axis] * time * t * (1 - t) ** 2 + to[axis] * t * t * (3 - 2 * t);
        return { x: along("x"), z: along("z") };
    }

    private move(player: Player, dt: number) {
        const next = this.spot(player, this.now);
        for (const axis of ["x", "z"] as const) {
            if (dt > 0) player.velocity[axis] = (next[axis] - player.at[axis]) / dt;
            player.at[axis] = next[axis];
        }
        if (player.stroke && this.now > player.stroke.at + 0.75) player.stroke = null;
    }

    // Ball

    private fly() {
        const leg = this.legs.findLast(({ start }) => start <= this.now);
        if (!leg || this.holder !== null) return;
        const t = this.now - leg.start;
        this.ball.copy(leg.from).addScaledVector(leg.speed, t);
        this.ball.y = Math.max(RADIUS, this.ball.y - (GRAVITY / 2) * t * t);
    }

    /** Follows a throw through its bounces, for as long as anyone could care. */
    private launch(from: Vector3, speed: Vector3, stopAtNet = false) {
        this.holder = null;
        this.legs = [];
        let start = this.now;
        const at = from.clone();
        const v = speed.clone();
        if (stopAtNet) {
            // Into the net, then down it.
            const t = -at.x / v.x;
            this.legs.push({ start, from: at.clone(), speed: v.clone() });
            at.addScaledVector(v, t).setY(at.y - (GRAVITY / 2) * t * t);
            at.x = -Math.sign(speed.x) * 0.1;
            v.set(-Math.sign(speed.x) * 0.35, 0, v.z * 0.15);
            start += t;
        }
        for (let i = 0; i < 9; i++) {
            this.legs.push({ start, from: at.clone(), speed: v.clone() });
            const t = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * GRAVITY * (at.y - RADIUS)))) / GRAVITY;
            at.addScaledVector(v, t).setY(RADIUS);
            const drop = Math.abs(v.y - GRAVITY * t);
            // Once the point is over it soon rolls to a stop.
            const keep = i < 2 ? 0.74 : 0.5;
            v.set(v.x * keep, drop * 0.7, v.z * keep);
            start += t;
            if (drop < 0.25) v.y = 0;
        }
        const last = this.legs.at(-1)!;
        last.speed.set(0, 0, 0);
    }

    /** The throw from `from` that lands on `to` and passes the net at `clear`. */
    private aim(from: Vector3, to: Vector3, clear: number) {
        const f = clamp01(-from.x / (to.x - from.x));
        const flat = lerp(from.y, to.y, f);
        const time = Math.max(0.42, Math.sqrt(Math.max(0, (2 * (clear - flat)) / (GRAVITY * f * (1 - f)))));
        const speed = to.clone().sub(from).divideScalar(time);
        speed.y += (GRAVITY / 2) * time;
        return { speed, time };
    }

    // Play

    private newPoint(wait: number) {
        const { server } = this;
        const hitter = this.players[server];
        const other = this.players[1 - server];
        const right = this.score[server] % 2 === 0 ? 1 : -1;
        const offset = -hitter.side * 0.85 * right;
        this.shots = 0;
        this.when(this.now + wait, () => {
            this.walkTo(hitter, hitter.side * 3.98, MIDDLE + offset, 1.3);
            this.walkTo(other, other.side * 3.55, MIDDLE - offset * 0.9, 1.4);
            this.players.forEach((player) => (player.mood = 0));
            this.legs = [];
            this.holder = server;
            const start = this.now;
            this.when(start + 1.5, () => {
                this.say(this.score[0] === GOAL - 1 || this.score[1] === GOAL - 1 ? "Match point" : server ? "Their serve" : "My serve");
            });
            const hit = start + 3.5;
            this.when(hit - 0.95, () => {
                const ball = this.reach(hitter, -FOREHAND * 0.75, 0.72);
                hitter.stroke = { kind: "serve", known: this.now, at: hit, ball, backhand: false };
            });
            this.when(hit, () => this.hit(server, "serve"));
        });
    }

    /** A point beside a player: to their left, and up. */
    private reach({ side, at }: Player, left: number, up: number) {
        return new Vector3(at.x - side * FRONT, up, at.z + left * side);
    }

    private choose(hitter: Index, from: Vector3): Kind {
        if (this.shots === 0) return "serve";
        if (hitter === 0 && this.smashAsked) return "smash";
        if (this.soft > 0) return "dink";
        if (from.y > 1.4) return "smash";
        const { drive, dink } = RIVALS[this.rival];
        const roll = this.random();
        return roll < drive ? "drive" : roll < drive + dink ? "dink" : "lob";
    }

    private hit(hitter: Index, planned?: Kind) {
        const me = this.players[hitter];
        const them = this.players[1 - hitter];
        const from = me.stroke!.ball.clone();
        const kind = planned ?? me.stroke!.kind;
        const asked = kind === "smash" && hitter === 0 && this.smashAsked;
        if (asked) {
            this.smashAsked = false;
            this.say("Smash!");
        }
        this.shots++;
        const gentle = this.soft > 0 && kind === "dink";
        if (gentle) this.soft--;

        // Where it lands: away from the other player more often than not.
        const to = new Vector3(0, RADIUS, 0);
        const open = them.at.z > MIDDLE ? -1 : 1;
        const wide = this.random() < 0.7 ? open : -open;
        const depth = { serve: this.between(2.5, 3.3), drive: this.between(2.3, 3.4), dink: this.between(0.55, 1.05), lob: this.between(2.4, 3.1), smash: this.between(1.9, 3), tap: 0 }[kind];
        to.x = them.side * depth;
        to.z = MIDDLE + wide * this.between(0.15, 1.35);
        if (kind === "serve") to.z = MIDDLE - (me.at.z - MIDDLE) * this.between(0.6, 1.3);

        // Long rallies and hard shots go wrong more often.
        const risk = kind === "serve" ? 0.03 : (0.035 + this.shots * 0.012) * (kind === "dink" ? 0.8 : 1.3) * (hitter ? 1.15 : 0.85);
        const slip = asked || gentle ? 1 : this.random();
        const fault = slip < risk ? (this.random() < 0.5 ? "net" : "out") : null;
        if (fault === "out") {
            if (kind !== "dink" && this.random() < 0.6) to.x = them.side * (COURT.x + this.between(0.15, 0.4));
            else to.z = MIDDLE + wide * (COURT.z + this.between(0.15, 0.35));
        }

        const { speed, time } = this.aim(from, to, fault === "net" ? NET * 0.72 : CLEAR[kind]);
        this.launch(from, speed, fault === "net");
        const landed = this.now + time;

        // Back to a spot from where the next ball can be reached.
        const near = kind === "dink" || kind === "lob" ? 1.75 : kind === "serve" ? 3.3 : 2.5;
        this.when(this.now + 0.16, () => this.walkTo(me, me.side * near, lerp(me.at.z, MIDDLE, 0.7), 0.85));

        if (fault === "net") {
            this.when(this.now + 0.45, () => this.point(1 - hitter as Index, "In the net"));
            return;
        }
        const plan = this.meet(1 - hitter as Index, landed, asked);
        if (fault === "out") {
            // They see it is going long, and leave it.
            this.walkTo(them, them.at.x, them.at.z, 0.5);
            this.when(landed + 0.15, () => this.point(1 - hitter as Index, "Out"));
            return;
        }
        const { stroke, x, z, reached } = plan;
        const left = stroke.at - this.now;
        this.walkTo(them, x, z, Math.max(left - 0.08, 0.2));
        them.stroke = stroke;
        if (reached) {
            if (stroke.kind === "smash" && hitter === 1 && this.smashAsked) this.slowUntil = stroke.at + 0.12;
            this.when(stroke.at, () => this.hit(1 - hitter as Index));
        } else {
            const ace = this.shots === 1;
            this.when(Math.max(stroke.at, landed) + 0.35, () => this.point(hitter, ace ? "Ace!" : asked ? "Smash winner!" : "Winner!"));
        }
    }

    /** Where and how a player meets the ball in flight. */
    private meet(index: Index, landed: number, hopeless: boolean) {
        const player = this.players[index];
        const [first, second] = this.legs;
        const along = (leg: Leg, t: number) => leg.from.clone().addScaledVector(leg.speed, t).setY(leg.from.y + leg.speed.y * t - (GRAVITY / 2) * t * t);
        let at = 0;
        let ball: Vector3 | null = null;

        if (this.shots > 2) {
            // Out of the air: a high one overhead, or a flat one at the kitchen line.
            const high = first.speed.y * first.speed.y - 2 * GRAVITY * (1.95 - first.from.y);
            if (this.soft === 0 && first.speed.y > 3.4 && high > 0 && this.random() < 0.45) {
                const t = (first.speed.y + Math.sqrt(high)) / GRAVITY;
                const there = along(first, t);
                if (there.x * player.side > 0.7) {
                    ball = there;
                    at = first.start + t;
                }
            } else {
                const line = player.side * (COURT.kitchen + 0.12);
                const t = (line - first.from.x) / first.speed.x;
                const there = along(first, t);
                if (Math.abs(player.at.x) < 2.2 && first.start + t < landed && there.y > 0.75 && there.y < 1.35 && this.random() < 0.6) {
                    ball = there;
                    at = first.start + t;
                }
            }
        }
        if (!ball) {
            // After the bounce, near the top, before it runs off the end.
            const top = second.speed.y / GRAVITY;
            const edge = (player.side * 4.05 - second.from.x) / second.speed.x;
            const t = Math.max(0.1, Math.min(top * 1.1, edge));
            ball = along(second, t);
            at = second.start + t;
        }

        const kind = this.choose(index, ball);
        const x = ball.x + player.side * FRONT;
        const fore = ball.z + FOREHAND * player.side;
        const back = ball.z - BACKHAND * player.side;
        const backhand = kind !== "smash" && Math.abs(back - player.at.z) + 0.3 < Math.abs(fore - player.at.z);
        const z = backhand ? back : fore;
        const far = Math.hypot(x - player.at.x, z - player.at.z);
        const pace = far / Math.max(at - this.now - 0.15, 0.1);
        const reached = !hopeless && pace < TOP_SPEED;
        // Whoever cannot get there still goes for it.
        const share = reached ? 1 : Math.min(0.72, (TOP_SPEED * 0.8) / pace);
        return {
            stroke: { kind, known: this.now, at, ball, backhand },
            x: lerp(player.at.x, x, share),
            z: lerp(player.at.z, z, share),
            reached,
        };
    }

    private point(winner: Index, why: string) {
        this.score[winner]++;
        this.server = winner;
        this.players[winner].mood = 1;
        this.players[1 - winner].mood = -1;
        this.say(why);
        if (this.score[winner] < GOAL) this.newPoint(1.7);
        else this.when(this.now + 1.5, () => this.finish(winner));
    }

    /** They meet at the net and tap paddles, then the next opponent comes on. */
    private finish(winner: Index) {
        this.games[winner]++;
        this.say(winner ? "Good game" : "Trev wins!");
        this.holder = this.server;
        const [trev, rival] = this.players;
        const z = MIDDLE + 0.1;
        for (const player of this.players) this.walkTo(player, player.side * 0.62, z, 1.5);
        const tap = this.now + 2;
        this.when(this.now + 1.3, () => {
            for (const player of this.players) {
                player.mood = 0.4;
                player.stroke = { kind: "tap", known: this.now, at: tap, ball: new Vector3(player.side * 0.03, 1.32, z), backhand: false };
            }
        });
        this.when(tap + 0.7, () => {
            this.walkTo(trev, -2.6, MIDDLE, 1.6);
            this.walkTo(rival, 2.9, MIDDLE - 0.3, 1.5);
        });
        this.when(tap + 2.3, () => (this.leaving = this.now));
        this.when(tap + 2.7, () => {
            this.rival = (this.rival + 1) % RIVALS.length;
            this.score = [0, 0];
            this.server = 0;
            this.say("New match");
        });
        this.when(tap + 3.1, () => {
            this.leaving = -1;
            this.newPoint(0.6);
        });
    }

    /** How big the rival is, while one swaps with the next. */
    get rivalSize() {
        if (this.leaving < 0) return 1;
        return Math.abs(1 - clamp01((this.now - this.leaving) / 0.8) * 2);
    }
}

function make(side: -1 | 1): Player {
    const at = { x: side * 2.6, z: MIDDLE };
    return { side, at: { ...at }, velocity: { x: 0, z: 0 }, stroke: null, mood: 0, walk: { from: { ...at }, to: { ...at }, pull: { x: 0, z: 0 }, start: 0, time: 1 } };
}
