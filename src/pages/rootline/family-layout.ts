import { partnerOf, people } from './family';
import type { Step } from './relationship';

export interface Point { x: number; y: number }
export interface Spot extends Point {
    /** End of the branch: midway between a couple, or the person themselves. */
    knot: Point;
    generation: number;
    lean: number;
}
/** Cubic curve from the parents' knot to the child's knot. */
export type Branch = [Point, Point, Point, Point];

const COUPLE = 0.31; // half the gap between partners
const RADII = [0, 1.45, 2.5, 3.5, 4.4];

// Fans the family out over the trunk. Tall screens get a narrower, higher fan.
export function layoutFamily(tall: boolean) {
    const spread = tall ? 0.95 : 1.34;
    const stretch = tall ? { x: 0.98, y: 1.12 } : { x: 1.8, y: 0.74 };
    const spots = new Map<string, Spot>();
    const branches = new Map<string, Branch>();
    const blood = people.filter((p) => !p.partnerOf);
    const kids = (id: string) => blood.filter((p) => p.parent === id);
    const room = (id: string): number => Math.max(partnerOf(id) ? 1.55 : 1, kids(id).reduce((n, k) => n + room(k.id), 0));

    const place = (id: string, from: number, to: number, generation: number) => {
        const lean = generation ? (from + to) / 2 : 0;
        const r = RADII[generation];
        const knot = { x: Math.sin(lean) * r * stretch.x, y: Math.cos(lean) * r * stretch.y };
        const partner = partnerOf(id);
        const gap = partner ? COUPLE : 0;
        // Partners sit on the outer side, away from the trunk.
        const side = lean < 0 ? 1 : -1;
        const tilt = Math.sin(lean) * -0.12;
        spots.set(id, { x: knot.x + gap * side, y: knot.y + tilt * gap * side, knot, generation, lean });
        if (partner) spots.set(partner, { x: knot.x - gap * side, y: knot.y - tilt * gap * side, knot, generation, lean });

        const parent = people.find((p) => p.id === id)!.parent;
        if (parent) {
            const start = spots.get(parent)!;
            const reach = Math.hypot(knot.x - start.knot.x, knot.y - start.knot.y) * 0.45;
            branches.set(id, [
                start.knot,
                { x: start.knot.x + Math.sin(start.lean) * reach, y: start.knot.y + Math.cos(start.lean) * reach },
                { x: knot.x - Math.sin(lean) * reach * 0.7, y: knot.y - Math.cos(lean) * reach * 0.7 },
                knot,
            ]);
        }
        const total = room(id);
        const own = kids(id).reduce((n, k) => n + room(k.id), 0);
        let at = from + ((to - from) * (1 - own / total)) / 2;
        for (const k of kids(id)) {
            const width = ((to - from) * room(k.id)) / total;
            place(k.id, at, at + width, generation + 1);
            at += width;
        }
    };
    place(blood[0].id, -spread, spread, 0);

    const xs = [...spots.values()].map((s) => s.x);
    const ys = [...spots.values()].map((s) => s.y);
    return { spots, branches, width: Math.max(...xs) - Math.min(...xs), top: Math.max(...ys) };
}

export type FamilyLayout = ReturnType<typeof layoutFamily>;

export const alongBranch = ([a, b, c, d]: Branch, t: number): Point => {
    const s = 1 - t;
    const [w0, w1, w2, w3] = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
    return { x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x, y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y };
};

/** The line a thread takes along the branches. `reached` marks where it meets each person. */
export function threadLine(path: Step[], { spots, branches }: FamilyLayout) {
    const line: Point[] = [];
    const reached: { id: string; index: number }[] = [];
    const steps = 18;
    path.forEach((step, i) => {
        const spot = spots.get(step.id)!;
        const last = path[i - 1];
        const next = path[i + 1];
        if (step.way === 'up' || step.way === 'down') {
            // The branch belongs to whichever of the two is the child.
            const child = step.way === 'up' ? last.id : step.id;
            const branch = branches.get(child) ?? branches.get(partnerOf(child)!)!;
            for (let s = 0; s <= steps; s++) line.push(alongBranch(branch, step.way === 'up' ? 1 - s / steps : s / steps));
        }
        // Stop at people only at the ends, at a turn, or next to a partner.
        const turns = !next || !last || next.way === 'partner' || step.way === 'partner';
        if (turns) line.push({ x: spot.x, y: spot.y });
        reached.push({ id: step.id, index: Math.max(0, line.length - 1) });
        if (turns && next && next.way !== 'partner') line.push(spot.knot);
    });
    return { line: line.filter((p, i) => !i || Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) > 1e-4 || reached.some((r) => r.index === i)), reached };
}
