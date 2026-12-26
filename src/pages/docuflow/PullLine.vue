<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue';
import type { mount as Mount } from './run-mdx';

// Each block is typed on the left and shown on the right, in the same place.
const start = [
    { size: 'big', text: '# Docuflow' },
    { size: 'plain', text: 'Docuflow turns **Markdown** files into a website for your docs. The orange parts are _code_, and here the code runs.' },
    { size: 'plain', text: 'So this line knows that {Math.ceil((new Date(new Date().getFullYear() + 1, 0, 1) - new Date()) / 864e5)} days are left this year.' },
    { size: 'plain', text: '<Chart>\n  {[5, 8, 13, 21, 34, 55, 89].map(n => <Bar size={n} />)}\n</Chart>' },
    { size: 'plain', text: '<Counter start={2 + 3} />' },
];
const blocks = reactive(start.map((b) => ({ ...b, wrong: '' })));
const changed = computed(() => blocks.some((b, i) => b.text !== start[i].text));

const CODE = /(\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}|<\/?[A-Z][^>]*>|^#+(?= )|\*\*|(?<!\w)_|_(?!\w))/gm;
const parts = (text: string) => text.split(CODE).map((t, i) => ({ t, code: i % 2 === 1 }));

const pages = useTemplateRef<HTMLElement[]>('pages');
let drawn: ReturnType<typeof Mount>[] = [];
let gone = false;
const timers: number[] = [];
function edit(i: number) {
    window.clearTimeout(timers[i]);
    timers[i] = window.setTimeout(() => drawn[i]?.draw(blocks[i].text), 180);
}
function reset() {
    blocks.forEach((b, i) => { b.text = start[i].text; drawn[i]?.draw(b.text); });
}

// ---------- The line ----------
const stage = useTemplateRef<HTMLElement>('stage');
const at = ref(100); // percent of the width that shows what was typed
const gliding = ref(false);
let dragging = false;
let touched = false;
function put(x: number, glide = false) {
    gliding.value = glide;
    at.value = Math.max(0, Math.min(100, x));
}
function down(e: PointerEvent) {
    dragging = touched = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
    if (!dragging) return;
    const box = stage.value!.getBoundingClientRect();
    put(((e.clientX - box.left) / box.width) * 100);
}
function key(e: KeyboardEvent) {
    const to = { ArrowLeft: at.value - 5, ArrowRight: at.value + 5, Home: 0, End: 100 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    touched = true;
    put(to, true);
}
const small = () => (stage.value?.clientWidth ?? 1440) < 760;
function focus() {
    touched = true;
    put(small() ? 100 : Math.max(at.value, 66), true);
}

const ready = ref(false);
onMounted(async () => {
    const { mount } = await import('./run-mdx');
    if (gone) return;
    drawn = pages.value!.map((el, i) => mount(el, (message) => { blocks[i].wrong = message.replace(' with acorn', ''); }));
    await Promise.all(drawn.map((d, i) => d.draw(blocks[i].text)));
    ready.value = true;
    if (gone || touched) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return put(small() ? 50 : 33);
    // Pull the line once to show what it does.
    timers.push(window.setTimeout(() => { if (!touched) put(6, true); }, 900));
    timers.push(window.setTimeout(() => { if (!touched) put(small() ? 50 : 33, true); }, 4200));
});
onBeforeUnmount(() => { gone = true; timers.forEach((t) => window.clearTimeout(t)); drawn.forEach((d) => d.stop()); });
</script>

<template>
    <div ref="stage" class="stage" :class="{ gliding }" :style="{ '--pull': `${at}%` }">
        <div class="dark" aria-hidden="true" />
        <div v-for="(b, i) in blocks" :key="i" class="row" :class="b.size">
            <div class="typed" :inert="at < 8">
                <div class="grow">
                    <pre aria-hidden="true"><template v-for="(p, k) in parts(b.text)" :key="k"><i v-if="p.code">{{ p.t }}</i><template v-else>{{ p.t }}</template></template>{{ '\n' }}</pre>
                    <textarea v-model="b.text" :aria-label="`Markdown for part ${i + 1}`" rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" @input="edit(i)" @focus="focus" />
                </div>
            </div>
            <div class="shown">
                <div ref="pages" class="outcome" />
                <p v-if="b.wrong" class="wrong">That code doesn’t run yet: {{ b.wrong }}</p>
            </div>
        </div>
        <div class="ends">
            <button type="button" class="left" @click="touched = true; put(100, true)">What I typed</button>
            <button v-if="changed" type="button" class="left" @click="reset">Put it back</button>
            <button type="button" class="right" @click="touched = true; put(0, true)">What you read</button>
        </div>
        <div class="line" role="slider" tabindex="0" aria-label="How much of the typed text to show" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(at)" @pointerdown="down" @pointermove="move" @pointerup="dragging = false" @pointercancel="dragging = false" @keydown="key">
            <span><svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 8 3 16l8 8M21 8l8 8-8 8" /></svg></span>
        </div>
    </div>
</template>

<style scoped>
@property --pull { syntax: "<percentage>"; inherits: true; initial-value: 100%; }
.stage {
    --side: clamp(1.4rem, 10vw, 10rem);

    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: clamp(1rem, 2.6vh, 1.8rem);
    min-height: 100vh;
    min-height: 100dvh;
    padding: 5rem 0 4.5rem;
    overflow: clip;
    background: var(--paper);
    color: var(--ink);
}
.gliding { transition: --pull 1.15s cubic-bezier(0.65, 0, 0.2, 1); }
.dark { position: absolute; inset: 0; background: var(--night); clip-path: inset(0 calc(100% - var(--pull)) 0 0); }

.row { position: relative; display: grid; }
.typed, .shown { grid-area: 1 / 1; align-self: center; min-width: 0; padding: 0.3rem var(--side); }
.typed { z-index: 1; clip-path: inset(0 calc(100% - var(--pull)) 0 0); color: #d9dbe6; font: 400 clamp(0.95rem, 1.45vw, 1.35rem) / 1.65 "Martian Mono Variable", monospace; letter-spacing: -0.05em; }
.big .typed { font-size: clamp(2.3rem, 8vw, 7.5rem); font-weight: 600; line-height: 1.15; }
.grow { display: grid; }
.grow > * { grid-area: 1 / 1; margin: 0; padding: 0; border: 0; font: inherit; letter-spacing: inherit; line-height: inherit; white-space: pre-wrap; overflow-wrap: break-word; }
pre { background: none; color: inherit; }
pre i { color: var(--orange); font-style: normal; }
textarea { width: 100%; overflow: hidden; background: transparent; color: transparent; caret-color: #fff; outline: 0; resize: none; }
textarea::selection { background: rgb(255 138 92 / 0.35); }
.typed:focus-within .grow { box-shadow: -1.1rem 0 0 -0.95rem var(--orange); }

.shown { clip-path: inset(-2rem 0 -4rem var(--pull)); font: 400 clamp(1.3rem, 2.35vw, 2.2rem) / 1.35 "Newsreader Variable", serif; }
.outcome :deep(> *) { max-width: 100%; margin: 0; }
.outcome :deep(p) { max-width: 33em; }
.outcome :deep(h1) { font: 600 clamp(4rem, 12vw, 11rem) / 0.9 "Newsreader Variable", serif; letter-spacing: -0.045em; }
.outcome :deep(h2) { font-size: 1.7em; font-weight: 600; letter-spacing: -0.02em; }
.outcome :deep(strong) { font-weight: 700; }
.outcome :deep(a) { color: inherit; text-decoration: underline; }
.outcome :deep(.mdx-chart) { display: flex; align-items: flex-end; gap: clamp(0.4rem, 1.4vw, 1.4rem); height: clamp(9rem, 25vh, 15rem); padding-top: 1.6rem; }
.outcome :deep(.mdx-bar) { position: relative; flex: 1; min-width: 0; border-radius: 0.2rem 0.2rem 0 0; background: var(--orange); transition: height 300ms; }
.outcome :deep(.mdx-bar b) { position: absolute; inset: auto 0 100%; padding-bottom: 0.15em; font-size: 0.72em; font-weight: 600; line-height: 1; text-align: center; }
.outcome :deep(.mdx-counter) { display: block; min-height: 3.2rem; margin-left: auto; padding: 0 1.4em; border: 0; border-radius: 0.4rem; background: var(--ink); color: var(--paper); font: 500 1.25rem "Instrument Sans Variable", sans-serif; font-variant-numeric: tabular-nums; cursor: pointer; }
.outcome :deep(.mdx-counter:active) { transform: translateY(2px); }
.wrong { position: absolute; inset: 100% var(--side) auto auto; margin: 0; z-index: 1; background: var(--paper); max-width: 20rem; color: #b3340a; font: 500 1rem/1.4 "Instrument Sans Variable", sans-serif; text-align: right; overflow-wrap: anywhere; }
:global(.dark .docuflow .wrong) { color: #ff9b78; }

.ends { position: absolute; inset: auto 0 0; z-index: 2; display: flex; gap: 1.8rem; padding: 0 var(--side) 1rem; pointer-events: none; }
.ends button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: #fff; font: 500 1.05rem "Instrument Sans Variable", sans-serif; cursor: pointer; pointer-events: auto; mix-blend-mode: difference; }
.ends { mix-blend-mode: difference; }
.right { margin-left: auto; }

.line { position: absolute; inset: 0 auto 0 var(--pull); z-index: 3; width: 3rem; margin-left: -1.5rem; cursor: ew-resize; touch-action: none; outline: 0; }
.line::before { content: ""; position: absolute; inset: 0 calc(50% - 2px); background: var(--handle); }
.line span { position: absolute; top: 57%; left: 50%; display: grid; place-items: center; width: 3.8rem; height: 3.8rem; border-radius: 50%; background: var(--handle); color: #fff; box-shadow: 0 0.4rem 1.2rem rgb(0 0 0 / 0.3); transform: translate(clamp(-100% + 0.4rem, -50%, 0%), -50%); }
.line:focus-visible span { outline: 3px solid var(--handle); outline-offset: 4px; }
button:focus-visible { outline: 3px solid var(--handle); outline-offset: 3px; }

@media (max-width: 760px) {
    .line { width: 2.2rem; margin-left: -1.1rem; pointer-events: none; }
    .line span { top: min(52%, 52vh); pointer-events: auto; }
   }
@media (prefers-reduced-motion: reduce) { .gliding { transition: none; } }
</style>
