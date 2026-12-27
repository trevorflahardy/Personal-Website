// A small regex compiler: pattern -> syntax tree -> Thompson NFA -> subset
// construction -> smallest DFA. Matching always means the whole string.

type CharSet = [number, number][]; // sorted, disjoint, inclusive code point ranges

type Node =
    | { type: 'empty' }
    | { type: 'chars'; set: CharSet; label: string }
    | { type: 'cat' | 'alt'; parts: Node[] }
    | { type: 'star' | 'plus' | 'opt'; body: Node };

export interface Edge { from: number; to: number; label: string; set: CharSet | null } // null set = free move (epsilon)
export type StageId = 'nfa' | 'dfa' | 'min';
export interface Machine {
    stage: StageId;
    start: number;
    states: { accept: boolean; from: number[] }[]; // `from` lists the states of the previous stage it stands for
    edges: Edge[];
}

export class PatternError extends Error {
    constructor(message: string, readonly at: number) { super(message); }
}

const MAX = 0x10ffff;
const cp = (c: string) => c.codePointAt(0)!;

const normalise = (set: CharSet): CharSet => {
    const out: CharSet = [];
    for (const [a, b] of [...set].sort((x, y) => x[0] - y[0])) {
        const last = out[out.length - 1];
        if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
        else out.push([a, b]);
    }
    return out;
};
const invert = (set: CharSet): CharSet => {
    const out: CharSet = [];
    let next = 0;
    for (const [a, b] of normalise(set)) {
        if (a > next) out.push([next, a - 1]);
        next = b + 1;
    }
    if (next <= MAX) out.push([next, MAX]);
    return out;
};
const has = (set: CharSet, c: number) => set.some(([a, b]) => c >= a && c <= b);

const DIGIT: CharSet = [[48, 57]];
const WORD: CharSet = [[48, 57], [65, 90], [95, 95], [97, 122]];
const SPACE: CharSet = [[9, 13], [32, 32], [0xa0, 0xa0], [0x1680, 0x1680], [0x2000, 0x200a], [0x2028, 0x2029], [0x202f, 0x202f], [0x205f, 0x205f], [0x3000, 0x3000], [0xfeff, 0xfeff]];
const NEWLINE: CharSet = [[10, 10], [13, 13], [0x2028, 0x2029]];
const CLASSES: Record<string, CharSet> = { d: DIGIT, w: WORD, s: SPACE, D: invert(DIGIT), W: invert(WORD), S: invert(SPACE) };
const CONTROLS: Record<string, number> = { n: 10, r: 13, t: 9, f: 12, v: 11 };

const NAMES: [CharSet, string][] = [
    [WORD, 'letter, digit, _'], [invert(WORD), 'not \\w'], [SPACE, 'space'], [invert(SPACE), 'not space'],
    [invert(DIGIT), 'not 0-9'], [invert(NEWLINE), 'anything'], [invert([]), 'anything'],
];
const glyph = (c: number) => ({ 32: 'space', 45: 'dash', 46: 'dot', 9: 'tab', 10: 'newline', 13: 'return' }[c] ?? String.fromCodePoint(c));

function describe(set: CharSet): string {
    const key = JSON.stringify(set);
    const named = NAMES.find(([s]) => JSON.stringify(s) === key);
    if (named) return named[1];
    if (set[set.length - 1][1] === MAX) return `not ${describe(invert(set))}`;
    const bits = set.flatMap(([a, b]) => (a === b ? [glyph(a)] : b === a + 1 ? [glyph(a), glyph(b)] : [`${glyph(a)}-${glyph(b)}`]));
    return bits.length > 4 ? `${bits.slice(0, 3).join(', ')}, …` : bits.join(', ');
}

// ---------- Pattern to tree ----------

export function parse(pattern: string): Node {
    const chars = [...pattern];
    let i = 0;
    const fail = (message: string, at = i): never => { throw new PatternError(message, at); };
    const chars1 = (set: CharSet): Node => ({ type: 'chars', set, label: describe(set) });
    const single = (c: string): Node => chars1([[cp(c), cp(c)]]);

    function escape(inClass: boolean): CharSet {
        const at = i++;
        const c = chars[i];
        if (c === undefined) return fail('The backslash at the end needs a character after it.', at);
        i++;
        if (CLASSES[c]) return CLASSES[c];
        if (c in CONTROLS) return [[CONTROLS[c], CONTROLS[c]]];
        if (/[1-9]/.test(c)) return fail(`\\${c} refers back to an earlier group. No finite machine can remember that much.`, at);
        if (inClass && c === 'b') return [[8, 8]];
        if (/[A-Za-z0-9]/.test(c)) return fail(`\\${c} isn’t supported here.`, at);
        return [[cp(c), cp(c)]];
    }

    function bracket(): Node {
        const open = i++;
        const negated = chars[i] === '^';
        if (negated) i++;
        const set: CharSet = [];
        while (chars[i] !== ']') {
            if (i >= chars.length) fail('This square bracket never closes.', open);
            const at = i;
            const one = (): CharSet => (chars[i] === '\\' ? escape(true) : [[cp(chars[i]), cp(chars[i++])]]);
            const lo = one();
            if (chars[i] === '-' && chars[i + 1] !== ']' && i + 1 < chars.length) {
                i++;
                const hi = one();
                const wide = (s: CharSet) => s.length !== 1 || s[0][0] !== s[0][1];
                if (wide(lo) || wide(hi)) fail('A range needs a single character on each side.', at);
                if (lo[0][0] > hi[0][0]) fail(`This range runs backwards. Try ${glyph(hi[0][0])}-${glyph(lo[0][0])}.`, at);
                set.push([lo[0][0], hi[0][0]]);
            } else set.push(...lo.map(([a, b]): [number, number] => [a, b]));
        }
        i++;
        if (!set.length) fail('These square brackets are empty, so nothing could match.', open);
        const final = negated ? invert(set) : normalise(set);
        if (!final.length) fail('This leaves no characters to match.', open);
        return chars1(final);
    }

    function atom(): Node {
        const at = i;
        const c = chars[i];
        if (c === '(') {
            i++;
            if (chars[i] === '?') {
                if (chars[i + 1] === ':') i += 2;
                else fail('Lookaheads and named groups aren’t supported here. Plain brackets are fine.', at);
            }
            const body = either();
            if (chars[i] !== ')') fail('This bracket never closes.', at);
            i++;
            return body;
        }
        if (c === '[') return bracket();
        if (c === '\\') return chars1(escape(false));
        if (c === '.') { i++; return chars1(invert(NEWLINE)); }
        if (c === '^' || c === '$') return fail(`No need for ${c} here. The machine always reads the whole string.`);
        if (c === '{') return fail('Counted repeats aren’t supported. Write it out, like aaa for a{3}.');
        i++;
        return single(c);
    }

    function repeated(): Node {
        if ('*+?'.includes(chars[i])) fail(`${chars[i]} needs something in front of it to repeat.`);
        const body = atom();
        const op = chars[i];
        if (op === '{') fail('Counted repeats aren’t supported. Write it out, like aaa for a{3}.');
        if (op !== '*' && op !== '+' && op !== '?') return body;
        i++;
        if (i < chars.length && '*+?'.includes(chars[i])) fail(`Two repeats in a row. ${op} on its own is enough.`);
        return { type: op === '*' ? 'star' : op === '+' ? 'plus' : 'opt', body };
    }

    function sequence(): Node {
        const parts: Node[] = [];
        while (i < chars.length && chars[i] !== '|' && chars[i] !== ')') parts.push(repeated());
        return parts.length === 0 ? { type: 'empty' } : parts.length === 1 ? parts[0] : { type: 'cat', parts };
    }

    function either(): Node {
        const parts = [sequence()];
        while (chars[i] === '|') { i++; parts.push(sequence()); }
        return parts.length === 1 ? parts[0] : { type: 'alt', parts };
    }

    const tree = either();
    if (i < chars.length) fail('This closing bracket has no partner.');
    return tree;
}

// ---------- Tree to NFA (Thompson) ----------

function toNfa(tree: Node): Machine {
    let count = 0;
    const edges: Edge[] = [];
    const state = () => count++;
    const link = (from: number, to: number, set: CharSet | null = null, label = 'ε') => edges.push({ from, to, set, label });

    // Builds a fragment that begins at `from` and returns its last state.
    function build(n: Node, from: number): number {
        switch (n.type) {
            case 'empty': { const to = state(); link(from, to); return to; }
            case 'chars': { const to = state(); link(from, to, n.set, n.label); return to; }
            case 'cat': return n.parts.reduce((at, part) => build(part, at), from);
            case 'alt': {
                const ends = n.parts.map((part) => { const s = state(); link(from, s); return build(part, s); });
                const to = state();
                ends.forEach((e) => link(e, to));
                return to;
            }
            default: {
                const s = state();
                link(from, s);
                const e = build(n.body, s);
                const to = state();
                link(e, to);
                if (n.type !== 'opt') link(e, s);
                if (n.type !== 'plus') link(from, to);
                return to;
            }
        }
    }
    const start = state();
    const accept = build(tree, start);
    return { stage: 'nfa', start, edges, states: Array.from({ length: count }, (_, s) => ({ accept: s === accept, from: [] })) };
}

// ---------- NFA to DFA (subset construction) ----------

const MAX_STATES = 600;

function closure(m: Machine, seeds: Iterable<number>): number[] {
    const seen = new Set(seeds);
    const todo = [...seen];
    while (todo.length) {
        const s = todo.pop()!;
        for (const e of m.edges) if (e.from === s && !e.set && !seen.has(e.to)) { seen.add(e.to); todo.push(e.to); }
    }
    return [...seen].sort((a, b) => a - b);
}

// Splits every character the pattern mentions into groups the machine can't tell apart.
function alphabet(m: Machine): CharSet[] {
    const sets = m.edges.flatMap((e) => (e.set ? [e.set] : []));
    const cuts = [...new Set(sets.flatMap((s) => s.flatMap(([a, b]) => [a, b + 1])))].sort((a, b) => a - b);
    const groups = new Map<string, CharSet>();
    for (let k = 0; k < cuts.length - 1; k++) {
        const key = sets.map((s) => (has(s, cuts[k]) ? 1 : 0)).join('');
        if (!key.includes('1')) continue;
        const group = groups.get(key) ?? [];
        group.push([cuts[k], cuts[k + 1] - 1]);
        groups.set(key, group);
    }
    return [...groups.values()].map(normalise);
}

type Table = number[][]; // table[state][symbol], -1 when there is no move

function toEdges(table: Table, symbols: CharSet[]): Edge[] {
    return table.flatMap((row, from) => {
        const byTarget = new Map<number, CharSet>();
        row.forEach((to, k) => { if (to >= 0) byTarget.set(to, [...(byTarget.get(to) ?? []), ...symbols[k].map(([a, b]): [number, number] => [a, b])]); });
        return [...byTarget].map(([to, raw]) => { const set = normalise(raw); return { from, to, set, label: describe(set) }; });
    });
}

function toDfa(nfa: Machine, symbols: CharSet[]): { dfa: Machine; table: Table } {
    const subsets = [closure(nfa, [nfa.start])];
    const index = new Map([[subsets[0].join(), 0]]);
    const table: Table = [];
    for (let s = 0; s < subsets.length; s++) {
        if (subsets.length > MAX_STATES) throw new PatternError('That pattern needs hundreds of states. Try a shorter one.', 0);
        table.push(symbols.map(([[c]]) => {
            const next = closure(nfa, nfa.edges.filter((e) => e.set && subsets[s].includes(e.from) && has(e.set, c)).map((e) => e.to));
            if (!next.length) return -1;
            const key = next.join();
            if (!index.has(key)) { index.set(key, subsets.length); subsets.push(next); }
            return index.get(key)!;
        }));
    }
    const states = subsets.map((from) => ({ from, accept: from.some((s) => nfa.states[s].accept) }));
    return { table, dfa: { stage: 'dfa', start: 0, states, edges: toEdges(table, symbols) } };
}

// ---------- DFA to its smallest form (partition refinement) ----------

function minimise(dfa: Machine, table: Table, symbols: CharSet[]): Machine {
    let group: number[] = dfa.states.map((s) => (s.accept ? 1 : 0));
    let size = new Set(group).size;
    for (;;) {
        const ids = new Map<string, number>();
        group = table.map((row, s) => {
            const key = [group[s], ...row.map((t) => (t < 0 ? -1 : group[t]))].join();
            if (!ids.has(key)) ids.set(key, ids.size);
            return ids.get(key)!;
        });
        if (ids.size === size) break;
        size = ids.size;
    }
    const members: number[][] = Array.from({ length: size }, () => []);
    group.forEach((g, s) => members[g].push(s));
    const small = members.map(([s]) => table[s].map((t) => (t < 0 ? -1 : group[t])));
    return {
        stage: 'min',
        start: group[dfa.start],
        states: members.map((from) => ({ from, accept: dfa.states[from[0]].accept })),
        edges: toEdges(small, symbols),
    };
}

export function compile(pattern: string): Record<StageId, Machine> {
    const nfa = toNfa(parse(pattern));
    if (nfa.states.length > MAX_STATES) throw new PatternError('That pattern needs hundreds of states. Try a shorter one.', 0);
    const symbols = alphabet(nfa);
    const { dfa, table } = toDfa(nfa, symbols);
    return { nfa, dfa, min: minimise(dfa, table, symbols) };
}

// ---------- Running a string ----------

export interface Phase {
    char: number; // characters read once this phase is over
    moves: number[]; // edges travelled, by index
    active: number[]; // states occupied afterwards
    lost?: boolean; // nothing accepts this character
}

export function run(m: Machine, text: string): { phases: Phase[]; accepted: boolean } {
    const phases: Phase[] = [];
    let active = [m.start];
    const spread = (char: number) => {
        for (let wave = active; wave.length;) {
            const moves: number[] = [];
            const next: number[] = [];
            m.edges.forEach((e, k) => {
                if (e.set || !wave.includes(e.from) || active.includes(e.to)) return;
                moves.push(k);
                if (!next.includes(e.to)) next.push(e.to);
            });
            if (!moves.length) return;
            active = [...active, ...next];
            wave = next;
            phases.push({ char, moves, active });
        }
    };
    spread(0);
    let read = 0;
    for (const c of text) {
        read++;
        const moves = m.edges.flatMap((e, k) => (e.set && active.includes(e.from) && has(e.set, cp(c)) ? [k] : []));
        if (!moves.length) { phases.push({ char: read, moves, active, lost: true }); return { phases, accepted: false }; }
        active = [...new Set(moves.map((k) => m.edges[k].to))];
        phases.push({ char: read, moves, active });
        spread(read);
    }
    return { phases, accepted: active.some((s) => m.states[s].accept) };
}
