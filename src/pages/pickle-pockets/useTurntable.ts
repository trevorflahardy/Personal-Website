import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

// Turns the holder by swapping pre-rendered pictures. The product's 3D file is
// proprietary, so no geometry, depth or dimensions may ever ship with the site.

const COUNT = 25; // pictures per color, 3 degrees apart
const MIDDLE = (COUNT - 1) / 2;
const url = (set: string, i: number) => `${import.meta.env.BASE_URL}pickle-pockets/${set}/${String(i).padStart(2, '0')}.webp`;

interface Options {
    canvas: Readonly<Ref<HTMLCanvasElement | null>>;
    /** The part that rocks on the strap. */
    swinger: Readonly<Ref<HTMLElement | null>>;
    color: Ref<string>;
    /** Where the scroll position wants it to face, from -1 to 1. */
    facing: Ref<number>;
}

export function useTurntable({ canvas, swinger, color, facing }: Options) {
    const turn = ref(0); // what the visitor added, from -1 to 1
    const ready = ref(false);
    const sets = new Map<string, (HTMLImageElement | null)[]>();
    let shown = '';
    let position = facing.value;
    let swing = 0;
    let swingSpeed = 0;
    let raf = 0;
    let last = 0;
    let gone = false;
    let still = false;

    const current = () => color.value;
    const clamp = (n: number) => Math.min(1, Math.max(-1, n));

    const draw = () => {
        const el = canvas.value;
        const set = sets.get(current());
        if (!el || !set) return;
        const want = Math.round(MIDDLE + position * MIDDLE);
        // Until every picture is in, use the nearest one that is.
        let best = -1;
        set.forEach((img, i) => { if (img && (best < 0 || Math.abs(i - want) < Math.abs(best - want))) best = i; });
        const key = `${current()}/${best}`;
        if (best < 0 || key === shown) return;
        const img = set[best]!;
        if (el.width !== img.naturalWidth) { el.width = img.naturalWidth; el.height = img.naturalHeight; }
        const ctx = el.getContext('2d')!;
        ctx.clearRect(0, 0, el.width, el.height);
        ctx.drawImage(img, 0, 0);
        shown = key;
        ready.value = true;
    };

    const tick = (now: number) => {
        const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
        last = now;
        const goal = clamp(facing.value + turn.value);
        const step = still ? goal - position : (goal - position) * (1 - Math.exp(-9 * dt));
        position += step;
        swingSpeed += (-38 * swing - 2.6 * swingSpeed) * dt;
        swing += swingSpeed * dt;
        if (still) swing = swingSpeed = 0;
        if (swinger.value) swinger.value.style.rotate = `${swing.toFixed(3)}deg`;
        draw();
        const resting = Math.abs(goal - position) < 0.002 && Math.abs(swing) < 0.02 && Math.abs(swingSpeed) < 0.05;
        raf = resting ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
        if (raf || gone) return;
        last = performance.now();
        raf = requestAnimationFrame(tick);
    };

    // The facing picture first, then its neighbours outward.
    const load = async () => {
        const name = current();
        const set = sets.get(name) ?? Array<HTMLImageElement | null>(COUNT).fill(null);
        sets.set(name, set);
        wake();
        const start = Math.round(MIDDLE + position * MIDDLE);
        const order = set.map((_, i) => i).filter((i) => !set[i]).sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
        const fetchOne = async (i: number) => {
            const img = new Image();
            img.src = url(name, i);
            try { await img.decode(); } catch { return; }
            set[i] = img;
            wake();
        };
        if (!order.length) return;
        await fetchOne(order[0]);
        const rest = order.slice(1);
        await Promise.all(Array.from({ length: 4 }, async () => { while (rest.length && !gone && name === current()) await fetchOne(rest.shift()!); }));
    };

    let from: { x: number; turn: number } | null = null;
    const onDown = (e: PointerEvent) => {
        if (e.button) return;
        from = { x: e.clientX, turn: turn.value };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
        if (!from) return;
        const wanted = from.turn + (e.clientX - from.x) / 260;
        turn.value = clamp(facing.value + wanted) - facing.value;
        swingSpeed += Math.max(-1.4, Math.min(1.4, -e.movementX * 0.14));
        wake();
    };
    const onUp = () => { from = null; };

    watch([turn, facing], wake);
    watch(color, load);
    onMounted(() => {
        still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        load();
    });
    onBeforeUnmount(() => { gone = true; cancelAnimationFrame(raf); });

    return { turn, ready, onDown, onMove, onUp };
}
