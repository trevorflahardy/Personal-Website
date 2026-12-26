<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useTheme } from '@/composables/useTheme';
import type { BaroScene } from './baro-scene';
import {
    moods, parts, screens, shakeReaction, wakeReaction,
    type Mood, type PartId, type ScreenId,
} from './baro-content';

const { isDark } = useTheme();

const root = useTemplateRef<HTMLElement>('root');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const fallback = useTemplateRef<HTMLElement>('fallback');
const scene = shallowRef<BaroScene | null>(null);
const failed = ref(false);

const mood = ref<Mood>('calm');
const reaction = ref(moods[0].reaction);
const screenId = ref<ScreenId>('readings');
const partId = ref<PartId>('display');
const chapter = ref(0);
const peeking = ref(false); // readings opened by holding the face

const setMood = (id: Mood) => {
    mood.value = id;
    peeking.value = false;
    reaction.value = moods.find((m) => m.id === id)!.reaction;
};
const shake = () => {
    peeking.value = false;
    reaction.value = shakeReaction;
    scene.value?.shake();
};

watch(mood, (m) => scene.value?.setMood(m));
watch([chapter, screenId, peeking, scene], () => {
    scene.value?.setScreen(chapter.value === 1 || peeking.value ? screenId.value : 'face');
    scene.value?.setPart(chapter.value === 2 ? partId.value : null);
});
watch(partId, (p) => scene.value?.setPart(p));

let scroller: HTMLElement | null = null;
let visibility: IntersectionObserver | null = null;
let inView = true;
let gone = false;

const run = () => scene.value?.setRunning(inView && !document.hidden);

const onScroll = () => {
    if (!root.value || !scroller) return;
    const marks = root.value.querySelectorAll<HTMLElement>('.chapter');
    // Each chapter holds its pose until the next one starts to arrive.
    const h = scroller.clientHeight;
    let t = 0;
    for (let i = 1; i < marks.length; i++) {
        t += Math.min(1, Math.max(0, 1 - marks[i].getBoundingClientRect().top / (h * 0.8)));
    }
    chapter.value = Math.round(t);
    scene.value?.setChapter(t);
};

onMounted(async () => {
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', run);

    try {
        const { createBaroScene } = await import('./baro-scene');
        if (gone || !canvas.value) return;
        scene.value = createBaroScene(canvas.value, {
            reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            onHold: () => { peeking.value = !peeking.value; },
            onTouch: () => {
                if (peeking.value) peeking.value = false;
                else if (mood.value === 'dark' && chapter.value === 0) reaction.value = wakeReaction;
            },
        });
    } catch (error) {
        console.warn('Baro 3D scene unavailable, showing the flat face.', error);
        // No WebGL: show the same face, flat.
        failed.value = true;
        const { createFace } = await import('./baro-face');
        if (gone || !fallback.value) return;
        const face = createFace();
        fallback.value.append(face.canvas);
        const paint = () => { face.setMood(mood.value); face.draw(0, 0, 0, true); };
        paint();
        watch(mood, paint);
        return;
    }

    scene.value.setMood(mood.value);
    visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; run(); });
    visibility.observe(canvas.value);
    run();
    onScroll();
    scene.value.preloadScreens();
});

onBeforeUnmount(() => {
    gone = true;
    scroller?.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', run);
    visibility?.disconnect();
    scene.value?.dispose();
});
</script>

<template>
    <div ref="root" class="journey" :data-mood="mood" :class="{ night: isDark || mood === 'dark' }">
        <div class="stage">
            <canvas v-show="!failed" ref="canvas" class="device" :class="{ ready: scene }" aria-hidden="true" />
            <div v-if="failed" ref="fallback" class="flat" aria-hidden="true" />
        </div>

        <div class="chapters">
            <section class="chapter">
                <div class="copy hero">
                    <h1>Baro</h1>
                    <p class="lead">A small round companion that feels the room around it. I’m building it in Rust, from the circuit board up.</p>
                    <div class="try">
                        <p id="baro-room">Change the room and see how it takes it.</p>
                        <div class="choices" role="group" aria-labelledby="baro-room">
                            <button v-for="m in moods" :key="m.id" type="button" :aria-pressed="mood === m.id" @click="setMood(m.id)">{{ m.label }}</button>
                            <button type="button" @click="shake">Shake it</button>
                        </div>
                        <p class="reaction" aria-live="polite">{{ reaction }}</p>
                    </div>
                </div>
            </section>

            <section class="chapter right">
                <div class="copy">
                    <h2>Hold the face and the numbers appear</h2>
                    <p>The eyes tell you how things are. When you want to know why, press and hold. These are the real screens from the firmware’s simulator.</p>
                    <div class="choices" role="group" aria-label="Choose a screen">
                        <button v-for="s in screens" :key="s.id" type="button" :aria-pressed="screenId === s.id" @click="screenId = s.id">{{ s.label }}</button>
                    </div>
                    <p class="reaction" aria-live="polite">{{ screens.find((s) => s.id === screenId)!.note }}</p>
                </div>
            </section>

            <section class="chapter">
                <div class="copy">
                    <h2>What goes inside</h2>
                    <ul class="parts">
                        <li v-for="p in parts" :key="p.id" :class="{ on: partId === p.id }">
                            <button type="button" :aria-expanded="partId === p.id" @click="partId = p.id" @pointerenter="(e) => e.pointerType === 'mouse' && (partId = p.id)">{{ p.name }}</button>
                            <div class="detail"><p>{{ p.detail }}</p></div>
                        </li>
                    </ul>
                    <p class="small">This model is my sketch of the finished device. Today it runs on a test board.</p>
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.journey {
    --sky: #b4ced6;
    --ground: #dce7e4;
    --text: #13242c;
    --chip: rgba(255, 255, 255, 0.5);

    display: grid;
    color: var(--text);
    transition: color 700ms ease;
}
.journey[data-mood="cold"] { --sky: #9fc0e6; --ground: #e6f0fb; }
.journey[data-mood="hot"] { --sky: #f09a72; --ground: #f9d9a6; }
.journey[data-mood="stuffy"] { --sky: #b0aa80; --ground: #d8d2b2; }
.journey.night { --sky: #17303c; --ground: #2b4b58; --text: #eef5f6; --chip: rgba(255, 255, 255, 0.13); }
.journey.night[data-mood="cold"] { --sky: #14294a; --ground: #35577f; }
.journey.night[data-mood="hot"] { --sky: #54241a; --ground: #8a4a2a; }
.journey.night[data-mood="stuffy"] { --sky: #33301c; --ground: #56502f; }
.journey[data-mood="dark"] { --sky: #0d1424; --ground: #1b2740; }

@property --sky { syntax: "<color>"; inherits: true; initial-value: #b4ced6; }
@property --ground { syntax: "<color>"; inherits: true; initial-value: #dce7e4; }

.stage,
.chapters { grid-area: 1 / 1; min-width: 0; }

.stage {
    position: sticky;
    top: 0;
    height: 100vh;
    height: 100dvh;
    background: linear-gradient(var(--sky), var(--ground));
    transition: --sky 900ms ease, --ground 900ms ease;
}

.device {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
    opacity: 0;
    transition: opacity 500ms ease;
}
.device.ready { opacity: 1; }

.flat {
    position: absolute;
    top: 50%;
    right: 12%;
    width: min(38vw, 60vh);
    aspect-ratio: 1;
    translate: 0 -50%;
    border: 1.6rem solid var(--yellow);
    border-radius: 50%;
    overflow: hidden;
}
.flat :deep(canvas) { width: 100%; height: 100%; display: block; }

.chapters { position: relative; pointer-events: none; }

.chapter {
    display: flex;
    align-items: center;
    min-height: 100vh;
    min-height: 100dvh;
    padding: 5rem clamp(1.5rem, 7vw, 8rem);
    margin-bottom: 45vh;
}
.chapter:last-child { margin-bottom: 25vh; }
.chapter.right { justify-content: flex-end; }

.copy { width: min(27rem, 38vw); pointer-events: auto; }
.copy > * + * { margin-top: 1.25rem; }

h1 { font-size: clamp(6rem, 15vw, 14rem); line-height: 0.8; letter-spacing: -0.05em; margin-left: -0.05em; }
.lead { font-size: clamp(1.25rem, 1.7vw, 1.6rem); line-height: 1.35; }
.hero > .lead { margin-top: 2.25rem; }
.hero > .try { margin-top: 2.5rem; }
.try > * + * { margin-top: 0.8rem; }

.choices { display: flex; flex-wrap: wrap; gap: 0.5rem; }

.choices button {
    min-height: 2.75rem;
    padding: 0 1.05rem;
    border-radius: 0.8rem;
    background: var(--chip);
    font-weight: 600;
    cursor: pointer;
    transition: background-color 160ms ease-out, color 160ms ease-out, transform 120ms ease-out;
}
.choices button:active { transform: scale(0.96); }
.choices button[aria-pressed="true"] { background: var(--yellow); color: #13242c; }
@media (hover: hover) {
    .choices button:not([aria-pressed="true"]):hover { background: color-mix(in srgb, var(--chip), var(--text) 14%); }
}

.reaction { min-height: 3em; }

.parts { list-style: none; margin: 1.75rem 0 0; padding: 0; }
.parts button {
    display: block;
    width: 100%;
    min-height: 2.75rem;
    text-align: left;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.2;
    opacity: 0.72;
    cursor: pointer;
    transition: opacity 160ms ease-out;
}
.parts .on button { opacity: 1; }
.detail {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    transition: grid-template-rows 240ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease-out;
}
.detail p { overflow: hidden; }
.parts .on .detail { grid-template-rows: 1fr; opacity: 1; padding-bottom: 0.75rem; }
.small { font-size: 1rem; }

@media (max-aspect-ratio: 95/100) {
    .chapter, .chapter.right { align-items: flex-end; justify-content: flex-start; padding: 46vh 1.5rem 3rem; margin-bottom: 30vh; }
    .copy { width: 100%; max-width: 36rem; }
    .copy > * + *, .hero > .lead, .hero > .try { margin-top: 0.9rem; }
    h1 { font-size: 4.5rem; }
    .reaction { min-height: 0; }
    .parts button { font-size: 1.2rem; min-height: 2.6rem; }
    .flat { top: 27%; right: 50%; width: 38vh; translate: 50% -50%; }
}

@media (prefers-reduced-motion: reduce) {
    .journey, .stage, .device, .detail, .choices button { transition: none; }
}
</style>
