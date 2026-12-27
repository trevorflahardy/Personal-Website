import { Group, Mesh, MeshStandardMaterial, IcosahedronGeometry, Vector3 } from "three";

interface Puff {
    mesh: Mesh;
    speed: Vector3;
    age: number;
}

/** Little clouds of dust that spread, slow down and fade. */
export class Puffs {
    readonly group = new Group();
    private readonly puffs: Puff[] = [];
    private readonly shape = new IcosahedronGeometry(1, 2);
    private readonly material: MeshStandardMaterial;
    private next = 0;

    constructor(count: number, color: number) {
        this.material = new MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0.32, depthWrite: false });
        for (let i = 0; i < count; i++) {
            const mesh = new Mesh(this.shape, this.material);
            mesh.scale.setScalar(0.001);
            this.puffs.push({ mesh, speed: new Vector3(), age: 9 });
            this.group.add(mesh);
        }
    }

    burst(at: Vector3, count: number) {
        for (let i = 0; i < count; i++) {
            const puff = this.puffs[this.next++ % this.puffs.length];
            const angle = (i / count) * Math.PI * 2 + i;
            puff.mesh.position.copy(at);
            puff.speed.set(Math.cos(angle) * (0.5 + (i % 4) * 0.35), 0.2 + (i % 5) * 0.28, Math.sin(angle) * (0.5 + (i % 4) * 0.35));
            puff.age = 0;
        }
    }

    update(dt: number) {
        for (const { mesh, speed, age } of this.puffs) {
            if (age > 1.1) {
                mesh.visible = false;
                continue;
            }
            mesh.visible = true;
            mesh.position.addScaledVector(speed, dt);
            speed.multiplyScalar(Math.exp(-dt * 3.2));
            // It swells, then thins out to nothing.
            const life = age / 1.1;
            mesh.scale.setScalar(Math.max(0.001, 0.085 * Math.sin(Math.PI * Math.min(1, 0.12 + life * 0.88)) ** 0.8));
        }
        this.puffs.forEach((puff) => (puff.age += dt));
    }

    dispose() {
        this.shape.dispose();
        this.material.dispose();
    }
}
