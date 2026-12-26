import { onBeforeUnmount, onMounted } from 'vue';
import type Lenis from 'lenis';

/** Quiet time after the last wheel event before the page settles. */
const IDLE_MS = 140;
/** Share of the view to scroll before the next section takes over. */
const INTENT = 0.04;
const PAGE_KEYS = new Set(['PageDown', 'PageUp', ' ']);

// Settles the page on a section once scrolling stops, in the direction the
// visitor was going. A section taller than the view scrolls freely inside. Touch
// screens use the browser's own snapping, and reduced motion turns it all off.
export function useSectionSnap(getLenis: () => Lenis | null, sections: () => Iterable<HTMLElement>, scrollerSelector = '#main-content') {
    let scroller: HTMLElement | null = null;
    let timer = 0;
    let from: number | null = null;
    let byKey = false;
    let stop = () => {};

    const settle = () => {
        const lenis = getLenis();
        if (!lenis || !scroller || from === null) return;
        const pos = lenis.targetScroll;
        const down = pos > from;
        const moved = pos !== from;
        from = null;
        byKey = false;
        if (!moved) return;

        const view = scroller.clientHeight;
        const top = scroller.getBoundingClientRect().top - scroller.scrollTop;
        const spans = [...sections()].map((el) => {
            const r = el.getBoundingClientRect();
            const start = Math.min(Math.round(r.top - top), lenis.limit);
            return { start, end: Math.min(start + Math.max(0, Math.round(r.height - view)), lenis.limit) };
        });
        const i = spans.findLastIndex((s) => s.start <= pos);
        const here = spans[i];
        const next = spans[i + 1];
        if (!here || !next || pos <= here.end) return;

        const slack = view * INTENT;
        const target = down
            ? (pos - here.end > slack ? next.start : here.end)
            : (next.start - pos > slack ? here.end : next.start);
        lenis.scrollTo(target, { duration: 0.9, easing: (t) => 1 - (1 - t) ** 4 });
    };

    const wait = (at: number) => {
        from ??= at;
        clearTimeout(timer);
        timer = window.setTimeout(settle, IDLE_MS);
    };

    onMounted(() => {
        scroller = document.querySelector<HTMLElement>(scrollerSelector);
        const lenis = getLenis();
        if (!scroller || !lenis) return;

        if (window.matchMedia('(pointer: coarse)').matches) {
            const el = scroller;
            el.style.scrollSnapType = 'y proximity';
            for (const s of sections()) s.style.scrollSnapAlign = 'start';
            stop = () => { el.style.scrollSnapType = ''; };
            return;
        }

        const onWheel = () => wait(lenis.targetScroll);
        const onKey = (e: KeyboardEvent) => {
            const typing = (e.target as HTMLElement).closest('button, a, input, textarea, select');
            if (PAGE_KEYS.has(e.key) && !(e.key === ' ' && typing)) { byKey = true; wait(lenis.targetScroll); }
        };
        // The browser scrolls for these keys, so wait for it to finish.
        const onScroll = () => { if (byKey && from !== null) wait(from); };
        const off = lenis.on('virtual-scroll', ({ event }) => { if (event.type === 'wheel') onWheel(); });
        window.addEventListener('keydown', onKey);
        scroller.addEventListener('scroll', onScroll, { passive: true });
        stop = () => {
            off();
            window.removeEventListener('keydown', onKey);
            scroller?.removeEventListener('scroll', onScroll);
        };
    });

    onBeforeUnmount(() => {
        clearTimeout(timer);
        stop();
    });
}
