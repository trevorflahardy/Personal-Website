import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Lenis from "lenis";
import Snap from "lenis/snap";
import { atTable, closeTable, openTable, table } from "@/worlds/state";
import { stops } from "./stops";
import { onSwipe } from "./swipe";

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
    let stopSwipes = () => {};
    /** The stop the page is on its way to, so that quick swipes add up. */
    let heading: number | null = null;
    let rest = 0;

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
        // It turns back into the big window a little early, to be ready on arrival.
        atTable.value = p > 0.2 && p < 3.6;
        table.wake();
        window.clearTimeout(rest);
        rest = window.setTimeout(settle, 200);
    };

    /** On touch screens the page never stays between two stops. */
    const settle = () => {
        if (heading !== null || !window.matchMedia("(pointer: coarse)").matches) return;
        const nearest = Math.round(table.progress);
        if (Math.abs(table.progress - nearest) > 0.004) go(nearest, 0.6);
    };

    const go = (index: number, duration = 1.6) => {
        const top = index * stride();
        heading = index;
        if (lenis) lenis.scrollTo(top, { duration, onComplete: () => (heading = null) });
        else {
            scroller?.scrollTo({ top });
            heading = null;
        }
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
                // Long panels scroll first, then hand over to the page.
                allowNestedScroll: true,
                // Fingers turn whole pages instead. See `onSwipe`.
                virtualScroll: ({ event }) => !event.type.startsWith("touch"),
            });
            snap = new Snap(lenis, { type: "proximity", distanceThreshold: "80%", debounce: 160, duration: 1.1 });
            // The wheel takes over from a flight.
            lenis.on("virtual-scroll", () => (heading = null));
            const tick = (time: number) => {
                lenis?.raf(time);
                frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }
        scroller.addEventListener("scroll", read, { passive: true });
        observer = new ResizeObserver(measure);
        observer.observe(scroller);
        stopSwipes = onSwipe(scroller, (direction) => {
            const from = heading ?? Math.round(table.progress);
            const next = Math.min(stops.length - 1, Math.max(0, from + direction));
            if (next !== from || heading === null) go(next, 1.25);
        });
        openTable();
        measure();
    });

    onBeforeUnmount(() => {
        cancelAnimationFrame(frame);
        observer?.disconnect();
        scroller?.removeEventListener("scroll", read);
        stopSwipes();
        window.clearTimeout(rest);
        snap?.destroy();
        lenis?.destroy();
        closeTable();
    });

    return { current, stop: computed(() => stops[current.value]), trackHeight, turning, go };
}
