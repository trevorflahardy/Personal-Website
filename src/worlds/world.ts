import { Group, Mesh, Vector3, type Camera, type MeshStandardMaterial, type Object3D } from "three";
import type { Font } from "three/addons/loaders/FontLoader.js";
import { pop, ramp } from "./ease";
import { Callout, forget, words, type CalloutSpec } from "./labels";
import { weld, weldParts } from "./weld";

export interface Moment {
    /** Scroll position from this world's stop. 0 is settled, and ±0.5 is the next stop's halfway mark. */
    w: number;
    time: number;
    dt: number;
    /** 0 is day and 1 is night. */
    night: number;
    hold: boolean;
    presses: number;
    pointer: { x: number; y: number };
}

export interface Ink {
    /** The face of a letter, then its sides. */
    text: MeshStandardMaterial[];
    accent: MeshStandardMaterial;
}

/** One stop in town: its model, its floating words, and the roof that lifts off. */
export abstract class World {
    readonly root = new Group();
    /** Two lamps, in the world's own metres. */
    abstract readonly lamps: [Vector3, Vector3];
    readonly lampPower: number = 1;
    protected abstract readonly title: string;
    protected abstract readonly titleAt: [number, number, number];
    protected abstract readonly callouts: CalloutSpec[];
    /** What happens by itself while nobody asks for anything, in turn. */
    protected readonly pastimes: string[] = [];

    private heading: Mesh | null = null;
    private labels: Callout[] = [];
    private shell: Object3D | null = null;
    /** The callout the cursor is on, if any. */
    hovered: Callout | null = null;
    private wanted: string | null = null;
    private quiet = 0;
    private turn = 0;
    private pressed = 0;

    constructor(readonly model: Group) {
        this.root.add(model);
        weldParts(model);
        model.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.castShadow = true;
            node.receiveShadow = true;
        });
    }

    /** Gives the world an outside, which lifts away as the visitor arrives. */
    cover(shell: Object3D) {
        weld(shell);
        shell.traverse((node) => {
            node.castShadow = node.receiveShadow = true;
        });
        this.shell = shell;
        this.root.add(shell);
    }

    protected part(name: string): Object3D {
        const found = this.model.getObjectByName(name);
        if (!found) throw new Error(`The model has no "${name}".`);
        return found;
    }

    addWords(font: Font, ink: Ink) {
        this.heading = words(font, this.title, 0.95, ink.text);
        this.root.add(this.heading);
        this.labels = this.callouts.map((spec) => {
            const callout = new Callout(spec, this.part(spec.part), font, ink.text, ink.accent);
            this.root.add(callout.group);
            return callout;
        });
    }

    /** Runs the world for one frame. Returns true while it needs more frames. */
    update(moment: Moment, yaw: number, pitch: number): boolean {
        const { w, time, dt } = moment;
        const open = ramp(w, -0.46, -0.2) * (1 - ramp(w, 0.2, 0.46));
        if (this.shell) {
            this.shell.visible = open < 0.995;
            this.shell.position.y = open * open * 9;
            this.shell.rotation.set(open * 0.22, 0, open * -0.16);
            this.shell.scale.setScalar(1 - ramp(open, 0.55, 1) * 0.98);
            this.model.visible = open > 0.002;
        }
        // Left alone for a while, they find something to do.
        if (dt > 0 && this.pastimes.length) {
            if (moment.hold || moment.presses !== this.pressed || this.busy || Math.abs(w) > 0.06) this.quiet = 0;
            this.pressed = moment.presses;
            this.quiet += dt;
            if (this.quiet > 7) this.wanted ??= this.pastimes[this.turn++ % this.pastimes.length];
        }
        // Nobody sees inside while the roof is on.
        const moving = this.model.visible && this.act(moment);

        const away = 1 - ramp(w, 0.08, 0.18);
        if (this.heading) {
            const shown = pop(w, -0.24, -0.12) * away;
            this.heading.visible = shown > 0.01;
            this.heading.scale.setScalar(Math.max(shown, 0.001));
            const [x, y, z] = this.titleAt;
            this.heading.position.set(x, y + Math.sin(time * 0.9) * 0.03, z);
            this.heading.rotation.set(-pitch * 0.75, yaw, 0, "YXZ");
        }
        // One thing is lit at a time: what the cursor is on, or each in turn.
        const turn = this.labels[Math.floor(time / 2.6) % this.labels.length];
        for (const label of this.labels) {
            const target = Math.abs(w) < 0.1 && label === (this.hovered ?? turn) ? 1 : 0;
            label.lit += (target - label.lit) * (1 - Math.exp(-dt * 6));
            label.tapped = Math.max(0, label.tapped - dt * 2.4);
            label.update(this.root, pop(w, label.spec.from, label.spec.from + 0.08) * away, yaw, pitch, time);
        }
        return moving;
    }

    /** Does what a label says. */
    play(text: string) {
        this.wanted = text;
        const label = this.labels.find(({ spec }) => spec.text === text);
        if (label) label.tapped = 1;
    }

    /** What someone asked for since the last frame, if anything. */
    protected request() {
        const { wanted } = this;
        this.wanted = null;
        if (wanted) this.quiet = 0;
        return wanted;
    }

    /** True while something asked for is still going on. */
    protected get busy() {
        return false;
    }

    /** The callout whose words are within `reach` pixels of a point. */
    calloutNear(camera: Camera, x: number, y: number, width: number, height: number, reach: number): Callout | null {
        let best: Callout | null = null;
        for (const label of this.labels) {
            const off = label.distance(camera, x, y, width, height);
            if (off > reach) continue;
            reach = off;
            best = label;
        }
        return best;
    }

    /** The callout whose part contains `node`, for hovering. */
    calloutFor(node: Object3D): Callout | null {
        return (
            this.labels.find((label) => {
                for (let at: Object3D | null = node; at; at = at.parent) {
                    if (at === label.part || at === label.group) return true;
                }
                return false;
            }) ?? null
        );
    }

    /** The world's own story, driven by scroll, time and the visitor. */
    protected abstract act(moment: Moment): boolean;

    dispose() {
        this.labels.forEach((label) => label.dispose());
        if (this.heading) forget(this.heading);
        this.model.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.geometry.dispose();
            (node.material as MeshStandardMaterial).dispose();
        });
    }
}
