<script setup lang="ts">
import '@fontsource-variable/brygada-1918';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import FlatTree from './FlatTree.vue';
import { byId, history, people } from './family';
import { findPath, relationship } from './relationship';

useLenis();
const { isDark } = useTheme();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const past = useTemplateRef<HTMLElement>('past');
const tags = new Map<string, HTMLElement>();

// The scene says where everyone is; the buttons follow without re-rendering.
const place = (id: string, x: number, y: number, radius: number, shown: number) => {
    const el = tags.get(id);
    if (!el) return;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.setProperty('--r', `${radius}px`);
    el.style.visibility = shown > 0.5 ? 'visible' : 'hidden';
};

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createTreeScene } = await import('./tree-scene');
    return createTreeScene(el, { reducedMotion, onPlace: place });
});

// ── Two people and the thread between them ──────────────────────────────────
const from = ref('maya');
const to = ref<string | null>('theo');
const name = (id: string) => byId.get(id)!.name;
const link = computed(() => (to.value && to.value !== from.value ? relationship(from.value, to.value) : null));
const onPath = computed(() => new Set(link.value ? findPath(from.value, to.value!).map((s) => s.id) : [from.value]));
const between = computed(() => {
    if (!link.value) return '';
    const names = findPath(from.value, to.value!).slice(1, -1).map((s) => name(s.id));
    if (!names.length) return 'They’re right next to each other.';
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    return `The thread runs through ${list}.`;
});

const pick = (id: string) => {
    if (to.value) { from.value = id; to.value = null; } // start a new pair
    else if (id !== from.value) to.value = id;
};
const swap = () => { if (to.value) [from.value, to.value] = [to.value, from.value]; };

// ── History ─────────────────────────────────────────────────────────────────
const step = ref(history.length);
const chapter = ref(0);
const everyone = new Set(people.map((p) => p.id));
const members = shallowRef(everyone);
watch([step, chapter], () => {
    members.value = chapter.value === 1 ? new Set(history.slice(0, step.value).flatMap((h) => h.adds)) : everyone;
});

watch([from, to, scene], () => scene.value?.setPath(from.value, link.value ? to.value : null));
watch([members, scene], () => scene.value?.setMembers(members.value));
watch([chapter, scene], () => scene.value?.showThread(chapter.value === 0));
watch([isDark, scene], () => scene.value?.setNight(isDark.value));

let scroller: HTMLElement | null = null;
const onScroll = () => {
    if (past.value && scroller) chapter.value = past.value.getBoundingClientRect().top < scroller.clientHeight * 0.45 ? 1 : 0;
};
onMounted(() => {
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
});
onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll));
</script>

<template>
    <article class="rootline">
        <div class="journey">
            <div class="stage">
                <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
                <FlatTree v-if="failed" :from="from" :to="link ? to : null" :members="members" :thread="chapter === 0" @place="place" />
                <div class="people" role="group" aria-label="People in the tree" :class="{ quiet: chapter === 1 }">
                    <button
                        v-for="p in people" :key="p.id" :ref="(el) => { if (el) tags.set(p.id, el as HTMLElement); }"
                        type="button" :aria-label="p.name" :aria-pressed="from === p.id || to === p.id" :class="{ path: onPath.has(p.id) }" :disabled="chapter === 1" @click="pick(p.id)"
                    ><span>{{ p.name }}</span></button>
                </div>
            </div>

            <div class="chapters">
                <section class="chapter first">
                    <header>
                        <h1>Rootline</h1>
                        <p>A family tree the whole family builds together. Pick two people and it tells you how they’re related.</p>
                    </header>
                    <div class="answer">
                        <p class="sentence" aria-live="polite">
                            <select v-model="from" aria-label="First person"><option v-for="p in people" :key="p.id" :value="p.id" :disabled="p.id === to">{{ p.name }}</option></select>
                            is
                            <span class="whose"><select :value="to ?? ''" aria-label="Second person" @change="to = ($event.target as HTMLSelectElement).value"><option value="" disabled>someone</option><option v-for="p in people" :key="p.id" :value="p.id" :disabled="p.id === from">{{ p.name }}</option></select>’s</span>{{ ' ' }}<strong>{{ link ?? '…' }}</strong>
                        </p>
                        <p v-if="link" class="between">{{ between }} <button type="button" @click="swap">Swap them</button></p>
                        <p v-else class="between">Now pick someone else for {{ name(from) }}.</p>
                    </div>
                </section>

                <section ref="past" class="chapter second">
                    <div>
                        <h2>Take the tree back in time</h2>
                        <p>Rootline keeps every change. The person who owns the tree can save a snapshot, look through the history and roll back to it.</p>
                    </div>
                    <div class="time">
                        <label for="rootline-step">{{ history[step - 1].text }}</label>
                        <input id="rootline-step" v-model.number="step" type="range" min="1" :max="history.length" :aria-valuetext="history[step - 1].text">
                        <p>Change {{ step }} of {{ history.length }}</p>
                    </div>
                </section>
            </div>
        </div>

        <section class="app">
            <figure>
                <img src="/rootline/tree-view.webp" width="1480" height="747" loading="lazy" alt="Rootline’s tree view in dark mode, with 15 people from a demo family joined by lines">
                <figcaption>The app itself, with its demo family. The family further up is one I made up for this page.</figcaption>
            </figure>
            <div class="text">
                <div>
                    <h2>Everyone looks after their own branch</h2>
                    <p>You invite relatives with a link or a code. They can add their own descendants, but they can’t change anyone else’s part of the tree. Some people can be set to only look.</p>
                    <p>While you’re both in the tree you see each other’s cursors, and changes show up as they happen.</p>
                </div>
                <div>
                    <h2>You can take it with you</h2>
                    <p>Trees come in and go out as GEDCOM, the file format most genealogy sites use. You can also save one as an image or a PDF to print. Each person can have a profile photo and a gallery.</p>
                    <p>I built it in a week in March 2026 with Next.js, React and Supabase. The tree is drawn with React Flow.</p>
                </div>
            </div>
        </section>
    </article>
</template>

<style scoped>
.rootline {
    --sky: #d9d3f2;
    --hill: #4d8a6c;
    --on-hill: #ffffff;
    --ink: #2f1d33;
    --paper: #ece8f8;
    --tag: #fffaf0;

    background: var(--paper);
    color: var(--ink);
    font-family: "Brygada 1918 Variable", Georgia, serif;
    font-size: 1.2rem;
    line-height: 1.45;
}
:global(html.dark .rootline) {
    --sky: #262a5a;
    --hill: #1d4a4c;
    --ink: #efeafd;
    --paper: #1c1f45;
}

:where(.rootline) :where(h1, h2, p, figure) { margin: 0; }
h1, h2 { font-weight: 500; line-height: 1.02; letter-spacing: -0.02em; text-wrap: balance; }
h1 { font-weight: 650; }
h1 { font-size: clamp(3.5rem, 6.4vw, 6.5rem); line-height: 0.9; }
h2 { font-size: clamp(2rem, 3.2vw, 3rem); }
.rootline :focus-visible { outline: 3px solid #e8344e; outline-offset: 3px; }

.journey { display: grid; }
.stage, .chapters { grid-area: 1 / 1; min-width: 0; }
.stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden; background: var(--sky); }
canvas { display: block; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 500ms ease; }
canvas.ready { opacity: 1; }

.people { position: absolute; inset: 0; pointer-events: none; }
.people button {
    --r: 0px;
    position: absolute;
    top: 0;
    left: 0;
    width: calc(var(--r) * 2);
    height: calc(var(--r) * 2);
    margin: calc(var(--r) * -1) 0 0 calc(var(--r) * -1);
    border-radius: 50%;
    pointer-events: auto;
    cursor: pointer;
    visibility: hidden;
}
.people span {
    position: absolute;
    top: calc(100% - 0.35rem);
    left: 50%;
    translate: -50% 0;
    padding: 0.02rem 0.5rem 0.1rem;
    border-radius: 0.3rem;
    background: var(--tag);
    color: #2f1d33;
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.25;
    box-shadow: 0 1px 2px rgb(47 29 51 / 0.3);
    transition: background-color 200ms ease, color 200ms ease;
}
.people [aria-pressed="true"] span { background: #c81f3b; color: #fff; }
.people [aria-pressed="true"], .people .path { z-index: 1; }
.people.quiet button { cursor: default; }
.people.quiet span { background: var(--tag); color: #2f1d33; }
@media (hover: hover) { .people button:enabled:hover span { background: #2f1d33; color: #fff; } }

.chapters { position: relative; pointer-events: none; }
.chapter {
    display: grid;
    grid-template-columns: minmax(15rem, 0.8fr) 2fr;
    gap: 5vw;
    align-content: end;
    align-items: end;
    height: 100vh;
    height: 100dvh;
    padding: 0 4vw 2.2rem;
    color: var(--on-hill);
}
.chapter > * { pointer-events: auto; }
.first { margin-bottom: 25vh; }
header p { margin-top: 0.7rem; max-width: 25rem; font-size: 1.1rem; line-height: 1.35; }

.sentence { font-size: clamp(2rem, 4.1vw, 4.2rem); line-height: 1.12; letter-spacing: -0.02em; text-wrap: balance; }
.whose { white-space: nowrap; }
.sentence strong { font-weight: 600; }
.sentence select {
    field-sizing: content;
    max-width: 100%;
    padding: 0 0.05em;
    border: 0;
    border-bottom: 3px solid #ffb3bd;
    border-radius: 0;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    line-height: 1.1;
    appearance: none;
    cursor: pointer;
}
.sentence option { font-size: 1rem; color: #2f1d33; background: #fff; }
.between { margin-top: 0.8rem; min-height: 1.5em; }
.between button { min-height: 2rem; margin-left: 0.35rem; font-weight: 500; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

.second { grid-template-columns: 1fr 1.3fr; }
.second h2 + p { margin-top: 0.8rem; max-width: 32rem; }
.time label { display: block; font-size: clamp(1.4rem, 2.2vw, 2.1rem); font-weight: 500; line-height: 1.15; }
.time input { display: block; width: 100%; height: 2.75rem; margin: 0.6rem 0; accent-color: #ff6f83; cursor: pointer; }

.app { position: relative; padding: clamp(4rem, 12vh, 8rem) 4vw; }
figure { max-width: 76rem; margin-inline: auto; }
img { display: block; width: 100%; height: auto; border-radius: 0.6rem; box-shadow: 0 1.5rem 3rem -1rem rgb(47 29 51 / 0.45); }
figcaption { margin-top: 0.9rem; font-size: 1.05rem; }
.text { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem 6vw; max-width: 76rem; margin: clamp(3.5rem, 9vh, 6rem) auto 0; }
.text p { margin-top: 1rem; }

@media (max-aspect-ratio: 95/100) {
    .rootline { font-size: 1.12rem; }
    .chapter { grid-template-columns: 1fr; gap: 1rem; padding: 0 1.25rem 1.5rem; }
    .first { grid-template-rows: 1fr auto; align-content: stretch; }
    header { align-self: start; padding-top: 4.1rem; color: var(--ink); pointer-events: none; }
    header p { display: none; }
    h1 { font-size: 3.1rem; }
    .sentence { font-size: 2.35rem; }
    .people span { padding: 0 0.3rem; font-size: 0.72rem; top: calc(100% - 0.2rem); }
    .people button::before { content: ""; position: absolute; inset: -0.35rem; border-radius: 50%; }
    .people.quiet span, .people button:not(.path) span { display: none; }
    .second { gap: 0.6rem; }
    h2 { font-size: 1.8rem; }
    .text { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) { canvas, .people span { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    .answer { animation: clear-stage linear both; animation-timeline: view(block 62% 0px); animation-range: exit 0% exit 80%; }
    @media (min-aspect-ratio: 95/100) { header { animation: clear-stage linear both; animation-timeline: view(block 62% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
