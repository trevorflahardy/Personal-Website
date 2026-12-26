<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import {
    moods, parts, screens, shakeReaction, wakeReaction,
    type Mood, type PartId, type ScreenId,
} from './baro-content';

const { isDark } = useTheme();

const root = useTemplateRef<HTMLElement>('root');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const fallback = useTemplateRef<HTMLElement>('fallback');

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createBaroScene } = await import('./baro-scene');
    return createBaroScene(el, {
        reducedMotion,
        onHold: () => { peeking.value = !peeking.value; },
        onTouch: () => {
            if (peeking.value) peeking.value = false;
            else if (mood.value === 'dark' && chapter.value === 0) reaction.value = wakeReaction;
        },
    });
});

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
const shown = computed(() => (chapter.value === 1 || peeking.value ? screenId.value : 'face'));
watch([chapter, shown, scene], () => {
    scene.value?.setScreen(shown.value);
    scene.value?.setPart(chapter.value === 2 ? partId.value : null);
});
watch(partId, (p) => scene.value?.setPart(p));

let scroller: HTMLElement | null = null;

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

watch(scene, (s) => {
    if (!s) return;
    s.setMood(mood.value);
    onScroll();
    s.preloadScreens();
});

// No WebGL: show the same face, flat.
watch(failed, async () => {
    const { createFace } = await import('./baro-face');
    if (!fallback.value) return;
    const face = createFace();
    fallback.value.append(face.canvas);
    watch(mood, (m) => { face.setMood(m); face.draw(0, 0, 0, true); }, { immediate: true });
}, { flush: 'post' });

onMounted(() => {
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll));
</script>

<template>
    <div ref="root" class="journey" :data-mood="mood" :class="{ night: isDark || mood === 'dark' }">
        <div class="stage">
            <canvas v-show="!failed" ref="canvas" class="device" :class="{ ready: scene }" aria-hidden="true" />
            <div v-if="failed" class="flat" :class="{ left: chapter === 1 }" aria-hidden="true">
                <div v-show="shown === 'face'" ref="fallback" />
                <img v-if="shown !== 'face'" :src="screens.find((s) => s.id === shown)!.src" alt="">
            </div>
        </div>

        <div class="chapters">
            <section class="chapter snap">
                <div class="copy hero">
                    <h1>Baro</h1>
                    <p class="lead">A small round companion that feels the room around it. Nobody asked for one. I’m building it for fun, to see if I can make a whole device myself, from the circuit board up.</p>
                    <p class="small">This is my 3D sketch of it. The sensors and screens work today. The eyes come next.</p>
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

            <section class="chapter right snap">
                <div class="copy">
                    <h2>Hold the face and the numbers appear</h2>
                    <p>The eyes are there to tell you how things are. When you want to know why, press and hold. These are the real screens from the firmware’s simulator.</p>
                    <div class="choices" role="group" aria-label="Choose a screen">
                        <button v-for="s in screens" :key="s.id" type="button" :aria-pressed="screenId === s.id" @click="screenId = s.id">{{ s.label }}</button>
                    </div>
                    <p class="reaction" aria-live="polite">{{ screens.find((s) => s.id === screenId)!.note }}</p>
                </div>
            </section>

            <section class="chapter snap">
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
@media (min-aspect-ratio: 95/100) { .flat.left { right: auto; left: 12%; } }
.flat > div { height: 100%; }
.flat :deep(canvas), .flat img { width: 100%; height: 100%; display: block; }

.chapters { position: relative; pointer-events: none; }

.chapter {
    display: flex;
    align-items: center;
    min-height: 100vh;
    min-height: 100dvh;
    padding: 5rem clamp(1.5rem, 7vw, 8rem);
    margin-bottom: 20vh;
}
.chapter:last-child { margin-bottom: 0; }
.chapter.right { justify-content: flex-end; }

.copy { width: min(27rem, 38vw); pointer-events: auto; }
.copy > * + * { margin-top: 1.25rem; }

h1 { font-weight: 700; font-size: clamp(6rem, 15vw, 14rem); line-height: 0.8; letter-spacing: -0.05em; margin-left: -0.05em; }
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
    line-height: 1.2;
    opacity: 0.72;
    cursor: pointer;
    transition: opacity 160ms ease-out;
}
.parts .on button { opacity: 1; font-weight: 500; }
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
    .chapter, .chapter.right { align-items: flex-end; justify-content: flex-start; padding: 46vh 1.5rem 3rem; margin-bottom: 20vh; }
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

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    @media (max-aspect-ratio: 95/100) { .copy > * { animation: clear-stage linear both; animation-timeline: view(block 38% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
