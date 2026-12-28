import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

// Scrubs a rendered film with the scroll position. Pictures only: see the
// page-pickle-pockets skill for what may never ship.

const SETS = { wide: 156, tall: 118 } as const;
const AHEAD = 12; // frames kept decoded either side; a wide one is 5 MB in memory

export function useFilm(canvas: Readonly<Ref<HTMLCanvasElement | null>>, progress: Ref<number>, coming: Ref<boolean>) {
    const started = ref(false);
    let set: keyof typeof SETS = 'wide';
    let files: (Blob | undefined)[] = [];
    let bitmaps = new Map<number, ImageBitmap>();
    let decoding = new Set<number>();
    let abort = new AbortController();
    let at = 0;
    let shown = -1;
    let raf = 0;
    let last = 0;
    let gone = false;
    let still = false;
    let tall: MediaQueryList;

    const count = () => SETS[set];

    const keepNear = (frame: number) => {
        for (const [i, bitmap] of bitmaps) if (Math.abs(i - frame) > AHEAD + 4) { bitmap.close(); bitmaps.delete(i); }
        for (let d = 0; d <= AHEAD; d++) for (const i of d ? [frame + d, frame - d] : [frame]) {
            const file = files[i];
            if (!file || bitmaps.has(i) || decoding.has(i) || decoding.size >= 4) continue;
            const from = decoding;
            from.add(i);
            createImageBitmap(file).then((bitmap) => {
                if (gone || from !== decoding) bitmap.close();
                else { bitmaps.set(i, bitmap); wake(); }
            }, () => { files[i] = undefined; }).finally(() => from.delete(i));
        }
    };

    const draw = () => {
        const el = canvas.value;
        const want = Math.round(at * (count() - 1));
        keepNear(want);
        let best = -1;
        for (const i of bitmaps.keys()) if (best < 0 || Math.abs(i - want) < Math.abs(best - want)) best = i;
        if (!el || best < 0 || best === shown) return;
        const bitmap = bitmaps.get(best)!;
        if (el.width !== bitmap.width || el.height !== bitmap.height) { el.width = bitmap.width; el.height = bitmap.height; }
        el.getContext('2d', { alpha: false })!.drawImage(bitmap, 0, 0);
        shown = best;
        started.value = true;
    };

    const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        const gap = progress.value - at;
        at = still || Math.abs(gap) < 0.0005 ? progress.value : at + gap * (1 - Math.exp(-14 * dt));
        draw();
        raf = at === progress.value ? 0 : requestAnimationFrame(tick);
    };
    function wake() {
        if (raf || gone) return;
        last = performance.now();
        raf = requestAnimationFrame(tick);
    }

    // Every eighth frame up front, so a quick scroll has something close to show.
    // The rest waits until the visitor starts scrolling.
    const load = async () => {
        const { signal } = abort;
        const all = Array.from({ length: count() }, (_, i) => i);
        const light = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
        await fetchAll(all.filter((i) => i % 8 === 0), signal);
        if (!coming.value) await new Promise<void>((go) => { const stop = watch(coming, () => { stop(); go(); }); });
        for (const step of light ? [4] : [4, 2, 1]) await fetchAll(all.filter((i) => i % step === 0 && !files[i]), signal);
    };
    const fetchAll = async (queue: number[], signal: AbortSignal) => {
        await Promise.all(Array.from({ length: 6 }, async () => {
            while (queue.length && !signal.aborted) {
                const i = queue.shift()!;
                try {
                    const res = await fetch(`${import.meta.env.BASE_URL}pickle-pockets/film/${set}/${String(i).padStart(3, '0')}.webp`, { signal });
                    if (!res.ok) continue;
                    const file = await res.blob();
                    if (signal.aborted) return;
                    files[i] = file;
                    if (Math.abs(i - at * count()) <= AHEAD) wake();
                } catch { /* a missing frame falls back to its neighbour */ }
            }
        }));
    };
    const restart = () => {
        abort.abort();
        abort = new AbortController();
        for (const bitmap of bitmaps.values()) bitmap.close();
        bitmaps = new Map();
        decoding = new Set();
        files = [];
        shown = -1;
        set = tall.matches ? 'tall' : 'wide';
        load();
    };

    watch(progress, wake);
    onMounted(() => {
        still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        tall = window.matchMedia('(max-aspect-ratio: 95/100)');
        tall.addEventListener('change', restart);
        restart();
    });
    onBeforeUnmount(() => {
        gone = true;
        abort.abort();
        tall.removeEventListener('change', restart);
        cancelAnimationFrame(raf);
        for (const bitmap of bitmaps.values()) bitmap.close();
    });

    return { started };
}
