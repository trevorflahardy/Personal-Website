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
    /** True while the camera is on its way to another stop. */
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
        // The window clears off while the camera flies, and comes back smaller
        // beside each world. It changes size while nobody can see it.
        const p = table.progress;
        turning.value = p > 0.2 && p < 3.8 && Math.abs(p - Math.round(p)) > 0.2;
        atTable.value = p > 0.2 && p < 3.8;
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
