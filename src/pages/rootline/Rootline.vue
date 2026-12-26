<script setup lang="ts">
import '@fontsource-variable/brygada-1918';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import FlatTree from './FlatTree.vue';
import { byId, history, invites, mayaKnows, people } from './family';
import { findPath, relationship } from './relationship';

useLenis();
const { isDark } = useTheme();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const journey = useTemplateRef<HTMLElement>('journey');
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

// ── The story, one chapter at a time ────────────────────────────────────────
type Chapter = 'what' | 'alone' | 'invite' | 'related' | 'past';
const order: Chapter[] = ['what', 'alone', 'invite', 'related', 'past'];
const chapter = ref<Chapter>('what');
const everyone = new Set(people.map((p) => p.id));

const joined = ref<string[]>([]);
const invite = (id: string) => { if (!joined.value.includes(id)) joined.value.push(id); };
const latest = computed(() => invites.find((i) => i.id === joined.value[joined.value.length - 1]));

const step = ref(history.length);
const members = computed(() => {
    if (chapter.value === 'alone') return new Set(mayaKnows);
    if (chapter.value === 'invite') return new Set([...mayaKnows, ...invites.filter((i) => joined.value.includes(i.id)).flatMap((i) => i.adds)]);
    if (chapter.value === 'past') return new Set(history.slice(0, step.value).flatMap((h) => h.adds));
    return everyone;
});
const asking = computed(() => chapter.value === 'related');

watch([from, to, scene], () => scene.value?.setPath(from.value, link.value ? to.value : null));
watch([members, scene], () => scene.value?.setMembers(members.value));
watch([asking, scene], () => scene.value?.showThread(asking.value));
watch([isDark, scene], () => scene.value?.setNight(isDark.value));

let scroller: HTMLElement | null = null;
const onScroll = () => {
    if (!journey.value || !scroller) return;
    const line = scroller.clientHeight * 0.5;
    const tops = [...journey.value.querySelectorAll('.chapter')].map((c) => c.getBoundingClientRect().top);
    chapter.value = order[Math.max(0, tops.filter((t) => t < line).length - 1)];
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
        <div ref="journey" class="journey">
            <div class="stage">
                <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
                <FlatTree v-if="failed" :from="from" :to="link ? to : null" :members="members" :thread="asking" @place="place" />
                <div class="people" role="group" aria-label="People in the tree" :class="{ quiet: !asking }">
                    <button
                        v-for="p in people" :key="p.id" :ref="(el) => { if (el) tags.set(p.id, el as HTMLElement); }"
                        type="button" :aria-label="p.name" :aria-pressed="asking && (from === p.id || to === p.id)" :class="{ path: asking && onPath.has(p.id), fresh: chapter === 'invite' && latest?.adds.includes(p.id), partner: p.partnerOf, partnered: people.some((q) => q.partnerOf === p.id) }" :disabled="!asking" @click="pick(p.id)"
                    ><span>{{ p.name }}</span></button>
                </div>
            </div>

            <div class="chapters">
                <section class="chapter what">
                    <h1>Rootline</h1>
                    <p class="big">A website where a whole family builds its family tree together, each person adding the part they know.</p>
                    <p class="why">I built it because there are too many of us. My family is so big that I kept losing track of who was who, so I wanted something I could send to relatives and then actually see how everyone fits.</p>
                </section>

                <section class="chapter">
                    <h2>On your own, you run out of family fast</h2>
                    <p>This is Maya. She can name her own line, back to Ada and Walter. She knows there are cousins on the other side, but not who they are or how they fit. That part of the tree stays bare.</p>
                </section>

                <section class="chapter">
                    <h2>So Maya sends a link</h2>
                    <div>
                        <p>Whoever opens it joins the same tree and fills in their own side. They can’t change anyone else’s.</p>
                        <div class="invites">
                            <button v-for="i in invites" :key="i.id" type="button" :disabled="joined.includes(i.id)" @click="invite(i.id)">{{ joined.includes(i.id) ? `${name(i.id)} joined` : `Invite ${name(i.id)}` }}</button>
                        </div>
                        <p class="news" aria-live="polite">{{ latest?.text ?? 'Nobody has joined yet.' }}</p>
                    </div>
                </section>

                <section class="chapter related">
                    <div>
                        <h2>Now it can answer the question every reunion starts with</h2>
                        <p>How are we related? Pick any two people, here or in the tree.</p>
                    </div>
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

                <section class="chapter past">
                    <div>
                        <h2>And when someone gets it wrong, you go back</h2>
                        <p>You can still get your own side wrong. I would. Rootline logs every change, and the tree’s owner can restore an earlier version.</p>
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
            <h2>I made the paper tree for this page. Here’s the app itself.</h2>
            <figure>
                <img src="/rootline/tree-view.webp" width="1600" height="820" loading="lazy" alt="Rootline’s tree view in dark mode, with part of a demo family joined by lines">
                <figcaption>A corner of the app’s demo tree. Each card is a person. I made this family up, and Maya’s too. Mine wouldn’t fit.</figcaption>
            </figure>
            <div class="text">
                <div>
                    <h3>Working on it together</h3>
                    <p>When two people have the tree open, they see each other’s cursors, and new relatives appear as they’re added. Some people can be invited just to look.</p>
                </div>
                <div>
                    <h3>Bringing a tree you already have</h3>
                    <p>Rootline reads and writes GEDCOM, the format sites like Ancestry and MyHeritage use. You can also save the tree as an image or a PDF to print.</p>
                </div>
                <div>
                    <h3>How I built it</h3>
                    <p>I built it in one week in March 2026, with Next.js, React and Supabase. Pick two people in the app and it traces the path between them, the same way you did here. <a href="https://github.com/trevorflahardy/Rootline" target="_blank" rel="noopener">The code is on GitHub.</a></p>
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
/* Keeps the text off the roots and the paler hill. */
.stage::after { content: ""; position: absolute; inset: 62% 0 0; background: linear-gradient(transparent, var(--hill) 38%); pointer-events: none; }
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
    grid-template-columns: minmax(15rem, 1fr) 1.5fr;
    gap: 5vw;
    align-content: end;
    align-items: start;
    height: 100vh;
    height: 100dvh;
    margin-bottom: 45vh;
    padding: 0 4vw 2.6rem;
    color: var(--on-hill);
}
.chapter:last-child { margin-bottom: 0; }
.chapter > * { pointer-events: auto; }
.chapter > p, .chapter > div > p { max-width: 36rem; }
.chapter h2 + p { margin-top: 0.8rem; }
.what { grid-template-columns: auto 1fr; align-items: end; row-gap: 1.1rem; }
.big { font-size: clamp(1.5rem, 2.5vw, 2.4rem); line-height: 1.22; letter-spacing: -0.01em; text-wrap: balance; }
.chapter > .big { max-width: 31em; }
.what > .why { grid-column: 2; }

.invites { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 1.1rem 0 0.9rem; }
.invites button { min-height: 2.75rem; padding: 0 1.1rem 0.1rem; border-radius: 0.5rem; background: var(--tag); color: #2f1d33; font-weight: 500; cursor: pointer; transition: opacity 200ms ease; }
.invites button:disabled { opacity: 0.6; cursor: default; }
.news { min-height: 3em; }

.sentence { font-size: clamp(2rem, 3.6vw, 3.7rem); line-height: 1.12; letter-spacing: -0.02em; text-wrap: balance; }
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

.time label { display: block; font-size: clamp(1.4rem, 2.2vw, 2.1rem); font-weight: 500; line-height: 1.15; }
.time input { display: block; width: 100%; height: 2.75rem; margin: 0.6rem 0; accent-color: #ff6f83; cursor: pointer; }

.app > h2 { max-width: 76rem; margin: 0 auto 2.2rem; }
h3 { margin: 0; font-size: 1.45rem; font-weight: 500; line-height: 1.15; }
.text a { text-decoration: underline; text-underline-offset: 0.2em; }
.app { position: relative; padding: clamp(4rem, 12vh, 8rem) 4vw; }
figure { max-width: 76rem; margin-inline: auto; }
img { display: block; width: 100%; height: auto; border-radius: 0.6rem; box-shadow: 0 1.5rem 3rem -1rem rgb(47 29 51 / 0.45); }
figcaption { margin-top: 0.9rem; font-size: 1.05rem; }
.text { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3rem 4vw; max-width: 76rem; margin: clamp(3.5rem, 9vh, 6rem) auto 0; }
.text p { margin-top: 0.7rem; }

@media (max-aspect-ratio: 95/100) {
    .rootline { font-size: 1.12rem; }
    .chapter { grid-template-columns: 1fr; gap: 0.7rem; padding: 0 1.25rem 1.4rem; }
    h1 { font-size: 3.4rem; }
    .big { font-size: 1.45rem; }
    .what > .why { grid-column: 1; }
    .sentence { font-size: 2rem; }
    .related h2 { font-size: 1.5rem; }
    .invites { gap: 0.45rem; margin: 0.7rem 0 0.6rem; }
    .stage::after { inset: 56% 0 0; }
    .chapter > * { animation-timeline: view(block 52% 0px); }
    .people span { padding: 0 0.3rem; font-size: 0.72rem; top: calc(100% - 0.2rem); }
    .people .fresh.partner span { margin-left: 0.6rem; }
    .people .fresh.partnered span { margin-left: -0.6rem; }
    .people button::before { content: ""; position: absolute; inset: -0.35rem; border-radius: 50%; }
    .people.quiet button:not(.fresh) span, .people button:not(.path, .fresh) span { display: none; }
    h2 { font-size: 1.8rem; }
    .text { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) { canvas, .people span { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    .chapter > * { animation: clear-stage linear both; animation-timeline: view(block 62% 0px); animation-range: exit 0% exit 80%; }
    .what > * { animation-timeline: view(block 54% 0px); }
}
</style>
