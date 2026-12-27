import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { GOAL, RIVALS, type Match } from "./match";

const WIDE = 768;
const HIGH = 320;

/** The board above the fence: who plays, the score, and what just happened. */
export class Scoreboard {
    readonly group = new Group();
    private readonly context: CanvasRenderingContext2D;
    private readonly texture: CanvasTexture;
    private readonly face: MeshStandardMaterial;
    private readonly wood = new MeshStandardMaterial({ color: 0x26282d, roughness: 0.6 });
    private drawn = -1;

    constructor() {
        const canvas = document.createElement("canvas");
        canvas.width = WIDE;
        canvas.height = HIGH;
        this.context = canvas.getContext("2d")!;
        this.texture = new CanvasTexture(canvas);
        this.texture.colorSpace = SRGBColorSpace;
        this.texture.anisotropy = 4;
        // It is lit from inside, so it reads the same by day and by night.
        this.face = new MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: this.texture, roughness: 0.5 });
        const face = new Mesh(new PlaneGeometry(2.88, 1.2), this.face);
        face.position.z = 0.056;
        const back = new Mesh(new BoxGeometry(3, 1.32, 0.1), this.wood);
        this.group.add(back, face);
        for (const x of [-1.1, 1.1]) {
            const leg = new Mesh(new CylinderGeometry(0.035, 0.035, 1.6, 10), this.wood);
            leg.position.set(x, -1.3, -0.02);
            this.group.add(leg);
        }
        this.group.traverse((node) => (node.castShadow = true));
    }

    /** Draws it again, if there is something new to say. */
    show({ score, games, server, rival, note, changes }: Match) {
        if (changes === this.drawn) return;
        this.drawn = changes;
        const { context: c } = this;
        const font = (size: number, weight = 600) => (c.font = `${weight} ${size}px Inter, -apple-system, "Segoe UI", sans-serif`);
        c.fillStyle = "#10231c";
        c.fillRect(0, 0, WIDE, HIGH);
        c.textBaseline = "middle";
        const rows = [
            { name: "Trev", color: "#f08a6c" },
            { name: RIVALS[rival].name, color: `#${RIVALS[rival].color.toString(16).padStart(6, "0")}` },
        ];
        rows.forEach(({ name, color }, i) => {
            const y = 58 + i * 92;
            c.fillStyle = color;
            c.fillRect(28, y - 30, 10, 60);
            c.fillStyle = "#fff";
            c.textAlign = "left";
            font(54);
            c.fillText(name, 62, y + 3);
            if (server === i) {
                c.fillStyle = "#dcf23c";
                c.beginPath();
                c.arc(500, y, 13, 0, Math.PI * 2);
                c.fill();
            }
            c.fillStyle = "rgb(255 255 255 / 0.6)";
            c.textAlign = "center";
            font(38, 500);
            c.fillText(String(games[i]), 578, y + 3);
            c.fillStyle = "#fff";
            font(82, 700);
            c.fillText(String(score[i]), 682, y + 4);
        });
        c.fillStyle = "rgb(255 255 255 / 0.16)";
        c.fillRect(28, 204, WIDE - 56, 2);
        c.textAlign = "left";
        c.fillStyle = "#dcf23c";
        font(50);
        c.fillText(note, 30, 263);
        c.textAlign = "right";
        c.fillStyle = "rgb(255 255 255 / 0.6)";
        font(32, 500);
        c.fillText(`First to ${GOAL}`, WIDE - 30, 264);
        this.texture.needsUpdate = true;
    }

    dispose() {
        this.group.traverse((node) => node instanceof Mesh && node.geometry.dispose());
        this.texture.dispose();
        this.face.dispose();
        this.wood.dispose();
    }
}
