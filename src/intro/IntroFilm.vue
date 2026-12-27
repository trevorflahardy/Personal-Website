<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { glassSettled } from "@/glass/registry";
import { endFilm } from "./film";

const props = defineProps<{ video: HTMLVideoElement }>();

const screen = useTemplateRef<HTMLElement>("screen");
const muted = ref(false);
const leaving = ref(false);

/** Long enough for the glass to start on a slow machine, then go on without it. */
const GLASS_WAIT_MS = 4_000;

const leave = async () => {
    // The last frame stays up until the live page can replace it.
    await Promise.race([glassSettled, new Promise((resolve) => setTimeout(resolve, GLASS_WAIT_MS))]);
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

const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") leave();
};

onMounted(() => {
    const { video } = props;
    video.className = "h-full w-full object-cover";
    video.addEventListener("ended", leave, { once: true });
    video.addEventListener("error", endFilm, { once: true });
    screen.value?.prepend(video);
    window.addEventListener("keydown", onKey);
    play();
});

onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
    <div
        ref="screen"
        class="intro fixed inset-0 z-[150] bg-black"
        :class="{ 'intro--leaving': leaving }"
        role="region"
        aria-label="Intro film"
        @transitionend.self="endFilm"
        @click="muted && setMuted(false)">
        <div class="intro-controls absolute bottom-6 right-6 flex gap-2">
            <button v-if="muted" type="button" class="intro-button" @click.stop="setMuted(false)">
                <i class="pi pi-volume-off text-sm" aria-hidden="true" />
                Sound on
            </button>
            <button type="button" class="intro-button" @click.stop="leave">Skip intro</button>
        </div>
    </div>
</template>

<style scoped>
.intro {
    transition: opacity 600ms ease-in-out;
}
.intro--leaving {
    opacity: 0;
    pointer-events: none;
}
.intro-controls {
    animation: intro-controls-in 500ms 1.2s ease-out backwards;
}
.intro-button {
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
.intro-button:hover {
    background: rgba(20, 20, 20, 0.82);
}
.intro-button:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
}
@keyframes intro-controls-in {
    from {
        opacity: 0;
    }
}
</style>
