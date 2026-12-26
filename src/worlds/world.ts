import { Group, Mesh, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import type { Font } from "three/addons/loaders/FontLoader.js";
import { pop, ramp } from "./ease";
import { Callout, words, type CalloutSpec } from "./labels";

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
    text: MeshStandardMaterial;
    accent: MeshStandardMaterial;
}

/** One miniature: its model, its floating words, and how it folds away. */
export abstract class World {
    readonly root = new Group();
    /** Two lamps, in the world's own metres. */
    abstract readonly lamps: [Vector3, Vector3];
    readonly lampPower: number = 1;
    protected abstract readonly title: string;
    protected abstract readonly titleAt: [number, number, number];
    protected abstract readonly callouts: CalloutSpec[];

    private heading: Mesh | null = null;
    private labels: Callout[] = [];
    private readonly props: { node: Object3D; scale: Vector3; order: number }[] = [];
    private readonly wall: Object3D | undefined;
    /** The callout the cursor is on, if any. */
    hovered: Callout | null = null;

    constructor(readonly model: Group) {
        this.root.add(model);
        model.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.castShadow = true;
            node.receiveShadow = true;
        });
        this.wall = model.getObjectByName("wall_back");
        for (const node of model.children) {
            if (node === this.wall || node.name.startsWith("static")) continue;
            this.props.push({ node, scale: node.scale.clone(), order: (node.position.x + 4.5) / 9 });
        }
    }

    protected part(name: string): Object3D {
        const found = this.model.getObjectByName(name);
        if (!found) throw new Error(`The model has no "${name}".`);
        return found;
    }

    addWords(font: Font, ink: Ink) {
        this.heading = words(font, this.title, 0.46, ink.text);
        this.root.add(this.heading);
        this.labels = this.callouts.map((spec) => {
            const callout = new Callout(spec, this.part(spec.part), font, ink.text, ink.accent);
            this.root.add(callout.group);
            return callout;
        });
    }

    /** Runs the world for one frame. Returns true while it needs more frames. */
    update(moment: Moment, yaw: number): boolean {
        const { w, time, dt } = moment;
        // Walls stand up first, then the props pop in from left to right.
        const open = ramp(w, -0.38, -0.26) * (1 - ramp(w, 0.26, 0.36));
        if (this.wall) this.wall.rotation.x = (1 - open) * Math.PI * 0.497;
        for (const { node, scale, order } of this.props) {
            const from = -0.31 + order * 0.07;
            const size = w < 0 ? pop(w, from, from + 0.08) : 1 - ramp(w, 0.17 + order * 0.05, 0.24 + order * 0.05);
            node.visible = size > 0.01;
            node.scale.copy(scale).multiplyScalar(Math.max(size, 0.001));
        }
        const moving = this.act(moment);

        const away = 1 - ramp(w, 0.08, 0.18);
        if (this.heading) {
            const shown = pop(w, -0.24, -0.12) * away;
            this.heading.visible = shown > 0.01;
            this.heading.scale.setScalar(Math.max(shown, 0.001));
            const [x, y, z] = this.titleAt;
            this.heading.position.set(x, y + Math.sin(time * 0.9) * 0.03, z);
            this.heading.rotation.y = -yaw;
        }
        // One thing is lit at a time: what the cursor is on, or each in turn.
        const turn = this.labels[Math.floor(time / 2.6) % this.labels.length];
        for (const label of this.labels) {
            const target = Math.abs(w) < 0.1 && label === (this.hovered ?? turn) ? 1 : 0;
            label.lit += (target - label.lit) * (1 - Math.exp(-dt * 6));
            label.update(this.root, pop(w, label.spec.from, label.spec.from + 0.08) * away, yaw, time);
        }
        return moving;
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
        this.heading?.geometry.dispose();
        this.model.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.geometry.dispose();
            (node.material as MeshStandardMaterial).dispose();
        });
    }
}
