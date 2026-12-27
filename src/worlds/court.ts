import { Mesh, Vector3, type Group, type MeshStandardMaterial } from "three";
import { lerp, ramp } from "./ease";
import { Athlete } from "./athlete";
import { Match, RIVALS } from "./match";
import { Scoreboard } from "./scoreboard";
import { World, type Moment } from "./world";

/** How long before a serve the ball is let go. */
const DROP = 0.24;
const PHONE = window.matchMedia("(max-width: 640px)").matches;

/** Matches to five against a line of rivals. A press makes Trev smash the next ball,
 * and the labels make them wave or start a duel of soft shots at the net. */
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
    private readonly players: [Athlete, Athlete];
    private readonly shirts = new Set<MeshStandardMaterial>();
    private readonly held = new Vector3();
    private seen = 0;

    constructor(model: Group) {
        super(model);
        this.players = [new Athlete(model, "trev", this.match, 0), new Athlete(model, "rival", this.match, 1)];
        this.players[1].person.root.traverse((node) => {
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

        const wanted = this.request();
        if (wanted === "Me") this.players[0].wave();
        if (wanted === "The kitchen") match.kitchen();

        this.board.show(match);
        this.shirts.forEach((shirt) => shirt.color.set(RIVALS[match.rival].color));
        this.players[1].person.root.scale.setScalar(Math.max(match.rivalSize, 0.001));
        // Trev's name walks along with them.
        const { x, z } = match.players[0].at;
        this.callouts[0].float = [x - 0.25, 2.5, z];
        for (const player of this.players) player.pose(time, dt);
        this.carry();
        return live;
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
        const { hand } = this.players[holder];
        const { side, at, stroke, walk } = match.players[holder];
        const { x, y, z } = hand;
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
