<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useRouter } from "vue-router";
import { glassMode } from "@/glass/registry";
import { table } from "@/worlds/state";
import { projects } from "../projects";
import { useWindowPicture } from "./picture";
import { cameBack, comingBackTo, flight, land, openProject } from "./portal";
import { keepDrawing } from "./state";

const router = useRouter();
const { tall, picture } = useWindowPicture();
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const count = projects.length;
const wrap = (i: number) => ((i % count) + count) % count;

const returning = comingBackTo();
/** The window the visitor asked to face. It counts on past the end, so the ring never spins back. */
const target = ref(returning < 0 ? 0 : returning);
/** Where they are facing right now, on the way there. */
const facing = ref(target.value);
const front = computed(() => wrap(Math.round(facing.value)));
const project = computed(() => projects[wrap(target.value)]);

// ── The ring ────────────────────────────────────────────────────────────────
const width = ref(860);
const observer = new ResizeObserver(([entry]) => {
    // A window's own width, which every distance in the ring is a share of.
    width.value = entry.contentRect.width;
});

/** Windows sit on a circle around the visitor, and turn to face them. */
const place = (i: number) => {
    let d = wrap(i - facing.value);
    if (d > count / 2) d -= count;
    const far = Math.abs(d);
    const near = Math.min(1, far);
    const angle = Math.sign(d) * (near * (tall.value ? 0.72 : 0.62) + Math.max(0, far - 1) * 0.46);
    const x = Math.sin(angle) * 1.31 * width.value;
    const z = (-near * 0.38 - (1 - Math.cos(angle)) * 0.23) * width.value;
    const shown = Math.min(1, Math.max(0, 2.7 - far));
    return {
        transform: `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${((-angle * 180 * 0.84) / Math.PI).toFixed(2)}deg)`,
        opacity: shown,
        visibility: shown ? ("visible" as const) : ("hidden" as const),
        zIndex: 20 - Math.round(far * 2),
        "--shade": Math.min(0.5, far * 0.22),
        "--aside": near,
    };
};
/** Pictures load for the windows in view, and for the next one along. */
const wanted = (i: number) => {
    const d = Math.abs(wrap(i - front.value + count / 2) - count / 2);
    return d <= 3;
};

let frame = 0;
let last = 0;
const step = (now: number) => {
    const dt = Math.min(50, now - (last || now - 16)) / 1000;
    last = now;
    const gap = goal() - facing.value;
    facing.value += gap * (1 - Math.exp(-dt * (dragging.value ? 28 : 7.5)));
    if (Math.abs(gap) < 0.0006) {
        facing.value = goal();
        frame = 0;
        return;
    }
    frame = requestAnimationFrame(step);
};
const move = () => {
    if (still) {
        facing.value = goal();
        return;
    }
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(step);
};

const turn = (by: number) => {
    target.value += by;
    move();
};
/** The short way round to a window. */
const face = (i: number) => {
    const d = wrap(i - target.value + count / 2) - count / 2;
    turn(d);
};

// ── Hands ───────────────────────────────────────────────────────────────────
const dragging = ref(false);
const pull = ref(0);
const goal = () => target.value + pull.value;
let startX = 0;
let startY = 0;
let moved = 0;

const onDown = (event: PointerEvent) => {
    if (event.button) return;
    startX = event.clientX;
    startY = event.clientY;
    moved = 0;
    dragging.value = true;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
};
const onMove = (event: PointerEvent) => {
    const dx = event.clientX - startX;
    // Up and down belong to the page, on touch screens too.
    if (moved < 10 && Math.abs(event.clientY - startY) > Math.abs(dx)) return;
    moved = Math.max(moved, Math.abs(dx));
    pull.value = -dx / (width.value * 0.8);
    move();
};
const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    dragging.value = false;
    // A short flick is enough to turn one window.
    const by = Math.abs(pull.value) < 0.5 && moved > 30 ? Math.sign(pull.value) : Math.round(pull.value);
    pull.value = 0;
    turn(by);
};

// A trackpad swipes sideways. Up and down still belong to the page.
let wheeled = 0;
let quiet = 0;
const onWheel = (event: WheelEvent) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    window.clearTimeout(quiet);
    quiet = window.setTimeout(() => (wheeled = 0), 160);
    if (wheeled === Infinity) return;
    wheeled += event.deltaX;
    if (Math.abs(wheeled) < 40) return;
    turn(Math.sign(wheeled));
    wheeled = Infinity;
};

const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest("input, textarea")) return;
    if (event.key === "ArrowRight") turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
};

// ── Opening ─────────────────────────────────────────────────────────────────
const panes = useTemplateRef<HTMLElement[]>("panes");
const frameOf = (i: number) => {
    const el = panes.value![i];
    const { left, top, width: w, height } = el.getBoundingClientRect();
    return { left, top, width: w, height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 };
};
const press = (i: number, event: MouseEvent) => {
    // New tabs still work, because each window is a link.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (moved > 8 && event.detail) return;
    if (i !== wrap(target.value)) face(i);
    else open();
};
const open = () => {
    facing.value = target.value;
    const i = wrap(target.value);
    openProject(router, projects[i], () => frameOf(i));
};
/** The flying copy stands in for the window in front. */
const away = computed(() => (flight.value ? projects.indexOf(flight.value.project) : -1));

let stopDrawing = () => {};
onMounted(() => {
    observer.observe(panes.value![0]);
    window.addEventListener("keydown", onKey);
    stopDrawing = keepDrawing(() => table.wake(), 900);
    // With reduced motion nothing flies, so the return is over already.
    if (returning >= 0 && !flight.value) cameBack();
    else if (returning >= 0) requestAnimationFrame(() => land(() => frameOf(returning)));
});
onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    stopDrawing();
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
});
// The label changes width with the name, and its glass follows.
watch(project, () => requestAnimationFrame(() => table.wake()));
</script>

<template>
    <section class="round" aria-labelledby="built" @wheel="onWheel">
        <h2 id="built">Things I’ve built</h2>
        <div class="circle" :class="{ 'circle--held': dragging }" @pointerdown="onDown">
            <a v-for="(item, i) in projects" :key="item.slug" ref="panes" class="pane" :href="router.resolve({ name: item.to }).href"
                :style="[place(i), away === i ? { visibility: 'hidden' } : {}]" :tabindex="i === wrap(target) ? 0 : -1" :aria-hidden="i !== wrap(target)"
                :aria-label="`Open ${item.name}`" draggable="false" @click="press(i, $event)" @dragstart.prevent>
                <span class="face"><img v-if="wanted(i)" :src="picture(item.slug)" alt="" draggable="false" /></span>
            </a>
        </div>
        <div v-glass-pane="{ radius: 40 }" class="label" :class="{ 'glass-thick': glassMode === 'css' }">
            <button type="button" class="turn" aria-label="Previous project" @click="turn(-1)"><i class="pi pi-arrow-left" aria-hidden="true" /></button>
            <div class="words" aria-live="polite">
                <p class="name">{{ project.name }}</p>
                <p class="blurb">{{ project.blurb }}</p>
            </div>
            <button type="button" class="open" @click="open">Open</button>
            <button type="button" class="turn" aria-label="Next project" @click="turn(1)"><i class="pi pi-arrow-right" aria-hidden="true" /></button>
        </div>
    </section>
</template>

<style scoped>
.round {
    --w: min(62cqw, (100cqh - 13.5rem) * 1.6);
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.1rem;
}

h2 {
    font-size: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: #fff;
    text-shadow: 0 1px 14px rgb(0 0 0 / 0.45);
}

.circle {
    position: relative;
    z-index: 0;
    width: 100%;
    height: calc(var(--w) / 1.6);
    perspective: calc(var(--w) * 1.75);
    transform-style: preserve-3d;
    cursor: grab;
    user-select: none;
    touch-action: none;
}

.circle--held {
    cursor: grabbing;
}

.pane {
    position: absolute;
    left: 50%;
    top: 0;
    width: var(--w);
    height: 100%;
    margin-left: calc(var(--w) / -2);
    border-radius: calc(var(--w) * 0.036);
    box-shadow: 0 0 0 1.5px rgb(255 255 255 / 0.32), 0 calc(var(--w) * 0.05) calc(var(--w) * 0.1) rgb(0 0 0 / 0.42);
    will-change: transform;
}

.pane:focus-visible {
    outline: 3px solid #fff;
    outline-offset: 5px;
}

.face {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: inherit;
    background: rgb(70 62 54);
}

.pane img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
    pointer-events: none;
}

/* Light along the top edge, and less of it on the windows to the sides. */
.pane::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: linear-gradient(rgb(12 9 6 / var(--shade)), rgb(12 9 6 / var(--shade))), linear-gradient(130deg, rgb(255 255 255 / 0.14), transparent 22%);
    box-shadow: inset 0 1px 1px rgb(255 255 255 / 0.55);
}

/* The bar that visionOS hangs under a window, sized as in the intro film. */
.pane::before {
    content: "";
    position: absolute;
    left: 42%;
    width: 16%;
    top: calc(100% + var(--w) * 0.042);
    height: calc(var(--w) * 0.0096);
    border-radius: 99px;
    background: rgb(255 255 255 / 0.9);
    opacity: var(--aside);
}

.label {
    position: relative;
    /* Clear of the shadow that the windows drop. */
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 0.9rem;
    width: min(39rem, 100cqw - 2 * var(--bleed));
    padding: 0.7rem 0.8rem;
    border-radius: 40px;
    color: #fff;
}

.words {
    flex: 1;
    min-width: 0;
    text-align: center;
}

.name {
    font-size: 1.3rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.25;
}

.blurb {
    font-size: 0.9375rem;
    line-height: 1.35;
    text-wrap: balance;
    color: rgb(255 255 255 / 0.85);
}

.turn,
.open {
    flex: none;
    height: 2.75rem;
    border-radius: 99px;
    cursor: pointer;
    transition: background 180ms ease, transform 160ms ease-out;
}

.turn {
    width: 2.75rem;
    background: rgb(255 255 255 / 0.14);
}

.turn:hover {
    background: rgb(255 255 255 / 0.26);
}

.open {
    padding: 0 1.2rem;
    font-size: 0.9375rem;
    font-weight: 500;
    color: #1c1c1e;
    background: rgb(255 255 255 / 0.92);
}

.open:hover {
    background: #fff;
}

.turn:active,
.open:active {
    transform: scale(0.95);
}

/* A phone on its side: the windows matter more than the words. */
@container (max-height: 25rem) {
    .round {
        --w: min(62cqw, (100cqh - 4.6rem) * 1.6);
        gap: 0.7rem;
    }

    h2,
    .blurb {
        position: absolute;
        clip-path: inset(50%);
    }

    .label {
        width: 25rem;
        padding: 0.3rem 0.4rem;
    }

    .turn,
    .open {
        height: 2.4rem;
    }
}

@media (max-aspect-ratio: 4/5) {
    .round {
        --w: min(74cqw, (100cqh - 15rem) * 0.557);
    }

    .circle {
        height: calc(var(--w) / 0.557);
    }

    .pane {
        border-radius: calc(var(--w) * 0.08);
    }

    .label {
        gap: 0.4rem;
        padding: 0.6rem 0.5rem;
    }

    .turn {
        width: 2.5rem;
        height: 2.5rem;
    }

    .open {
        height: 2.5rem;
        padding: 0 0.8rem;
    }

    .name {
        font-size: 1.125rem;
    }

    .blurb {
        font-size: 0.8125rem;
    }
}
</style>
