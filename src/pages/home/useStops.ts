import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Lenis from "lenis";
import Snap from "lenis/snap";
import { atTable, closeTable, openTable, table } from "@/worlds/state";
import { stops } from "./stops";

/** Scroll distance between two stops, in screens. */
const STRIDE = 1.5;

/**
 * Turns the scroll position into a place along the stops, settles on the
 * nearest one, and tells the coffee table about it.
 */
export function useStops() {
    const current = ref(0);
    /** True while one world turns over into the next. */
    const turning = ref(false);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const trackHeight = `${(1 + (stops.length - 1) * STRIDE) * 100}%`;

    let scroller: HTMLElement | null = null;
    let lenis: Lenis | null = null;
    let snap: Snap | null = null;
    let removeSnaps: (() => void)[] = [];
    let observer: ResizeObserver | null = null;
    let frame = 0;

    const stride = () => (scroller?.clientHeight ?? 1) * STRIDE;

    const read = () => {
        if (!scroller) return;
        table.progress = scroller.scrollTop / stride();
        const next = Math.min(stops.length - 1, Math.round(table.progress));
        if (next !== current.value) {
            current.value = next;
            table.hold = false;
            table.yaw = 0;
        }
        // The window steps aside a little before the first world is due.
        atTable.value = table.progress > 0.3 && table.progress < 3.55;
        const between = Math.abs(table.progress - Math.round(table.progress)) > 0.3;
        turning.value = between && table.progress > 1 && table.progress < 3;
        table.wake();
    };

    const go = (index: number) => {
        const top = index * stride();
        if (lenis) lenis.scrollTo(top, { duration: 1.6 });
        else scroller?.scrollTo({ top });
    };

    const measure = () => {
        removeSnaps.forEach((remove) => remove());
        removeSnaps = snap ? stops.map((_, i) => snap!.add(i * stride())) : [];
        read();
    };

    onMounted(() => {
        scroller = document.querySelector<HTMLElement>("#main-content");
        if (!scroller) return;
        if (!reduced) {
            lenis = new Lenis({
                wrapper: scroller,
                content: scroller.querySelector<HTMLElement>(".page-swap__content") ?? scroller,
                lerp: 0.085,
                touchMultiplier: 1.3,
                // Long panels scroll first, then hand over to the page.
                allowNestedScroll: true,
            });
            snap = new Snap(lenis, { type: "proximity", distanceThreshold: "80%", debounce: 160, duration: 1.1 });
            const tick = (time: number) => {
                lenis?.raf(time);
                frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }
        scroller.addEventListener("scroll", read, { passive: true });
        observer = new ResizeObserver(measure);
        observer.observe(scroller);
        openTable();
        measure();
    });

    onBeforeUnmount(() => {
        cancelAnimationFrame(frame);
        observer?.disconnect();
        scroller?.removeEventListener("scroll", read);
        snap?.destroy();
        lenis?.destroy();
        closeTable();
    });

    return { current, stop: computed(() => stops[current.value]), trackHeight, turning, go };
}
