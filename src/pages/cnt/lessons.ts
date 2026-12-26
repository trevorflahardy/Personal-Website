// ── Lesson one: a stack you can overflow ────────────────────────────────────
// A simplified 32-bit stack frame. Addresses are examples, written the way
// memory holds them, with the lowest byte first.

export const BUFFER = 8;
export type Zone = 'name' | 'guard' | 'frame' | 'return';
export interface Cell { zone: Zone; at: number; byte: number | null; written: boolean }

const GUARD = [0x00, 0xc7, 0x3a, 0x5f];
const FRAME = [0xa8, 0xf6, 0xff, 0xbf];
const RETURN = [0x56, 0x92, 0x04, 0x08];

export const limit = (guard: boolean) => (guard ? 19 : 15);
export const clean = (text: string, guard: boolean) => text.replace(/[^\x20-\x7e]/g, '').slice(0, limit(guard));

export const layout = (text: string, guard: boolean): Cell[] => {
    const cells: Cell[] = [
        ...Array.from({ length: BUFFER }, (_, at): Cell => ({ zone: 'name', at, byte: null, written: false })),
        ...(guard ? GUARD.map((byte, at): Cell => ({ zone: 'guard', at, byte, written: false })) : []),
        ...FRAME.map((byte, at): Cell => ({ zone: 'frame', at, byte, written: false })),
        ...RETURN.map((byte, at): Cell => ({ zone: 'return', at, byte, written: false })),
    ];
    if (text) [...text].map((c) => c.charCodeAt(0)).concat(0).forEach((byte, i) => Object.assign(cells[i], { byte, written: true }));
    return cells;
};

const address = (cells: Cell[]) => `0x${cells.filter((c) => c.zone === 'return').map((c) => c.byte!.toString(16).padStart(2, '0')).reverse().join('')}`;
export const HOME = `0x${[...RETURN].reverse().map((b) => b.toString(16).padStart(2, '0')).join('')}`;

export type Outcome = 'fine' | 'bent' | 'hijacked' | 'caught';
export const run = (text: string, guard: boolean): { outcome: Outcome; title: string; detail: string } => {
    const cells = layout(text, guard);
    const letters = text.length;
    const guardHurt = cells.filter((c) => c.zone === 'guard').some((c) => c.byte !== GUARD[c.at]);
    const frameHurt = cells.filter((c) => c.zone === 'frame').some((c) => c.byte !== FRAME[c.at]);
    const to = address(cells);
    if (guardHurt) {
        return { outcome: 'caught', title: 'Caught by the guard', detail: 'The guard bytes don’t match the ones the program saved earlier, so it stops itself before it can jump anywhere. The attacker gets a crash, not control.' };
    }
    if (to !== HOME) {
        const own = cells.filter((c) => c.zone === 'return' && c.written && c.byte).map((c) => String.fromCharCode(c.byte!)).join('');
        return {
            outcome: 'hijacked',
            title: `The program jumps to ${to}`,
            detail: own.length > 1
                ? `That address is your own text, “${own}”, with the bytes read back to front. An attacker would type an address that holds something useful to them.`
                : 'It should have gone back to main. You changed part of the address, so it lands somewhere it was never meant to be.',
        };
    }
    if (frameHurt) {
        return { outcome: 'bent', title: 'It gets back, then goes wrong', detail: 'The return address survived. The saved frame pointer didn’t, so main comes back and looks for its variables in the wrong place.' };
    }
    if (letters === BUFFER) {
        return { outcome: 'fine', title: 'One too many, and you got lucky', detail: 'The zero that ends your text spilled onto the guard. The guard’s first byte is a zero already, so nothing changed.' };
    }
    return {
        outcome: 'fine',
        title: 'It fits',
        detail: letters
            ? `${letters} letter${letters === 1 ? '' : 's'}, plus the zero that ends the text, take${letters === 0 ? 's' : ''} ${letters + 1} of the 8 bytes. The function goes back to main at ${HOME}.`
            : `Nothing was copied, so the function goes back to main at ${HOME}.`,
    };
};

export const samples = (guard: boolean) => [
    { label: 'A short name', text: 'Sam' },
    { label: 'Eight letters', text: 'Penelope' },
    { label: 'Far too many', text: guard ? 'AAAAAAAAGGGGBBBBHACK'.slice(0, 19) : 'AAAAAAAABBBBHAC' },
];

// ── Lesson two: who may read and write what ─────────────────────────────────

export type Model = 'blp' | 'biba';
export type Move = 'read' | 'write';
export const levels = ['Top', 'Middle', 'Bottom'];
export const models: Record<Model, { name: string; goal: string }> = {
    blp: { name: 'Bell-LaPadula', goal: 'Keep secrets from leaking down.' },
    biba: { name: 'Biba', goal: 'Keep bad information from spreading up.' },
};
export const judge = (model: Model, move: Move, level: number): { ok: boolean; why: string } => {
    const where = level === 1 ? 'same' : level === 0 ? 'above' : 'below';
    if (where === 'same') return { ok: true, why: 'It’s your own level, so both models let you.' };
    if (model === 'blp') {
        if (move === 'read') return where === 'above' ? { ok: false, why: 'You aren’t cleared for that. No reading up.' } : { ok: true, why: 'You’re cleared for more than this already.' };
        return where === 'above' ? { ok: true, why: 'You can pass something up, even if you can’t read what’s there.' } : { ok: false, why: 'You could copy a secret down to people who shouldn’t see it. No writing down.' };
    }
    if (move === 'read') return where === 'above' ? { ok: true, why: 'It’s more trustworthy than your own work, so it can’t taint it.' } : { ok: false, why: 'You might rely on something nobody checked. No reading down.' };
    return where === 'above' ? { ok: false, why: 'People up there trust their files, and yours are less certain. No writing up.' } : { ok: true, why: 'What you know is at least as reliable as what’s there.' };
};

// ── The quiz ────────────────────────────────────────────────────────────────

export interface Question { ask: string; options: string[]; answer: number; because: string }
export const quiz: Question[] = [
    {
        ask: 'A program checks that a file is safe, then opens it a moment later. An attacker swaps the file in between. What’s this called?',
        options: ['Defense in depth', 'TOCTOU', 'Phishing'],
        answer: 1,
        because: 'Time of check to time of use. The check was right, but it was out of date by the time it mattered.',
    },
    {
        ask: 'Someone floods a site until nobody can load it. Which part of the CIA triad did they attack?',
        options: ['Confidentiality', 'Integrity', 'Availability'],
        answer: 2,
        because: 'Nothing leaked and nothing was changed. People just couldn’t get to it.',
    },
    {
        ask: 'You trick a program that has more permissions than you into using them for you. What have you made it?',
        options: ['A confused deputy', 'A stack guard', 'An enforcer'],
        answer: 0,
        because: 'The deputy has real authority. It’s confused about whose request it’s carrying out.',
    },
    {
        ask: 'ASLR loads a program’s memory at random addresses. How does that help against the overflow you just did?',
        options: ['It makes the buffer bigger', 'It stops the text from being copied', 'It makes a useful address hard to guess'],
        answer: 2,
        because: 'You can still overwrite the return address. You just don’t know what to write there.',
    },
];

export const topics = [
    'Policies, mechanisms and traces', 'The CIA triad, safety and liveness', 'Enforcers, and what they can prove',
    'Preventing, detecting and containing', 'Secure design principles', 'Attack vectors', 'Access control', 'Memory and buffers',
];

const base = `${import.meta.env.BASE_URL}cnt_4419_study_hub/`;
export const shots = {
    home: `${base}homepage.png`,
    quiz: `${base}ai_quiz_gen_question.png`,
    question: `${base}ai_flashcard_question.png`,
    answer: `${base}ai_flashcard_answer.png`,
};
