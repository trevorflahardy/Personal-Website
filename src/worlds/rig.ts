import { Euler, Quaternion, Vector3, type Object3D } from "three";

// Poses the small people. Limb lengths match LIMBS in
// tools/table-worlds/person.py. A limb points down its pivot's -Y at rest.

const THIGH = 0.44;
const SHIN = 0.44;
const UPPER_ARM = 0.29;
const FOREARM = 0.29;
/** From the elbow to the middle of a paddle in the hand. */
const TO_PADDLE = 0.57;
export const STANDING_HIPS = THIGH + SHIN + 0.08;
const ANKLE = 0.08;

const DOWN = new Vector3(0, -1, 0);
const direction = new Vector3();
const bend = new Vector3();
const joint = new Vector3();
const local = new Vector3();
const inverse = new Quaternion();
const sole = new Euler(0, 0, 0, "YXZ");

type Side = "l" | "r";

export class Person {
    readonly root: Object3D;
    readonly hips: Object3D;
    readonly torso: Object3D;
    readonly head: Object3D;
    private readonly parts: Record<string, Object3D> = {};
    private readonly paddle: Object3D | undefined;

    constructor(scene: Object3D, name: string) {
        const find = (part: string) => {
            const found = scene.getObjectByName(part);
            if (!found) throw new Error(`The model has no "${part}".`);
            return found;
        };
        this.root = find(name);
        this.hips = find(`${name}_hips`);
        this.torso = find(`${name}_torso`);
        this.head = find(`${name}_head`);
        this.paddle = scene.getObjectByName(`${name}_forearm_r_paddle`);
        for (const side of ["l", "r"]) {
            for (const part of ["arm", "forearm", "leg", "shin", "foot"]) {
                this.parts[`${part}_${side}`] = find(`${name}_${part}_${side}`);
            }
        }
    }

    /**
     * Points a hand at a place given in the space of the whole figure. The
     * torso must already be posed. `pole` is the way the elbow bends.
     */
    reach(side: Side, target: Vector3, pole = new Vector3(0, -0.4, -1)) {
        this.root.updateWorldMatrix(true, true);
        local.copy(target);
        this.root.localToWorld(local);
        this.torso.worldToLocal(local);
        solve(this.parts[`arm_${side}`], this.parts[`forearm_${side}`], local, UPPER_ARM, FOREARM, pole);
    }

    /**
     * Like `reach`, but brings the middle of the paddle to `target`, with its
     * face turned to `facing`. Both are in the space of the whole figure.
     */
    swing(target: Vector3, facing: Vector3, pole: Vector3) {
        this.root.updateWorldMatrix(true, true);
        local.copy(target);
        this.root.localToWorld(local);
        this.torso.worldToLocal(local);
        solve(this.parts.arm_r, this.parts.forearm_r, local, UPPER_ARM, TO_PADDLE, pole);
        if (!this.paddle) return;
        // Turn the wrist, which only rolls around the forearm.
        this.root.getWorldQuaternion(inverse);
        local.copy(facing).applyQuaternion(inverse);
        this.parts.forearm_r.updateWorldMatrix(true, false);
        this.parts.forearm_r.getWorldQuaternion(inverse).invert();
        local.applyQuaternion(inverse);
        this.paddle.rotation.y = Math.atan2(local.x, local.z);
    }

    /** Puts something in the right hand. Its handle runs up and down. */
    hold(thing: Object3D) {
        this.parts.forearm_r.add(thing);
        thing.position.set(0, -FOREARM - 0.01, 0.02);
    }

    /** How far a point is out of the paddle's reach, in the space of the figure. */
    short(target: Vector3, out: Vector3) {
        this.root.updateWorldMatrix(true, true);
        out.copy(target).sub(this.root.worldToLocal(this.parts.arm_r.getWorldPosition(local)));
        return out.multiplyScalar(Math.max(0, 1 - ((UPPER_ARM + TO_PADDLE) * 0.985) / out.length()));
    }

    /** Where the other hand goes to hold the paddle as well. */
    grip(out: Vector3) {
        this.root.updateWorldMatrix(true, true);
        return this.root.worldToLocal(this.parts.forearm_r.localToWorld(out.set(0, -FOREARM - 0.1, 0)));
    }

    /**
     * Plants a foot at (x, z) on the floor, with the knee bending forward.
     * `heading` turns the toes to the left and `pitch` points them down.
     */
    plant(side: Side, x: number, z: number, lift = 0, heading = 0, pitch = 0) {
        this.root.updateWorldMatrix(true, true);
        local.set(x, ANKLE + lift, z);
        this.root.localToWorld(local);
        this.hips.worldToLocal(local);
        const leg = this.parts[`leg_${side}`];
        const shin = this.parts[`shin_${side}`];
        solve(leg, shin, local, THIGH, SHIN, FORWARD);
        // Keep the sole flat, or as asked.
        const foot = this.parts[`foot_${side}`];
        foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).premultiply(this.hips.quaternion).invert();
        foot.quaternion.multiply(inverse.setFromEuler(sole.set(pitch, heading, 0)));
    }
}

const FORWARD = new Vector3(0, 0.1, 1);

/** Bends a two-part limb so that its end lands on `target`. */
function solve(upper: Object3D, lower: Object3D, target: Vector3, a: number, b: number, pole: Vector3) {
    direction.copy(target).sub(upper.position);
    const length = Math.min(direction.length(), (a + b) * 0.999);
    direction.normalize();
    const cos = (a * a + length * length - b * b) / (2 * a * length);
    const angle = Math.acos(Math.min(1, Math.max(-1, cos)));
    bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
    joint.copy(direction).multiplyScalar(Math.cos(angle)).addScaledVector(bend, Math.sin(angle));
    upper.quaternion.setFromUnitVectors(DOWN, joint);
    joint.multiplyScalar(a);
    bend.copy(direction).multiplyScalar(length).sub(joint).normalize();
    bend.applyQuaternion(inverse.copy(upper.quaternion).invert());
    lower.quaternion.setFromUnitVectors(DOWN, bend);
}
