<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import PieceView from './PieceView.vue';
import { readLine } from './read-line';

const examples = [
    { label: 'Bold and italic', line: 'I made it **myself**, _for fun_' },
    { label: 'A heading', line: '## Hello **there**' },
    { label: 'One inside the other', line: '_slanted **and bold**_' },
    { label: 'Never closed', line: 'Two stars ** and no end' },
];
const line = ref(examples[0].line);
const steps = computed(() => readLine(line.value));
const now = ref(0);
const step = computed(() => steps.value[Math.min(now.value, steps.value.length - 1)]);
const chars = computed(() => [...line.value]);

const playing = ref(false);
const tape = useTemplateRef<HTMLElement>('tape');
let timer = 0;
let watcher: IntersectionObserver | undefined;

function tick() {
    window.clearTimeout(timer);
    if (!playing.value) return;
    if (now.value >= steps.value.length - 1) { playing.value = false; return; }
    // Linger where it has to decide something, and skim over plain text.
    const plain = /^(Plain|A space)/.test(step.value.say);
    timer = window.setTimeout(() => { now.value += 1; tick(); }, plain ? 170 : 1900);
}
function play() {
    if (now.value >= steps.value.length - 1) now.value = 0;
    playing.value = !playing.value;
    tick();
}
function use(text: string) {
    line.value = text;
    now.value = 0;
    playing.value = true;
    tick();
}
watch(line, () => { now.value = Math.min(now.value, Math.max(0, steps.value.length - 1)); });

// Drag the tape to read at your own speed.
let drag: { x: number; now: number; width: number } | null = null;
function down(e: PointerEvent) {
    playing.value = false;
    const width = tape.value!.querySelector('span')?.getBoundingClientRect().width ?? 100;
    drag = { x: e.clientX, now: now.value, width };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
    if (!drag) return;
    const to = Math.round(drag.now + (drag.x - e.clientX) / drag.width);
    now.value = Math.max(0, Math.min(steps.value.length - 1, to));
}

onMounted(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        now.value = 11;
        return;
    }
    now.value = 6;
    // Start reading once somebody is there to watch.
    watcher = new IntersectionObserver(([seen]) => {
        if (!seen.isIntersecting) return;
        watcher!.disconnect();
        playing.value = true;
        timer = window.setTimeout(tick, 900);
    }, { threshold: 0.6 });
    watcher.observe(tape.value!.parentElement!);
});
onBeforeUnmount(() => { window.clearTimeout(timer); watcher?.disconnect(); });
</script>

<template>
    <div class="reader">
        <div class="tape" @pointerdown="down" @pointermove="move" @pointerup="drag = null" @pointercancel="drag = null">
            <div ref="tape" class="line" :style="{ '--at': step?.at ?? 0 }" aria-hidden="true">
                <span v-for="(c, i) in chars" :key="i" :class="{ done: i < (step?.at ?? 0), now: i === step?.at, peek: i === step?.peek }">{{ c }}</span>
                <span class="end" :class="{ now: step?.at === chars.length }"> </span>
            </div>
        </div>

        <p class="say" aria-live="off">{{ step?.say ?? 'Give me something to read.' }}</p>

        <div class="bench">
            <section>
                <h3>What it knows so far</h3>
                <div class="boxes"><PieceView :pieces="step?.tree ?? []" mode="boxes" /></div>
            </section>
            <section>
                <h3>What you’d see</h3>
                <div class="result"><PieceView :pieces="step?.tree ?? []" mode="page" /></div>
            </section>
        </div>

        <div class="controls">
            <button type="button" class="play" @click="play">{{ playing ? 'Pause' : now >= steps.length - 1 ? 'Read it again' : 'Play' }}</button>
            <input v-model.number="now" class="scrub" type="range" min="0" :max="Math.max(1, steps.length - 1)" aria-label="Where it is in the line" @input="playing = false" />
            <label class="own">
                <span>Type your own line</span>
                <input v-model="line" type="text" maxlength="60" spellcheck="false" autocomplete="off" @focus="playing = false" @keydown.enter="use(line)" />
            </label>
            <div class="examples">
                <button v-for="e in examples" :key="e.label" type="button" @click="use(e.line)">{{ e.label }}</button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.reader { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.tape { --w: clamp(4.2rem, 9vw, 8.6rem); overflow: clip; margin: 0 calc(-1 * var(--side)); padding: 1rem 0; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.tape:active { cursor: grabbing; }
.line {
    display: flex;
    width: max-content;
    transform: translateX(calc(50vw - var(--w) * (var(--at) + 0.5)));
    font: 500 calc(var(--w) * 1.36) / 1.35 "Martian Mono Variable", monospace;
    transition: transform 160ms ease-out;
}
.line span { flex: none; width: var(--w); border-radius: 0.09em; color: rgb(255 255 255 / 0.62); text-align: center; white-space: pre; }
.line .done { color: rgb(255 255 255 / 0.3); }
.line .now { background: var(--sun); color: var(--night); }
.line .peek { box-shadow: inset 0 0 0 0.03em var(--sun); color: var(--sun); }

.say { width: min(26rem, 100%); min-height: 5.6rem; margin: 0.9rem auto 0; color: var(--sun); font-size: clamp(1.3rem, 1.9vw, 1.75rem); font-weight: 500; line-height: 1.3; text-align: center; text-wrap: balance; }

.bench { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem 4rem; margin-top: auto; }
h3 { margin: 0 0 0.7rem; font-size: 1.05rem; font-weight: 500; }
.boxes { display: flex; align-items: flex-start; min-height: 7.6rem; overflow-x: auto; scrollbar-width: none; }
.result { min-height: 7.6rem; font-size: clamp(1.5rem, 2.3vw, 2.1rem); line-height: 1.25; overflow-wrap: anywhere; }
.boxes :deep(.box) { flex: none; }

.controls { display: grid; grid-template-columns: auto minmax(8rem, 1fr) minmax(0, 1.4fr) auto; align-items: end; gap: 0.9rem 1.8rem; padding-top: 1.4rem; }
button { min-height: 2.75rem; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.play { min-width: 8.6rem; padding: 0 1.3rem; border-radius: 0.7rem; background: var(--sun); color: var(--night); font-weight: 600; }
.scrub { width: 100%; height: 2.75rem; accent-color: var(--sun); cursor: pointer; }
.own span { display: block; margin-bottom: 0.3rem; font-size: 1rem; }
.own input { width: 100%; min-height: 2.75rem; padding: 0 0.8rem; border: 2px solid rgb(255 255 255 / 0.75); border-radius: 0.7rem; background: transparent; color: #fff; font: 500 1rem "Martian Mono Variable", monospace; letter-spacing: -0.04em; }
.examples { display: flex; flex-wrap: wrap; gap: 0 1.2rem; max-width: 21rem; }
.examples button { padding: 0; font-size: 1rem; text-decoration: underline; text-underline-offset: 0.25em; }
button:focus-visible, input:focus-visible { outline: 3px solid var(--sun); outline-offset: 3px; }

@media (max-width: 1000px) { .controls { grid-template-columns: auto 1fr; } .own, .examples { grid-column: 1 / -1; max-width: none; } }
@media (max-width: 700px) {
    .bench { grid-template-columns: 1fr; gap: 1rem; }
    .boxes { min-height: 6.6rem; }
    .result { min-height: 5rem; }
    .examples button { min-height: 2.6rem; }
}
@media (prefers-reduced-motion: reduce) { .line { transition: none; } }
</style>
