// Follows the rules of the parser on Docuflow's custom-md-parser branch, and
// writes down what it decides at every character:
// - every character is one token
// - a hash starts a heading, wherever it is
// - two stars are bold and one underscore is italic, if they're closed in time

export type Kind = 'heading' | 'paragraph' | 'bold' | 'italic' | 'text';

export interface Piece {
    kind: Kind;
    level?: number;
    text?: string;
    open?: boolean;
    children?: Piece[];
}

export interface Step {
    /** The character under the reading head. */
    at: number;
    /** A character the parser looks ahead to. */
    peek?: number;
    say: string;
    /** Everything understood so far. */
    tree: Piece[];
}

const SAY = {
    text: 'Plain text. Keep collecting it.',
    space: 'A space. That’s text too.',
    oneStar: 'One star on its own. Mine only knows pairs, so it stays a star.',
    maybeBold: 'A star. The next one is a star too, so this might be bold.',
    bold: 'I looked ahead and found the closing pair. Bold starts here.',
    openStars: 'I looked ahead and nothing closes it. They’re just two stars.',
    boldEnds: 'A star inside bold, and another right behind it. That’s the end.',
    boldDone: 'That was the bold part.',
    italic: 'An underscore. I looked ahead and there’s one to close it, so this is italic.',
    openLine: 'An underscore, but nothing closes it. It’s just an underscore.',
    italicDone: 'There’s the closing underscore. That was the italic part.',
    hashInText: 'A hash. Mine starts a heading here, even in the middle of a line.',
};
const HEADINGS = ['', 'A hash. This is a heading.', 'Another hash, so it’s a smaller heading.'];

export function readLine(source: string): Step[] {
    const steps: Step[] = [];
    const tree: Piece[] = [];
    const inside: Piece[] = []; // what is still open, outermost first
    let i = 0;

    const note = (at: number, say: string, peek?: number) => steps.push({ at, say, peek, tree: structuredClone(tree) });
    const siblings = () => inside.at(-1)?.children ?? tree;
    const open = (kind: Kind, level?: number) => {
        const piece: Piece = { kind, level, open: true, children: [] };
        siblings().push(piece);
        inside.push(piece);
    };
    const close = () => { delete inside.pop()!.open; };
    const add = (char: string) => {
        const last = siblings().at(-1);
        if (last?.kind === 'text') last.text += char;
        else siblings().push({ kind: 'text', text: char });
    };
    const isOpen = (kind: Kind) => inside.some((piece) => piece.kind === kind);

    while (i < source.length) {
        const char = source[i];
        const next = source[i + 1];

        if (char === '#' && !isOpen('heading')) {
            const midLine = inside.length > 0;
            while (inside.length) close();
            let level = 0;
            open('heading', 1);
            while (source[i] === '#' && level < 6) {
                level += 1;
                inside[0].level = level;
                note(i, level === 1 && midLine ? SAY.hashInText : HEADINGS[Math.min(level, 2)]);
                i += 1;
            }
            continue;
        }
        if (!inside.length) open('paragraph');

        if (char === '*' && next === '*') {
            if (inside.at(-1)?.kind === 'bold') {
                note(i, SAY.boldEnds, i + 1);
                close();
                note(i + 1, SAY.boldDone);
                i += 2;
                continue;
            }
            const end = source.indexOf('**', i + 3);
            note(i, SAY.maybeBold, i + 1);
            if (end > 0 && !isOpen('bold')) {
                open('bold');
                note(i + 1, SAY.bold, end);
            } else {
                add('**');
                note(i + 1, SAY.openStars);
            }
            i += 2;
            continue;
        }
        if (char === '_') {
            if (inside.at(-1)?.kind === 'italic') {
                close();
                note(i, SAY.italicDone);
                i += 1;
                continue;
            }
            const end = source.indexOf('_', i + 2);
            if (end > 0 && !isOpen('italic')) {
                open('italic');
                note(i, SAY.italic, end);
            } else {
                add(char);
                note(i, SAY.openLine);
            }
            i += 1;
            continue;
        }
        add(char);
        note(i, char === '*' ? SAY.oneStar : char === ' ' ? SAY.space : SAY.text);
        i += 1;
    }
    while (inside.length) close();
    if (steps.length) steps.push({ at: source.length, say: 'End of the line. That’s everything I was given.', tree: structuredClone(tree) });
    return steps;
}
