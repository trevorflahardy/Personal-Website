import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Lenis from "lenis";
import Snap from "lenis/snap";
import { atTable, closeTable, openTable, table } from "@/worlds/state";
import { stops } from "./stops";
import { onSwipe } from "./swipe";
import { onTour, Slide, slideTo } from "./windows/slide";

/** Scroll distance between two stops, in screens. */
const STRIDE = 1.5;
/** Fastest flight between stops, in stops per second. Standing up takes its time, so the island can be seen. */
const RISE = 0.3;
const HOP = 0.75;
/** Seconds the flight takes to get going and to slow down. */
const EASE = 0.28;

/**
 * Turns the scroll position into a place along the stops, settles on the
 * nearest one, and tells the coffee table about it.
 */
export function useStops(startAt = 0) {
    const current = ref(startAt);
    /** The stop that is in view. It trails `current`, because the camera takes longer than the wheel. */
    const shown = ref(startAt);
    /** Without motion the window hides on the way to another stop, instead of sliding off. */
    const turning = ref(false);
    const slide = new Slide();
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
    /** Stops per second, right now. */
    let speed = 0;
    let last = 0;

    const stride = () => (scroller?.clientHeight ?? 1) * STRIDE;

    /** Scroll position in stops. */
    const scrolled = () => (scroller?.scrollTop ?? 0) / stride();

    const read = () => {
        if (!scroller) return;
        const next = Math.min(stops.length - 1, Math.round(scrolled()));
        if (next !== current.value) {
            current.value = next;
            table.hold = false;
            table.yaw = 0;
        }
        if (reduced) fly(scrolled());
        window.clearTimeout(rest);
        rest = window.setTimeout(settle, 200);
    };

    /** Puts the camera and the windows at a place along the stops. */
    const fly = (p: number, dt = 0) => {
        table.progress = p;
        shown.value = Math.min(stops.length - 1, Math.round(p));
        // The window goes off to the side while the camera flies, and comes back
        // smaller beside each world. It changes size while nobody can see it.
        atTable.value = stops[shown.value].world !== undefined;
        const empty = shown.value > 0 && !atTable.value;
        if (reduced) {
            turning.value = Math.abs(p - Math.round(p)) > 0.2;
            slideTo(turning.value || empty ? 1 : 0, shown.value);
        } else slide.move(p, Math.round(scrolled()), dt, empty);
        onTour.value = p > 0.03;
        table.wake();
    };

    /** Follows the scroll position, but never faster than there is something to see. */
    const follow = (time: number) => {
        const dt = Math.min(0.05, (time - last) / 1000);
        last = time;
        const p = table.progress;
        const left = scrolled() - p;
        if (Math.abs(left) < 0.0003 && Math.abs(speed) < 0.001 && !slide.busy) return;
        // Longer trips go faster, so the last stop is never far away.
        const top = (p < 1 ? RISE : HOP) * Math.max(1, Math.abs(left));
        const wanted = Math.max(-top, Math.min(top, left / EASE));
        speed += (wanted - speed) * (1 - Math.exp(-dt / (EASE / 4)));
        const step = speed * dt;
        fly(Math.abs(step) > Math.abs(left) ? p + left : p + step, dt);
    };

    /** On touch screens the page never stays between two stops. */
    const settle = () => {
        if (heading !== null || !window.matchMedia("(pointer: coarse)").matches) return;
        const nearest = Math.round(scrolled());
        if (Math.abs(scrolled() - nearest) > 0.004) go(nearest, 0.6);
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
                follow(time);
                frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }
        scroller.addEventListener("scroll", read, { passive: true });
        observer = new ResizeObserver(measure);
        observer.observe(scroller);
        stopSwipes = onSwipe(scroller, (direction) => {
            const from = heading ?? Math.round(scrolled());
            const next = Math.min(stops.length - 1, Math.max(0, from + direction));
            if (next !== from || heading === null) go(next, 1.25);
        });
        openTable();
        // Someone coming back from a project starts where they left.
        if (startAt) scroller.scrollTop = startAt * stride();
        measure();
        fly(scrolled());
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
        onTour.value = false;
        slideTo(0, 0);
    });

    return { current, stop: computed(() => stops[shown.value]), trackHeight, turning, go };
}
