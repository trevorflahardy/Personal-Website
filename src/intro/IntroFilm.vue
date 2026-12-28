<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useDocumentVisibility } from "@vueuse/core";
import { glassSettled } from "@/glass/registry";
import { endFilm } from "./film";
import { HOLD_MS, onAnyKeyHeld } from "./hold";

const props = defineProps<{
    video: HTMLVideoElement;
    /** False while the loading screen still covers the film. */
    ready: boolean;
}>();

const screen = useTemplateRef<HTMLElement>("screen");
const place = useTemplateRef<HTMLElement>("place");
const muted = ref(false);
const leaving = ref(false);
const holding = ref(false);

/** Long enough for the glass to start on a slow machine, then go on without it. */
const GLASS_WAIT_MS = 4_000;

// The site's window in the film: its width, and how far its middle sits above
// the middle of the picture, as parts of the room picture's own size.
const FILM_WINDOW_WIDTH = 0.64;
const FILM_WINDOW_RAISE = 0.04;
const CLOSER_DELAY_MS = 250;
const CLOSER_MS = 1_100;

const nextFrame = () => new Promise(requestAnimationFrame);

/**
 * On a small screen the live window is larger than the film's, to keep the text
 * readable. It starts at the film's size and comes closer as the film fades.
 * Resolves once the page has been drawn at the film's size.
 */
const comeCloser = async () => {
    const shell = document.querySelector<HTMLElement>(".shell");
    if (!shell || !place.value) return;

    const live = place.value.getBoundingClientRect();
    const roomWidth = Math.max(window.innerWidth, (window.innerHeight * 16) / 9);
    const scale = (FILM_WINDOW_WIDTH * roomWidth) / live.width;
    if (scale > 0.99) return;

    const filmMiddle = window.innerHeight / 2 - FILM_WINDOW_RAISE * ((roomWidth * 9) / 16);
    const liveMiddle = live.top + live.height / 2;
    const box = shell.getBoundingClientRect();
    shell.style.transformOrigin = `${live.left + live.width / 2 - box.left}px ${liveMiddle - box.top}px`;

    const pose = (left: number) => {
        shell.style.transform = left
            ? `translateY(${(filmMiddle - liveMiddle) * left}px) scale(${1 + (scale - 1) * left})`
            : "";
        document.dispatchEvent(new Event("glass-move"));
    };
    pose(1);
    await nextFrame();
    await nextFrame();

    // Stepped by hand, because the glass is drawn on this thread. A CSS
    // animation would run ahead of it on a slow machine.
    const start = performance.now() + CLOSER_DELAY_MS;
    const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / CLOSER_MS));
        pose(1 - t * t * t * (t * (6 * t - 15) + 10));
        if (t < 1) requestAnimationFrame(step);
        else shell.style.transformOrigin = "";
    };
    requestAnimationFrame(step);
};

const leave = async () => {
    if (leaving.value) return;
    // The last frame stays up until the live page can replace it.
    await Promise.race([glassSettled, new Promise((resolve) => setTimeout(resolve, GLASS_WAIT_MS))]);
    if (props.video.ended) await comeCloser();
    leaving.value = true;
};

const setMuted = (value: boolean) => {
    props.video.muted = value;
    muted.value = value;
};

const play = async () => {
    try {
        await props.video.play();
    } catch {
        // Browsers block sound until the visitor has clicked something.
        setMuted(true);
        await props.video.play().catch(endFilm);
    }
};

// A tab that loaded in the background starts once it is looked at.
const visibility = useDocumentVisibility();
const canStart = computed(() => props.ready && visibility.value === "visible");
let started = false;
const start = () => {
    if (!canStart.value || started) return;
    started = true;
    play();
};
watch(canStart, start);

/** On a replay the page can be anywhere. The film ends on its first screen. */
const goToStart = () => {
    const page = document.querySelector("#main-content");
    if (page) page.scrollTop = 0;
};

let stopKeys = () => {};
const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") leave();
};
const before = document.activeElement;

onMounted(() => {
    const { video } = props;
    video.className = "h-full w-full object-cover";
    video.addEventListener("ended", leave, { once: true });
    video.addEventListener("error", endFilm, { once: true });
    screen.value?.prepend(video);
    start();
    window.addEventListener("keydown", onKey);
    stopKeys = onAnyKeyHeld(leave, (now) => (holding.value = now));
});

onBeforeUnmount(() => {
    stopKeys();
    window.removeEventListener("keydown", onKey);
    // The page could not hold the focus while the film was up.
    requestAnimationFrame(() => before instanceof HTMLElement && before.focus({ preventScroll: true }));
});
</script>

<template>
    <div
        ref="screen"
        class="intro fixed inset-0 z-[150] bg-black"
        :class="{ 'intro--leaving': leaving }"
        role="region"
        aria-label="Intro film"
        @animationend.self="goToStart"
        @transitionend.self="endFilm"
        @click="muted && setMuted(false)">
        <div ref="place" class="intro-place" aria-hidden="true" />
        <div class="intro-controls absolute bottom-6 right-6 flex gap-2">
            <button v-if="muted" type="button" class="intro-button" @click.stop="setMuted(false)">
                <i class="pi pi-volume-off text-sm" aria-hidden="true" />
                Sound on
            </button>
            <button type="button" class="intro-button" :class="{ 'intro-button--holding': holding }" @click.stop="leave">
                Skip intro
                <span class="intro-hint">or hold any key</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.intro {
    animation: intro-in 400ms ease-out;
    transition: opacity 600ms ease-in-out;
}
.intro--leaving {
    opacity: 0;
    pointer-events: none;
}
/* Where the live window is, to measure it. */
.intro-place {
    position: absolute;
    visibility: hidden;
    left: var(--window-x);
    top: var(--window-y);
    width: var(--window-w);
    height: var(--window-h);
}
.intro-controls {
    animation: intro-controls-in 500ms 1.2s ease-out backwards;
}
.intro-button {
    position: relative;
    overflow: hidden;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    height: 2.5rem;
    padding: 0 1rem;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(20, 20, 20, 0.62);
    color: rgba(255, 255, 255, 0.92);
    font-size: 0.875rem;
    cursor: pointer;
    transition: background 200ms ease;
}
/* Fills up while a key is held. */
.intro-button::before {
    content: "";
    position: absolute;
    inset: 0;
    background: rgba(255, 255, 255, 0.28);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 200ms ease-out;
}
.intro-button--holding::before {
    transform: none;
    transition: transform calc(v-bind(HOLD_MS) * 1ms) linear;
}
.intro-hint {
    color: rgba(255, 255, 255, 0.6);
}
@media (hover: none) {
    .intro-hint {
        display: none;
    }
}
.intro-button:hover {
    background: rgba(20, 20, 20, 0.82);
}
.intro-button:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
}
@keyframes intro-in {
    from {
        opacity: 0;
    }
}
@keyframes intro-controls-in {
    from {
        opacity: 0;
    }
}
</style>
