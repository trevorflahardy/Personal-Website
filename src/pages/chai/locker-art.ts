// Draws the pretend locker the way Chai lays one out: every cosmetic as a small
// tile, grouped by rarity. The items are invented, so no Fortnite art ships here.

export type Rarity = 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
export const rarities: { id: Rarity; label: string; from: string; to: string; count: number }[] = [
    { id: 'legendary', label: 'Legendary', from: '#ea8d23', to: '#5b2a0e', count: 31 },
    { id: 'epic', label: 'Epic', from: '#b04be3', to: '#33104f', count: 74 },
    { id: 'rare', label: 'Rare', from: '#35a7ec', to: '#0d3157', count: 96 },
    { id: 'uncommon', label: 'Uncommon', from: '#68b72b', to: '#17390c', count: 83 },
    { id: 'common', label: 'Common', from: '#a3a9b1', to: '#33383f', count: 40 },
];

const kinds = [
    { kind: 'Outfit', path: 'M12 2.5a3.6 3.6 0 0 1 3.6 3.7c0 1.5-.7 2.8-1.7 3.4l5 2.1c1 .4 1.6 1.4 1.6 2.5V22h-3.2v-5.500l-.9 5.500H7.600L6.700 16.500V22H3.500v-7.800c0-1.100.6-2.100 1.600-2.500l5-2.100c-1-.6-1.700-1.900-1.700-3.400A3.600 3.600 0 0 1 12 2.500Z' },
    { kind: 'Pickaxe', path: 'M4 3.500c5-1.800 10.700-.9 14.700 2.600l1-1 1.800 1.800-1 1c3.300 3.900 4.200 9.300 2.500 14.100-1.300-4.300-3.300-7.700-5.900-10.300L4.800 24 2 21.200 14.300 8.900C11.700 6.400 8.300 4.600 4 3.500Z' },
    { kind: 'Glider', path: 'M12 3C6 3 1.500 7 1 12.500c1.600-1.300 3.600-1.300 5.200 0L11 20.500V22h2v-1.500l4.800-8c1.600-1.300 3.600-1.300 5.200 0C22.500 7 18 3 12 3Zm-3.600 9.200c1-.8 2.300-1.200 3.600-1.200s2.600.4 3.600 1.200L12 18.300Z' },
    { kind: 'Back Bling', path: 'M8.500 5.500a3.500 3.500 0 0 1 7 0c2.600.9 4 3.300 4 6V20a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-8.500c0-2.700 1.400-5.100 4-6Zm1.900-.5h3.200a1.600 1.600 0 0 0-3.200 0ZM8 13v5.500h8V13Z' },
    { kind: 'Emote', path: 'M14.500 2a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400ZM3 6.200l1.800-1.500 4.400 3.900 5.300-.4c1.500 0 2.400 1 2.200 2.500l-.7 3.800 4.300 2.300-.8 7.200h-2.600l.3-5.500-5.300-2.100-3 3.200-4.500 3-1.500-2.200 3.900-2.600 2.700-5.300-3.200.2Z' },
    { kind: 'Wrap', path: 'M3 6.500 12 2l9 4.500v11L12 22l-9-4.500Zm2.400 1.300v3.100l13.200 6.600v-3.100Zm0 5.900v2.400l5.400 2.700v-2.400Zm13.200-3.300V8.100L13.300 7.800Z' },
];
const first = ['Night', 'Copper', 'Static', 'Paper', 'Velvet', 'Harbor', 'Second', 'Quiet', 'Lucky', 'Frost', 'Desert', 'Signal', 'Orchard', 'Hollow', 'Sugar', 'Granite'];
const last = ['Courier', 'Baker', 'Comet', 'Ranger', 'Lantern', 'Diver', 'Shift', 'Parade', 'Static', 'Captain', 'Garden', 'Engine', 'Fox', 'Harvest', 'Mirage', 'Anchor'];

export interface Cosmetic { name: string; kind: number; rarity: Rarity; hue: number }
export const locker: Cosmetic[] = rarities.flatMap((r, band) => Array.from({ length: r.count }, (_, i) => {
    const n = (band * 97 + i * 53) % 256;
    return { name: `${first[n % 16]} ${last[(n >> 4) ^ (n % 7)]}`, kind: (i * 7 + band * 3 + (n >> 3)) % kinds.length, rarity: r.id, hue: (n * 47) % 360 };
}));
export const inRarities = (picked: string[]) => locker.filter((c) => !picked.length || picked.includes(c.rarity));
export const kindOf = (c: Cosmetic) => kinds[c.kind].kind;

export interface Sheet { src: string; width: number; height: number }
interface SheetOptions { title: string; note: string; columns: number; tile: number; names?: boolean; prices?: number[] }

const shapes = new Map<number, Path2D>();
const shapeOf = (kind: number) => {
    if (!shapes.has(kind)) shapes.set(kind, new Path2D(kinds[kind].path));
    return shapes.get(kind)!;
};

export function drawSheet(items: Cosmetic[], { title, note, columns, tile, names, prices }: SheetOptions): Sheet {
    const gap = Math.max(2, Math.round(tile * 0.05));
    const pad = 24;
    const head = 76;
    const lines = Math.ceil(items.length / columns);
    const width = pad * 2 + columns * (tile + gap) - gap;
    const height = head + lines * (tile + gap) - gap + pad;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#101119';
    g.fillRect(0, 0, width, height);
    const font = '"Noto Sans Variable", "Noto Sans", sans-serif';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.font = `600 27px ${font}`;
    g.fillText(title, pad, head / 2 + 2);
    g.textAlign = 'right';
    g.fillStyle = '#a7a9b8';
    g.font = `400 19px ${font}`;
    g.fillText(note, width - pad, head / 2 + 2);

    items.forEach((c, i) => {
        const r = rarities.find((x) => x.id === c.rarity)!;
        const x = pad + (i % columns) * (tile + gap);
        const y = head + Math.floor(i / columns) * (tile + gap);
        g.save();
        g.beginPath();
        g.roundRect(x, y, tile, tile, tile * 0.08);
        g.clip();
        const back = g.createRadialGradient(x + tile / 2, y + tile * 0.42, 0, x + tile / 2, y + tile / 2, tile * 0.78);
        back.addColorStop(0, r.from);
        back.addColorStop(1, r.to);
        g.fillStyle = back;
        g.fillRect(x, y, tile, tile);

        const size = tile * (names ? 0.6 : 0.74);
        g.translate(x + (tile - size) / 2, y + (names ? tile * 0.08 : (tile - size) / 2));
        g.scale(size / 24, size / 24);
        const fill = g.createLinearGradient(0, 0, 8, 24);
        fill.addColorStop(0, `hsl(${c.hue} 38% 92%)`);
        fill.addColorStop(0.55, `hsl(${c.hue} 46% 68%)`);
        fill.addColorStop(1, `hsl(${(c.hue + 34) % 360} 48% 38%)`);
        g.shadowColor = 'rgb(0 0 0 / 0.45)';
        g.shadowBlur = tile * 0.07;
        g.shadowOffsetY = tile * 0.025;
        g.fillStyle = fill;
        g.fill(shapeOf(c.kind), 'evenodd');
        g.restore();

        if (names) {
            g.save();
            g.beginPath();
            g.roundRect(x, y, tile, tile, tile * 0.08);
            g.clip();
            g.fillStyle = 'rgb(9 10 16 / 0.72)';
            g.fillRect(x, y + tile * 0.73, tile, tile * 0.27);
            g.fillStyle = '#fff';
            g.textAlign = 'center';
            g.font = `600 ${Math.round(tile * 0.1)}px ${font}`;
            g.fillText(c.name, x + tile / 2, y + tile * (prices ? 0.81 : 0.865), tile * 0.92);
            if (prices) {
                g.fillStyle = '#b9e2ff';
                g.font = `500 ${Math.round(tile * 0.09)}px ${font}`;
                g.fillText(`${prices[i].toLocaleString('en-US')} V-Bucks`, x + tile / 2, y + tile * 0.925);
            }
            g.restore();
        }
    });
    return { src: canvas.toDataURL('image/webp', 0.9), width, height };
}
