<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { glassMode } from "@/glass/registry";
import { atTable, onLabel, table } from "@/worlds/state";
import { stops, worldCopy } from "./stops";
import { useStops } from "./useStops";
import HelloPanel from "./HelloPanel.vue";
import ProjectsPanel from "./ProjectsPanel.vue";
import WorkPanel from "./WorkPanel.vue";
import WorldPanel from "./WorldPanel.vue";

const { current, stop, trackHeight, turning, go } = useStops();

const copy = computed(() => (stop.value.world ? worldCopy[stop.value.world] : null));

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

            <!-- One window for the whole page. It moves aside for the table. -->
            <section v-glass-pane class="window" :data-glass-off="turning ? '' : undefined" :class="{ 'window--aside': atTable, 'window--away': turning, 'glass-thick': glassMode === 'css' }">
                <Transition name="swap" mode="out-in">
                    <HelloPanel v-if="stop.id === 'hello'" @start="go(1)" />
                    <WorldPanel v-else-if="copy" :key="stop.id" :copy="copy" />
                    <ProjectsPanel v-else-if="stop.id === 'projects'" />
                    <WorkPanel v-else />
                </Transition>
            </section>

            <nav class="stops" :class="{ 'stops--table': atTable }" aria-label="Sections">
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
    overflow: hidden;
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
    transition: opacity 260ms ease;
}

/* Clears the way while the camera flies. */
.window--away {
    opacity: 0;
    pointer-events: none;
    /* It changes size once it has faded, because doing that slowly costs a layout every frame. */
    transition:
        opacity 260ms ease,
        left 0s 260ms,
        top 0s 260ms,
        width 0s 260ms,
        height 0s 260ms;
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
}

@media (min-width: 1024px) {
    .stops:not(.stops--table) {
        right: calc(var(--window-x) - var(--shell-x) + 0.75rem);
        top: calc(var(--window-y) - var(--shell-y) + var(--window-h) / 2);
    }
}

.stop {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.5rem;
    cursor: pointer;
    color: rgb(255 255 255 / 0.75);
}

.stop-name {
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

@media (max-width: 640px) {
    /* Drops the picture's title below the window. */
    .still img {
        height: 125%;
    }

    .stops {
        right: 0.1rem;
    }

    .stop-name {
        display: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .window,
    .swap-enter-active,
    .swap-leave-active {
        transition: none;
    }
}
</style>
