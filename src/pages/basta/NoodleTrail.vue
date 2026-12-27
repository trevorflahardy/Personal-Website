<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { createNoodle, prefersStillness, type Noodle } from "./noodle";

/**
 * One noodle that runs down the whole page as you read. It goes through every
 * element marked `data-noodle` in its parent, in the direction the mark says
 * ("down", "left", "right" or "up"), so the way is laid out in CSS. A `--go` on the mark turns it there instead.
 */
const svg = useTemplateRef<SVGSVGElement>("svg");
const host = useTemplateRef<SVGGElement>("host");

const DIRECTIONS: Record<string, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const SAMPLES = 500;
/** Both ends stop just inside the path, so they are drawn open and not cut off flat. */
const INSET = 0.001;

let noodle: Noodle | null = null;
let scroller: HTMLElement | null = null;
let page: HTMLElement | null = null;
/** The lowest point reached at each step along the noodle. */
let depths: number[] = [];
let shown = 0;
let frame = 0;
let resizer: ResizeObserver | null = null;

function layOut() {
    if (!noodle || !page) return;
    const origin = page.getBoundingClientRect();
    // The page zooms in when it opens, so the boxes are read at whatever size it is by then.
    const scale = origin.width / page.offsetWidth || 1;
    const marks = [...page.querySelectorAll<HTMLElement>("[data-noodle]")]
        .filter((mark) => mark.offsetParent !== null)
        .map((mark) => {
            const box = mark.getBoundingClientRect();
            return {
                x: (box.left + box.width / 2 - origin.left) / scale,
                y: (box.top + box.height / 2 - origin.top) / scale,
                go: DIRECTIONS[getComputedStyle(mark).getPropertyValue("--go").trim() || mark.dataset.noodle || "down"] ?? [0, 1],
            };
        });
    if (marks.length < 2) return;

    let d = `M ${marks[0]!.x} ${marks[0]!.y}`;
    for (let i = 1; i < marks.length; i++) {
        const [a, b] = [marks[i - 1]!, marks[i]!];
        const reach = Math.hypot(b.x - a.x, b.y - a.y) * 0.5;
        d += ` C ${a.x + a.go[0] * reach} ${a.y + a.go[1] * reach}, ${b.x - b.go[0] * reach} ${b.y - b.go[1] * reach}, ${b.x} ${b.y}`;
    }
    noodle.setPath(d, page.offsetWidth < 760 ? 24 : 42);

    const total = noodle.line.getTotalLength();
    let deepest = -Infinity;
    depths = Array.from({ length: SAMPLES + 1 }, (_, i) => {
        deepest = Math.max(deepest, noodle!.line.getPointAtLength((total * i) / SAMPLES).y);
        return deepest;
    });
    wake();
}

/** How much of it belongs on screen: down to just above the bottom edge. */
function target() {
    if (!scroller || !page || !depths.length) return 0;
    if (prefersStillness()) return 1;
    const { scrollTop, clientHeight, scrollHeight } = scroller;
    if (scrollTop + clientHeight > scrollHeight - 4) return 1;
    const line = scrollTop + clientHeight * 0.78;
    let low = 0;
    let high = SAMPLES;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (depths[middle]! < line) low = middle + 1;
        else high = middle;
    }
    return low / SAMPLES;
}

function step() {
    const goal = target();
    const rest = goal - shown;
    shown = prefersStillness() || Math.abs(rest) < 0.0004 ? goal : shown + rest * 0.12;
    noodle?.show(INSET, shown * (1 - INSET));
    frame = shown === goal ? 0 : requestAnimationFrame(step);
}
function wake() {
    if (!frame) frame = requestAnimationFrame(step);
}

onMounted(() => {
    noodle = createNoodle(host.value!);
    noodle.show(0, 0);
    page = svg.value!.parentElement;
    scroller = document.querySelector("#main-content");
    scroller?.addEventListener("scroll", wake, { passive: true });
    resizer = new ResizeObserver(layOut);
    resizer.observe(page!);
});
onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    scroller?.removeEventListener("scroll", wake);
    resizer?.disconnect();
});
</script>

<template>
    <svg ref="svg" class="trail" aria-hidden="true"><g ref="host" /></svg>
</template>

<style scoped>
.trail { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; pointer-events: none; }
</style>
