import type { Machine } from './regex-engine';

// Draws a machine the way a transit map is drawn: stations in columns, and
// track that only runs straight or at 45 degrees.

export interface Point { x: number; y: number }
export interface Track { points: Point[]; d: string; label: Point; color: number }
export interface TransitMap { stations: Point[]; tracks: Track[]; box: { x: number; y: number; w: number; h: number } }

const GAP = 1.9;
const ROW = 1.35;
const CORNER = 0.32;

const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

// Fewest rides from the start. The first draft uses the longest way in
// instead, so its branches line up.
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

function rounded(points: Point[]): string {
    let d = `M${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
        const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
        const cut = (p: Point) => {
            const r = Math.min(CORNER, gap(p, b) / 2) / (gap(p, b) || 1);
            return `${b.x + (p.x - b.x) * r} ${b.y + (p.y - b.y) * r}`;
        };
        d += `L${cut(a)}Q${b.x} ${b.y} ${cut(c)}`;
    }
    const last = points[points.length - 1];
    return `${d}L${last.x} ${last.y}`;
}

/** Points spread evenly along the track, corners left square. */
function sample(points: Point[], n: number): Point[] {
    const legs = points.slice(1).map((p, i) => gap(points[i], p));
    const total = legs.reduce((a, b) => a + b, 0);
    return Array.from({ length: n + 1 }, (_, k) => {
        let left = (total * k) / n;
        let i = 0;
        while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
        const t = legs[i] ? Math.min(1, left / legs[i]) : 0;
        return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t };
    });
}

export function layoutMap(m: Machine, upright = false): TransitMap {
    const rank = columns(m);
    const cols: number[][] = [];
    m.states.forEach((_, s) => (cols[rank[s]] ??= []).push(s));

    // Stations in a column sit near the ones they connect to.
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
    const stations = m.states.map((_, s): Point => ({ x: rank[s] * GAP, y: slot[s] * ROW }));

    const options = (from: number, to: number): Point[][] => {
        const p = stations[from];
        const q = stations[to];
        if (from === to) {
            return [-1, 1].map((v) => [p, { x: p.x + 0.45, y: p.y + v * 0.45 }, { x: p.x + 0.45, y: p.y + v * 1.05 }, { x: p.x - 0.45, y: p.y + v * 1.05 }, { x: p.x - 0.45, y: p.y + v * 0.45 }, p]);
        }
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        if (dx === 0) {
            return [0, 0.6, -0.6, 1, -1].map((o) => {
                const v = Math.sign(dy) * Math.min(Math.abs(o), Math.abs(dy) / 2);
                return [p, { x: p.x + o, y: p.y + v }, { x: q.x + o, y: q.y - v }, q];
            });
        }
        const dir = Math.sign(dx);
        const levels = [...new Set([p.y, q.y, ...[0.8, 1.35, 1.9, 2.5, 3.2].flatMap((o) => [Math.min(p.y, q.y) - o, Math.max(p.y, q.y) + o])])];
        return levels.map((level) => {
            // Climb at 45 degrees, or steeper when there isn't the room.
            let up = Math.abs(level - p.y);
            let down = Math.abs(level - q.y);
            const room = Math.abs(dx) - 0.3;
            if (up + down > room) { const k = room / (up + down); up *= k; down *= k; }
            return [p, { x: p.x + dir * up, y: level }, { x: q.x - dir * down, y: level }, q].filter((n, i, all) => i === 0 || gap(n, all[i - 1]) > 0.01);
        });
    };

    const labels = [...new Set(m.edges.filter((e) => e.set).map((e) => e.label))];
    const tracks: Track[] = new Array(m.edges.length);
    const laid: { pts: Point[]; label: Point }[] = [];
    m.edges
        .map((e, k) => ({ e, k, size: e.from === e.to ? 1.5 : gap(stations[e.from], stations[e.to]) }))
        .sort((x, y) => x.size - y.size)
        .forEach(({ e, k }) => {
            let best = Infinity;
            let choice = { points: [] as Point[], pts: [] as Point[], label: stations[e.from] };
            for (const points of options(e.from, e.to)) {
                const pts = sample(points, 24);
                const label = pts[12];
                let cost = points.slice(1).reduce((sum, p, i) => sum + gap(points[i], p), 0) + points.length * 0.15;
                stations.forEach((n, s) => {
                    if (s !== e.from && s !== e.to && pts.some((p) => gap(p, n) < 0.5)) cost += 12;
                });
                for (const other of laid) {
                    if (gap(other.label, label) < 0.75) cost += 14;
                    for (let i = 3; i < 22; i++) {
                        if (gap(pts[i], other.label) < 0.38) cost += 2;
                        if (gap(other.pts[i], label) < 0.38) cost += 2;
                        if (other.pts.slice(3, 22).some((p) => gap(pts[i], p) < 0.16)) cost += 0.7;
                    }
                }
                if (cost < best) { best = cost; choice = { points, pts, label }; }
            }
            laid.push(choice);
            tracks[k] = { points: choice.points, d: '', label: choice.label, color: labels.indexOf(e.label) };
        });

    const turn = (p: Point): Point => (upright ? { x: -p.y, y: p.x } : p);
    tracks.forEach((t) => { t.points = t.points.map(turn); t.label = turn(t.label); t.d = rounded(t.points); });
    const placed = stations.map(turn);
    const all = [...placed, ...tracks.flatMap((t) => t.points)];
    const x = Math.min(...all.map((p) => p.x)) - 0.7;
    const y = Math.min(...all.map((p) => p.y)) - 0.7;
    return { stations: placed, tracks, box: { x, y, w: Math.max(...all.map((p) => p.x)) + 0.7 - x, h: Math.max(...all.map((p) => p.y)) + 0.7 - y } };
}
