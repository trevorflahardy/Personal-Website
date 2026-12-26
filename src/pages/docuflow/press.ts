import { marked, type Token, type Tokens } from 'marked';

// Sets Markdown on paper. Text is only ever drawn onto a canvas, never turned
// into HTML, so nothing typed here can run.

export const PAGE = { w: 640, h: 840, pad: 58 };
const INNER = PAGE.w - PAGE.pad * 2;
const SERIF = '"Literata Variable", Georgia, serif';
const MONO = '"Spline Sans Mono Variable", ui-monospace, monospace';

type Ink = 'text' | 'soft' | 'accent' | 'onDark' | 'onAccent';
interface Style { bold?: boolean; italic?: boolean; mono?: boolean; strike?: boolean; underline?: boolean }
interface Bit { text: string; x: number; font: string; ink: Ink; style: Style; w: number }
interface Line { bits: Bit[]; y: number; size: number; box?: { x: number; checked: boolean } }
export type Kind = 'heading' | 'text' | 'list' | 'quote' | 'code' | 'rule' | 'table' | 'part';
export interface Block { kind: Kind; key: string; start: number; end: number; lines: Line[]; w: number; h: number; x: number; y: number; page: number; gap: number }

const ruler = document.createElement('canvas').getContext('2d')!;
const fontOf = (size: number, s: Style) => `${s.italic ? 'italic ' : ''}${s.bold ? 700 : 420} ${s.mono ? size * 0.88 : size}px ${s.mono ? MONO : SERIF}`;
const plain = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, n: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': '\'' })[n]!);

/** A paragraph that is really an MDX component, such as <Button>Go</Button>. */
export const isPart = (t: Token) => t.type === 'paragraph' && /^<[A-Z]/.test(t.raw);

type Run = { text: string; style: Style; ink?: Ink };

// Flattens nested inline tokens into styled runs.
function runs(tokens: Token[] | undefined, style: Style = {}): Run[] {
    return (tokens ?? []).flatMap((t): Run[] => {
        switch (t.type) {
            case 'strong': return runs(t.tokens, { ...style, bold: true });
            case 'em': return runs(t.tokens, { ...style, italic: true });
            case 'del': return runs(t.tokens, { ...style, strike: true });
            case 'link': return runs(t.tokens, { ...style, underline: true });
            case 'codespan': return [{ text: plain(t.text), style: { ...style, mono: true } }];
            case 'br': return [{ text: '\n', style }];
            case 'image': return [{ text: `[picture: ${t.text || 'no description'}]`, style: { ...style, italic: true } }];
            default: return 'tokens' in t && t.tokens ? runs(t.tokens, style) : [{ text: plain(t.type === 'html' ? t.raw : (t as Tokens.Text).text ?? t.raw), style }];
        }
    });
}

function wrap(list: Run[], size: number, width: number, leading: number, ink: Ink, x0 = 0, y0 = 0): Line[] {
    const lines: Line[] = [];
    let bits: Bit[] = [];
    let x = 0;
    const flush = () => { lines.push({ bits, y: y0 + lines.length * leading + leading * 0.74, size }); bits = []; x = 0; };
    for (const run of list) {
        const font = fontOf(size, run.style);
        ruler.font = font;
        for (const piece of run.text.split(/(\n|[^\S\n]+)/)) {
            if (!piece) continue;
            if (piece === '\n') { flush(); continue; }
            const space = !piece.trim();
            if (space && !x) continue;
            let word = space ? ' ' : piece;
            let w = ruler.measureText(word).width;
            if (x + w > width && !space && x) flush();
            // Break words too long for a line of their own.
            while (w > width && word.length > 1) {
                let n = word.length - 1;
                while (n > 1 && ruler.measureText(word.slice(0, n)).width > width) n--;
                bits.push({ text: word.slice(0, n), x: x0, font, ink: run.ink ?? ink, style: run.style, w: width });
                flush();
                word = word.slice(n);
                w = ruler.measureText(word).width;
            }
            const last = bits[bits.length - 1];
            if (last && last.style === run.style && last.font === font) { last.text += word; last.w += w; } else bits.push({ text: word, x: x0 + x, font, ink: run.ink ?? ink, style: run.style, w });
            x += w;
        }
    }
    if (bits.length || !lines.length) flush();
    return lines;
}

const BODY = 21;
const LEAD = 32;
type Draft = Omit<Block, 'key' | 'start' | 'end' | 'x' | 'y' | 'page'>;
const bottom = (lines: Line[], leading: number) => (lines.length ? lines[lines.length - 1].y + leading * 0.26 : 0);

function listLines(list: Tokens.List, depth: number, y: number): Line[] {
    const out: Line[] = [];
    list.items.forEach((item, i) => {
        const indent = 32 + depth * 30;
        const own = (item.tokens ?? []).filter((t) => t.type !== 'list' && t.type !== 'checkbox');
        const at = out.length ? bottom(out, LEAD) + 5 : y;
        const lines = wrap(runs(own), BODY, INNER - indent, LEAD, item.task && item.checked ? 'text' : 'text', indent, at);
        if (item.task) lines[0].box = { x: indent - 32, checked: Boolean(item.checked) };
        else {
            const mark = list.ordered ? `${Number(list.start || 1) + i}.` : '•';
            lines[0].bits.unshift({ text: mark, x: indent - 26, font: fontOf(BODY, { bold: true }), ink: 'accent', style: {}, w: 20 });
        }
        out.push(...lines);
        for (const t of item.tokens ?? []) if (t.type === 'list') out.push(...listLines(t as Tokens.List, depth + 1, bottom(out, LEAD) + 5));
    });
    return out;
}

function draft(t: Token): Draft | null {
    switch (t.type) {
        case 'space': case 'def': return null;
        case 'heading': {
            const { depth } = t as Tokens.Heading;
            const size = [54, 34, 26, 22][Math.min(3, depth - 1)];
            const lines = wrap(runs(t.tokens, { bold: true }), size, INNER, size * 1.14, 'text');
            return { kind: 'heading', lines, w: INNER, h: bottom(lines, size * 1.14) + 4, gap: depth === 1 ? 14 : 28 };
        }
        case 'code': {
            const rows = (t as Tokens.Code).text.split('\n');
            ruler.font = fontOf(18.5, { mono: true });
            const widest = Math.max(...rows.map((r) => ruler.measureText(r.replace(/\t/g, '  ')).width));
            const font = fontOf(Math.max(11, 18.5 * Math.min(1, (INNER - 40) / widest)), { mono: true }); // shrink long lines to fit
            const lines = rows.map((text, i): Line => {
                return { bits: [{ text: text.replace(/\t/g, '  '), x: 22, font, ink: 'onDark', style: { mono: true }, w: 0 }], y: 20 + i * 27 + 20, size: 18 };
            });
            return { kind: 'code', lines, w: INNER, h: lines.length * 27 + 38, gap: 20 };
        }
        case 'blockquote': {
            const inner = runs((t as Tokens.Blockquote).tokens.flatMap((c, i) => [...(i ? [{ type: 'br', raw: '\n' } as Token] : []), ...('tokens' in c && c.tokens ? c.tokens : [])]), { bold: true });
            const lines = wrap(inner, BODY + 1, INNER - 48, LEAD, 'onAccent', 24, 16);
            return { kind: 'quote', lines, w: INNER, h: bottom(lines, LEAD) + 18, gap: 20 };
        }
        case 'list': {
            const lines = listLines(t as Tokens.List, 0, 0);
            return { kind: 'list', lines, w: INNER, h: bottom(lines, LEAD), gap: 16 };
        }
        case 'table': {
            const { header, rows } = t as Tokens.Table;
            const col = INNER / header.length;
            const lines: Line[] = [];
            [header, ...rows].forEach((row, r) => row.forEach((c, i) => {
                const [first] = wrap(runs(c.tokens, r ? {} : { bold: true }), BODY - 1, col - 12, LEAD, 'text', i * col, r * 40 + 4);
                lines.push(first);
            }));
            return { kind: 'table', lines, w: INNER, h: (rows.length + 1) * 40, gap: 18 };
        }
        case 'hr': return { kind: 'rule', lines: [], w: INNER, h: 10, gap: 26 };
        case 'html': {
            const lines = wrap([{ text: t.raw.trim().replace(/\s+/g, ' '), style: { mono: true } }], 20, INNER - 44, 30, 'onAccent', 22, 14);
            return t.raw.trim() ? { kind: 'part', lines, w: INNER, h: bottom(lines, 30) + 16, gap: 20 } : null;
        }
        default: {
            if (isPart(t)) return draft({ type: 'html', raw: t.raw } as Token);
            const lines = wrap(runs('tokens' in t && t.tokens ? t.tokens : [t]), BODY, INNER, LEAD, 'text');
            return { kind: 'text', lines, w: INNER, h: bottom(lines, LEAD), gap: 16 };
        }
    }
}

const ROOM = PAGE.h - PAGE.pad * 2;
export const MAX_PAGES = 8;

/** Sets the text and flows it onto pages. */
export function typeset(source: string): { blocks: Block[]; pages: number; cut: boolean } {
    const blocks: Block[] = [];
    let at = 0;
    let page = 0;
    let y = 0;
    let cut = false;
    const seen = new Map<string, number>();
    for (const t of marked.lexer(source)) {
        const start = at;
        at += t.raw.length;
        const whole = draft(t);
        if (!whole) continue;
        // Anything taller than a page carries on onto the next.
        const parts: Draft[] = [];
        if (whole.h <= ROOM) parts.push(whole);
        else {
            let from = 0;
            while (from < whole.lines.length) {
                const top = from ? whole.lines[from].y - whole.lines[0].y : 0;
                let to = from;
                while (to < whole.lines.length && whole.lines[to].y - top < ROOM - 20) to++;
                const lines = whole.lines.slice(from, Math.max(to, from + 1)).map((l) => ({ ...l, y: l.y - top }));
                parts.push({ ...whole, lines, h: Math.min(ROOM, lines[lines.length - 1].y + 22) });
                from = Math.max(to, from + 1);
            }
        }
        for (const p of parts) {
            const gap = y ? p.gap : 0;
            const orphan = p.kind === 'heading' ? 70 : 0; // keep a heading with what follows
            if (y && y + gap + p.h + orphan > ROOM) { page++; y = 0; } else y += gap;
            if (page >= MAX_PAGES) { cut = true; break; }
            const name = `${p.kind}:${t.raw}`;
            const n = seen.get(name) ?? 0;
            seen.set(name, n + 1);
            blocks.push({ ...p, key: `${name}:${n}`, start, end: start + t.raw.trimEnd().length, x: PAGE.pad, y: PAGE.pad + y, page });
            y += p.h;
        }
        if (cut) break;
    }
    return { blocks, pages: Math.min(MAX_PAGES, page + 1), cut };
}

/** Mixes two #rrggbb colours. */
export function blend(a: string, b: string, t: number) {
    const part = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
    return `#${[0, 1, 2].map((i) => Math.round(part(a, i) * (1 - t) + part(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** Whichever of ink or white reads better on a colour. */
export function inkOn(color: string) {
    const [r, g, b] = [0, 1, 2].map((i) => { const c = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.17 ? '#1c0f0a' : '#ffffff';
}

export interface Paint { paper: string; text: string; soft: string; accent: string; onAccent: string }
export const SCALE = 2;
export const BLEED = 10; // keeps slanted letters from being clipped

export function drawBlock(ctx: CanvasRenderingContext2D, b: Block, p: Paint) {
    const colors: Record<Ink, string> = { text: p.text, soft: p.soft, accent: p.accent, onDark: '#f4efe9', onAccent: p.onAccent };
    const fill = b.kind === 'code' ? '#201a18' : b.kind === 'quote' || b.kind === 'part' ? p.accent : p.paper;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, b.w + BLEED * 2, b.h + BLEED * 2);
    ctx.translate(BLEED, BLEED);
    if (b.kind === 'rule') { ctx.fillStyle = p.accent; ctx.fillRect(0, 3, b.w, 4); }
    if (b.kind === 'table') { ctx.fillStyle = p.text; for (let y = 40, i = 0; y < b.h; y += 40, i++) { ctx.globalAlpha = i ? 0.25 : 1; ctx.fillRect(0, y - 1, b.w, i ? 1 : 3); } ctx.globalAlpha = 1; }
    ctx.textBaseline = 'alphabetic';
    for (const line of b.lines) {
        if (line.box) {
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = ctx.fillStyle = line.box.checked ? p.accent : p.soft;
            ctx.beginPath();
            ctx.roundRect(line.box.x + 1, line.y - 16, 19, 19, 4);
            if (line.box.checked) {
                ctx.fill();
                ctx.strokeStyle = p.onAccent;
                ctx.beginPath(); ctx.moveTo(line.box.x + 5.5, line.y - 6.5); ctx.lineTo(line.box.x + 9.5, line.y - 2.5); ctx.lineTo(line.box.x + 16, line.y - 11); ctx.stroke();
            } else ctx.stroke();
        }
        for (const bit of line.bits) {
            ctx.font = bit.font;
            if (bit.style.mono && b.kind !== 'code' && b.kind !== 'part') {
                ctx.fillStyle = b.kind === 'quote' ? 'rgba(255,255,255,0.28)' : blend(p.paper, p.accent, 0.14);
                ctx.fillRect(bit.x - 3, line.y - line.size * 0.86, ctx.measureText(bit.text).width + 6, line.size * 1.18);
            }
            ctx.fillStyle = colors[bit.ink];
            ctx.fillText(bit.text, bit.x, line.y);
            if (bit.style.strike) ctx.fillRect(bit.x, line.y - line.size * 0.3, bit.w, 2);
            if (bit.style.underline) { ctx.fillStyle = p.accent; ctx.fillRect(bit.x, line.y + 4, bit.w, 2); }
        }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
}
