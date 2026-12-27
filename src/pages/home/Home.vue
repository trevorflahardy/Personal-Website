<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { glassMode, roomLight } from "@/glass/registry";
import { atTable, onLabel, table } from "@/worlds/state";
import { stops, worldCopy } from "./stops";
import { useStops } from "./useStops";
import HelloPanel from "./HelloPanel.vue";
import WorldPanel from "./WorldPanel.vue";
import JobStack from "./windows/JobStack.vue";
import ProjectRing from "./windows/ProjectRing.vue";
import { comingBackTo } from "./windows/portal";
import { onSlide, onTour } from "./windows/slide";
import { surrounded } from "./windows/state";

const startAt = comingBackTo() < 0 ? 0 : stops.findIndex((item) => item.id === "projects");
const { current, stop, trackHeight, turning, go } = useStops(startAt);

// Projects and jobs have no window of their own. They fill the room instead,
// which goes darker behind them.
watch(
    () => stop.value.id === "projects" || stop.value.id === "work",
    (now) => {
        surrounded.value = now;
        roomLight.dim = now ? 0.42 : 0;
        table.wake();
    },
    { immediate: true },
);
onBeforeUnmount(() => {
    surrounded.value = false;
    roomLight.dim = 0;
});

// The first window goes off to the right, away from the sidebar. The small ones
// beside the worlds come and go on the left, where they hang.
const pane = useTemplateRef<HTMLElement>("pane");
let stopSliding = () => {};
onMounted(() => {
    stopSliding = onSlide((out, at) => {
        const style = pane.value!.style;
        const way = at === 0 ? `${out} * (100vw - var(--window-x, 0px))` : `${-out} * (100% + var(--shell-x) + 2rem)`;
        style.transform = out > 0 ? `translateX(calc(${way}))` : "";
        style.willChange = out > 0 && out < 1 ? "transform" : "";
        style.visibility = out === 1 ? "hidden" : "";
        table.wake();
    });
});
onBeforeUnmount(() => stopSliding());

const copy = computed(() => (stop.value.world ? worldCopy[stop.value.world] : null));

/** The glass thins out along with the words on it. */
const meltGlass = (el: Element) => {
    el.querySelectorAll<HTMLElement>("[data-glass-pane]").forEach((pane) => (pane.dataset.glassOff = ""));
    table.wake();
};

// Drag anywhere over the table to turn the world. It springs back on release.
const surface = useTemplateRef<HTMLElement>("surface");
const dragging = ref(false);
let startX = 0;
let moved = false;
const LIMIT = 0.6;

const onDown = (event: PointerEvent) => {
    moved = false;
    if (!copy.value || event.pointerType === "touch") return;
    dragging.value = true;
    startX = event.clientX;
    surface.value?.setPointerCapture(event.pointerId);
};
const onMove = (event: PointerEvent) => {
    table.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    table.pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    if (!dragging.value) return;
    if (Math.abs(event.clientX - startX) > 5) moved = true;
    const turn = (event.clientX - startX) / 420;
    table.yaw = LIMIT * Math.tanh(turn / LIMIT);
    table.wake();
};
/** A click or tap that was not a drag. The table looks what it was on. */
const onClick = (event: MouseEvent) => {
    if (!copy.value || moved) return;
    table.tap = { x: (event.clientX / window.innerWidth) * 2 - 1, y: (event.clientY / window.innerHeight) * 2 - 1 };
    table.wake();
};
const onUp = () => {
    dragging.value = false;
    table.yaw = 0;
    table.wake();
};
</script>

<template>
    <div :style="{ height: trackHeight }">
        <div class="stage" @pointermove="onMove">
            <!-- Browsers without WebGL see a picture of each world instead. -->
            <Teleport v-if="glassMode === 'css'" to="main" defer>
                <Transition name="swap">
                    <div v-if="atTable && stop.world" :key="stop.id" class="still" aria-hidden="true">
                        <img class="still-day" :src="`/worlds/${stop.world}-day.webp`" alt="" loading="lazy" />
                        <img class="still-night" :src="`/worlds/${stop.world}-night.webp`" alt="" loading="lazy" />
                    </div>
                </Transition>
            </Teleport>

            <div ref="surface" class="surface" :class="{ 'surface--live': copy, 'surface--label': onLabel, 'surface--held': dragging }"
                @click="onClick" @pointerdown="onDown" @pointerup="onUp" @pointercancel="onUp" />

            <!-- One window for the whole page. Its words change while it is off the screen. -->
            <section ref="pane" v-glass-pane class="window" :data-glass-off="turning ? '' : undefined" :inert="surrounded"
                :class="{ 'window--aside': stop.id !== 'hello', 'glass-thick': glassMode === 'css' }">
                <HelloPanel v-if="stop.id === 'hello'" @start="go(1)" />
                <WorldPanel v-else-if="copy" :key="stop.id" :copy="copy" />
            </section>

            <!-- WebGL rooms turn down their own lights. -->
            <Teleport v-if="glassMode === 'css'" to="main" defer>
                <div class="dusk" :class="{ 'dusk--on': surrounded }" aria-hidden="true" />
            </Teleport>
            <div class="around">
                <Transition name="arrive" mode="out-in" @before-leave="meltGlass">
                    <ProjectRing v-if="stop.id === 'projects'" />
                    <JobStack v-else-if="stop.id === 'work'" />
                </Transition>
            </div>

            <nav class="stops" :class="{ 'stops--table': onTour }" aria-label="Sections">
                <button v-for="(item, i) in stops" :key="item.id" type="button" class="stop"
                    :aria-current="i === current ? 'step' : undefined" @click="go(i)">
                    <span class="stop-name">{{ item.name }}</span>
                    <span class="stop-dot" aria-hidden="true" />
                </button>
            </nav>
        </div>
    </div>
</template>

<style scoped>
.stage {
    position: sticky;
    top: 0;
    /* The scroller fills the space above the footer. */
    height: calc(100% / v-bind("1 + (stops.length - 1) * 1.5"));
    /* Windows around the visitor reach the sides of the screen. */
    overflow: visible clip;
}

.surface {
    position: absolute;
    inset: 0;
    pointer-events: none;
}

.surface--live {
    pointer-events: auto;
    cursor: grab;
}

.surface--label {
    cursor: pointer;
}

.surface--held {
    cursor: grabbing;
}

.still {
    position: fixed;
    inset: 0;
    z-index: 15;
}

.still img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

html.dark .still-day,
html:not(.dark) .still-night {
    display: none;
}

.window {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: var(--window-radius);
    overflow: hidden;
    /* Its panels lay out by its width, not the browser's. */
    container-type: size;
}

/* The whole room, for windows that hang around the visitor. */
.around {
    position: absolute;
    inset: 0 calc(-1 * var(--bleed));
    overflow: clip;
    /* Its own layers stay below the stop menu. */
    isolation: isolate;
    container-type: size;
    pointer-events: none;
}

.around > * {
    pointer-events: auto;
}

.dusk {
    position: fixed;
    inset: 0;
    z-index: 15;
    background: #000;
    opacity: 0;
    pointer-events: none;
    transition: opacity 600ms ease;
}

.dusk--on {
    opacity: 0.42;
}

/* On wide screens it floats in the room, next to the sidebar if that is open. */
@media (min-width: 1024px) {
    .window {
        left: calc(var(--window-x) - var(--shell-x) + var(--window-inset));
        top: calc(var(--window-y) - var(--shell-y));
        width: calc(var(--window-w) - var(--window-inset));
        height: var(--window-h);
    }
}

.window--aside {
    left: 0;
    top: 0;
    width: min(100%, 23rem);
    height: 15.5rem;
}

.stops {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    transition: right 700ms cubic-bezier(0.32, 0.72, 0, 1), top 700ms cubic-bezier(0.32, 0.72, 0, 1);
}

@media (min-width: 1024px) {
    .stops:not(.stops--table) {
        right: calc(var(--window-x) - var(--shell-x) + 0.75rem);
        top: calc(var(--window-y) - var(--shell-y) + var(--window-h) / 2);
    }
}

.stop {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 2rem;
    padding: 0.4rem 0.5rem;
    cursor: pointer;
    color: rgb(255 255 255 / 0.75);
}

/* The names take no clicks, because they can lie over other buttons. */
.stop-name {
    position: absolute;
    right: 100%;
    white-space: nowrap;
    pointer-events: none;
    font-size: 0.8125rem;
    opacity: 0;
    transform: translateX(4px);
    transition: opacity 200ms ease, transform 200ms ease;
    text-shadow: 0 1px 8px rgb(0 0 0 / 0.6);
}

.stops:hover .stop-name,
.stop:focus-visible .stop-name {
    opacity: 1;
    transform: none;
}

.stop-dot {
    width: 7px;
    height: 7px;
    border-radius: 99px;
    background: currentColor;
    box-shadow: 0 0 5px rgb(0 0 0 / 0.4);
    opacity: 0.55;
    transition: height 300ms ease, opacity 300ms ease;
}

.stop[aria-current] .stop-dot {
    height: 22px;
    opacity: 1;
}

.swap-enter-active {
    transition: opacity 420ms ease 260ms;
}

.swap-leave-active {
    transition: opacity 160ms ease;
}

.swap-enter-from,
.swap-leave-to {
    opacity: 0;
}

.arrive-enter-active {
    transition: opacity 520ms ease, transform 900ms cubic-bezier(0.32, 0.72, 0, 1);
}

.arrive-leave-active {
    transition: opacity 220ms ease, transform 260ms ease-in;
}

/* Windows come forward out of the room, and go back into it. */
.arrive-enter-from {
    opacity: 0;
    transform: scale(0.86);
}

.arrive-leave-to {
    opacity: 0;
    transform: scale(0.95);
}

@media (max-width: 640px) {
    /* Drops the picture's title below the window. */
    .still img {
        height: 125%;
    }

    .stops {
        right: 0.1rem;
    }

    .stop {
        min-height: 0;
    }

    .stop-name {
        display: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .stops,
    .swap-enter-active,
    .swap-leave-active,
    .arrive-enter-active,
    .arrive-leave-active,
    .dusk {
        transition: none;
    }
}
</style>
