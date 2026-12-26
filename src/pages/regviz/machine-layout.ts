import type { Machine } from './regex-engine';

// Places a machine on a flat table: x runs right, y runs down. The 3D scene
// and the flat SVG version both draw from this.

export interface Point { x: number; y: number }
/** A cubic curve between two discs, trimmed to their rims. */
export interface Route { a: Point; b: Point; c: Point; d: Point; label: Point; labelWidth: number }
export interface Layout { nodes: Point[]; routes: Route[]; box: { x0: number; y0: number; x1: number; y1: number } }

export const RADIUS = 0.5;
const ROW_GAP = 1.75;
const TILE_H = 0.42;

export const tileWidth = (label: string) => Math.max(0.46, 0.25 + [...label].length * 0.165);

export const along = ({ a, b, c, d }: Route, t: number): Point => {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return { x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x, y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y };
};

// Column for each state: longest way in for the NFA (so branches line up),
// fewest steps for the others. Edges that loop back are ignored.
function columns(m: Machine): number[] {
    const out = m.states.map((_, s) => [...new Set(m.edges.filter((e) => e.from === s && e.to !== s).map((e) => e.to))]);
    const rank = m.states.map(() => 0);
    if (m.stage !== 'nfa') {
        const seen = new Set([m.start]);
        for (let wave = [m.start], r = 0; wave.length; r++) {
            wave.forEach((s) => { rank[s] = r; });
            wave = [...new Set(wave.flatMap((s) => out[s]))].filter((s) => !seen.has(s));
            wave.forEach((s) => seen.add(s));
        }
        return rank;
    }
    const order: number[] = [];
    const mark = m.states.map(() => 0);
    const back = new Set<string>();
    const visit = (s: number) => {
        mark[s] = 1;
        for (const t of out[s]) {
            if (mark[t] === 1) back.add(`${s},${t}`);
            else if (!mark[t]) visit(t);
        }
        mark[s] = 2;
        order.unshift(s);
    };
    visit(m.start);
    for (const s of order) for (const t of out[s]) if (!back.has(`${s},${t}`)) rank[t] = Math.max(rank[t], rank[s] + 1);
    return rank;
}

export function layoutMachine(m: Machine, upright: boolean): Layout {
    const rank = columns(m);
    const cols: number[][] = [];
    m.states.forEach((_, s) => (cols[rank[s]] ??= []).push(s));

    // Order each column by where its neighbours sit.
    const slot = m.states.map(() => 0);
    const place = () => cols.forEach((col) => col.forEach((s, i) => { slot[s] = i - (col.length - 1) / 2; }));
    place();
    for (let sweep = 0; sweep < 6; sweep++) {
        cols.forEach((col, r) => {
            const pull = new Map(col.map((s) => {
                const near = m.edges.flatMap((e) => (e.to === s && rank[e.from] < r ? [slot[e.from]] : sweep % 2 && e.from === s && rank[e.to] > r ? [slot[e.to]] : []));
                return [s, near.length ? near.reduce((x, y) => x + y, 0) / near.length : slot[s]];
            }));
            col.sort((x, y) => pull.get(x)! - pull.get(y)!);
        });
        place();
    }

    const widest = cols.map((_, r) => Math.max(0.46, ...m.edges.filter((e) => Math.min(rank[e.from], rank[e.to]) <= r && Math.max(rank[e.from], rank[e.to]) === r + 1).map((e) => tileWidth(e.label))));
    const at: number[] = [0];
    // Upright tables stack columns downwards, where labels need less room.
    cols.forEach((_, r) => { at[r + 1] = at[r] + (upright ? 1.75 : 1.7 + Math.min(1.5, widest[r])); });
    const across = upright ? 1.9 : ROW_GAP;
    const nodes = m.states.map((_, s): Point => {
        const main = at[rank[s]];
        // Columns with one state sit slightly off line so long skips can pass.
        const side = slot[s] * across;
        return upright ? { x: side, y: main } : { x: main, y: side };
    });

    // Route the simplest edges first, each taking the calmest free path.
    const routes: Route[] = new Array(m.edges.length);
    const drawn: { route: Route; pts: Point[] }[] = [];
    const middle = nodes.reduce((p, n) => ({ x: p.x + n.x / nodes.length, y: p.y + n.y / nodes.length }), { x: 0, y: 0 });
    const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

    const options = (from: number, to: number, labelWidth: number): Route[] => {
        const p = nodes[from];
        const q = nodes[to];
        if (from === to) {
            return Array.from({ length: 12 }, (_, k) => {
                const th = (k * Math.PI) / 6;
                const spot = (angle: number, r: number) => ({ x: p.x + Math.cos(angle) * r, y: p.y + Math.sin(angle) * r });
                const r: Route = { a: spot(th - 0.55, RADIUS), b: spot(th - 0.62, 1.72), c: spot(th + 0.62, 1.72), d: spot(th + 0.55, RADIUS), label: p, labelWidth };
                r.label = along(r, 0.5);
                return r;
            });
        }
        const len = gap(p, q);
        const n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
        return [0, 0.75, -0.75, 1.3, -1.3, 2, -2, 2.8, -2.8, 3.8, -3.8, 5, -5].map((bow) => {
            const mid = { x: (p.x + q.x) / 2 + n.x * bow, y: (p.y + q.y) / 2 + n.y * bow };
            const rim = (o: Point) => { const l = gap(o, mid) || 1; return { x: o.x + ((mid.x - o.x) / l) * RADIUS, y: o.y + ((mid.y - o.y) / l) * RADIUS }; };
            const a = rim(p);
            const d = rim(q);
            const r: Route = {
                a, d, labelWidth, label: mid,
                b: { x: a.x + (mid.x - a.x) * 0.667, y: a.y + (mid.y - a.y) * 0.667 },
                c: { x: d.x + (mid.x - d.x) * 0.667, y: d.y + (mid.y - d.y) * 0.667 },
            };
            r.label = along(r, 0.5);
            return r;
        });
    };
    const clash = (l: Point, w: number, p: Point, pw: number, ph: number) => Math.abs(l.x - p.x) < (w + pw) / 2 && Math.abs(l.y - p.y) < (TILE_H + ph) / 2;

    m.edges
        .map((e, k) => ({ e, k, size: e.from === e.to ? 100 : gap(nodes[e.from], nodes[e.to]) }))
        .sort((x, y) => x.size - y.size)
        .forEach(({ e, k }) => {
            const w = tileWidth(e.label);
            let best = Infinity;
            let choice: { route: Route; pts: Point[] } | null = null;
            for (const route of options(e.from, e.to, w)) {
                const pts = Array.from({ length: 13 }, (_, i) => along(route, i / 12));
                let cost = e.from === e.to
                    ? -0.08 * gap(route.label, middle)
                    : gap(route.label, { x: (nodes[e.from].x + nodes[e.to].x) / 2, y: (nodes[e.from].y + nodes[e.to].y) / 2 }) * 0.9;
                // Keep loops clear of the arrow into the start.
                const mark = { x: nodes[m.start].x - (upright ? 0 : 0.85), y: nodes[m.start].y - (upright ? 0.85 : 0) };
                if (pts.some((p) => gap(p, mark) < 0.4)) cost += 4;
                nodes.forEach((n, s) => {
                    if (s !== e.from && s !== e.to) for (const p of pts) if (gap(p, n) < RADIUS + 0.24) cost += 3;
                    if (clash(route.label, w, n, RADIUS * 2 + 0.25, RADIUS * 2 + 0.25)) cost += 5;
                });
                for (const other of drawn) {
                    if (clash(route.label, w + 0.1, other.route.label, other.route.labelWidth, TILE_H + 0.1)) cost += 8;
                    for (let i = 1; i < 12; i++) {
                        if (clash(pts[i], 0.05, other.route.label, other.route.labelWidth, 0)) cost += 1;
                        if (clash(other.pts[i], 0.05, route.label, w, 0)) cost += 1;
                        for (let j = 1; j < 12; j++) if (gap(pts[i], other.pts[j]) < 0.2) cost += 0.3;
                    }
                }
                if (cost < best) { best = cost; choice = { route, pts }; }
            }
            routes[k] = choice!.route;
            drawn.push(choice!);
        });

    const xs = [...nodes.flatMap((n) => [n.x - RADIUS, n.x + RADIUS]), ...drawn.flatMap((d) => [...d.pts.map((p) => p.x), d.route.label.x - d.route.labelWidth / 2, d.route.label.x + d.route.labelWidth / 2])];
    const ys = [...nodes.flatMap((n) => [n.y - RADIUS, n.y + RADIUS]), ...drawn.flatMap((d) => [...d.pts.map((p) => p.y), d.route.label.y - TILE_H / 2, d.route.label.y + TILE_H / 2])];
    // Leave room for the arrow that marks the start.
    const s = nodes[m.start];
    if (upright) ys.push(s.y - RADIUS - 0.6); else xs.push(s.x - RADIUS - 0.6);
    return { nodes, routes, box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } };
}
