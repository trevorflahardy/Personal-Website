<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import { clean, layout, limit, run, samples, type Outcome } from './lessons';

const { isDark } = useTheme();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createMemoryScene } = await import('./memory-scene');
    return createMemoryScene(el, { reducedMotion });
});

const text = ref('Sam');
const guard = ref(false);
const result = ref<ReturnType<typeof run> | null>(null);
const cells = computed(() => layout(text.value, guard.value));
const spilled = computed(() => text.value.length + 1 - 8);

const live = computed(() => {
    if (!text.value) return 'Type something and watch it land in memory.';
    if (spilled.value <= 0) return 'Still inside the 8 bytes set aside for it. Keep typing.';
    return `${spilled.value} byte${spilled.value === 1 ? ' has' : 's have'} gone past the end. Run it and see.`;
});

const type = (e: Event) => {
    const el = e.target as HTMLInputElement;
    text.value = clean(el.value, guard.value);
    el.value = text.value;
};
const go = () => { result.value = run(text.value, guard.value); };
const shown = (c: (typeof cells.value)[number]) => (c.byte === null ? '' : !c.written ? c.byte.toString(16).padStart(2, '0') : c.byte ? String.fromCharCode(c.byte) : '0');

watch([text, guard], () => {
    text.value = clean(text.value, guard.value);
    result.value = null;
});
watch([scene, cells], () => scene.value?.setMemory(cells.value, guard.value));
watch([scene, result], () => scene.value?.setResult((result.value?.outcome ?? null) as Outcome | null));
watch([scene, isDark], () => scene.value?.setNight(isDark.value));
</script>

<template>
    <section class="lesson" aria-labelledby="overflow">
        <header>
            <h1>Study Hub</h1>
            <p>I turned my notes for Secure Coding, a class at the University of South Florida, into a site you can read, question and quiz yourself with. Here are two lessons to try by hand.</p>
        </header>

        <div class="memory">
            <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
            <div v-if="failed" class="flat" aria-hidden="true">
                <span v-for="(c, i) in cells" :key="i" :class="[c.zone, { written: c.written }]">{{ shown(c) }}</span>
            </div>
        </div>

        <div class="controls">
            <div class="why">
                <h2 id="overflow">Overflow this buffer</h2>
                <p>This function has 8 bytes for a name and never checks how long the name is. The green trays are its memory.</p>
                <pre tabindex="0" aria-label="C code"><code>void greet(char *input) {
  char name[8];
  strcpy(name, input);
}</code></pre>
            </div>

            <form @submit.prevent="go">
                <label for="cnt-name">Your input</label>
                <input id="cnt-name" :value="text" type="text" :maxlength="limit(guard)" autocomplete="off" autocapitalize="off" spellcheck="false" @input="type" />
                <div class="row" role="group" aria-label="Try an example">
                    <button v-for="s in samples(guard)" :key="s.label" type="button" :aria-pressed="text === s.text" @click="text = s.text">{{ s.label }}</button>
                </div>
                <label class="guard"><input v-model="guard" type="checkbox" /><span class="switch" aria-hidden="true" />Add a stack guard</label>
                <button type="submit" class="run">Run the function</button>
            </form>

            <div class="result" :class="result?.outcome" aria-live="polite">
                <template v-if="result">
                    <h3>{{ result.title }}</h3>
                    <p>{{ result.detail }}</p>
                </template>
                <p v-else class="live">{{ live }}</p>
            </div>
        </div>
        <p class="fine">This is a simplified 32-bit stack with example addresses. The key marked 0 is the zero byte that ends every C string.</p>
    </section>
</template>

<style scoped>
.lesson { display: grid; grid-template-rows: auto minmax(15rem, 1fr) auto auto; min-height: 100vh; min-height: 100dvh; padding-bottom: 1.5rem; }

header, .controls { position: relative; z-index: 1; }
header { display: flex; align-items: end; gap: clamp(1.5rem, 5vw, 5rem); padding: 5rem var(--side) 0; }
h1 { flex: none; font-size: clamp(3.75rem, 8.4vw, 8.5rem); letter-spacing: -0.045em; line-height: 0.85; }
header p { max-width: 34rem; padding-right: 7rem; }

.memory { position: relative; min-height: 0; }
canvas { position: absolute; inset: -9rem 0 0; width: 100%; height: calc(100% + 9rem); touch-action: pan-y; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }
.flat { position: absolute; inset: 0; margin: auto; height: fit-content; width: min(100% - 2 * var(--side), 76rem); display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; }
.flat span { display: grid; place-items: center; width: 3.2rem; height: 3.2rem; border-radius: 0.5rem; font: 500 1.3rem var(--mono); color: #fff; }
.flat .name { --zone: #15533f; }
.flat .guard { --zone: #1f7a59; }
.flat .frame { --zone: #4b6875; }
.flat .return { --zone: #b83a35; }
.flat span { background: var(--zone); }
.flat .written { background: #fff; color: #123d2f; box-shadow: inset 0 0 0 4px var(--zone); }

.controls { display: grid; grid-template-columns: 1fr minmax(20rem, 1.1fr) 1fr; gap: clamp(1.5rem, 4vw, 4rem); padding: 0 var(--side); }
h2 { font-size: clamp(1.75rem, 2.4vw, 2.4rem); }
.why p { margin-top: 0.6rem; }
pre { margin: 0.9rem 0 0; padding: 0.8rem 1rem; border-radius: 0.6rem; background: var(--code); font: 500 0.95rem/1.5 var(--mono); overflow-x: auto; }
pre code { font: inherit; }

form { display: grid; gap: 0.75rem; align-content: start; }
form > label:first-child { font-weight: 500; margin-bottom: -0.4rem; }
input[type="text"] { width: 100%; min-height: 3.5rem; padding: 0 1rem; border: 3px solid var(--green); border-radius: 0.6rem; background: var(--field); color: inherit; font: 500 1.5rem var(--mono); letter-spacing: 0.08em; }
.row { display: flex; flex-wrap: wrap; gap: 0.4rem; }
button { cursor: pointer; }
.row button { flex: 1 1 auto; min-height: 2.75rem; padding: 0 0.6rem; border-radius: 0.6rem; background: var(--code); font-size: 1rem; font-weight: 500; transition: background-color 140ms ease-out, transform 120ms ease-out; }
.row button[aria-pressed="true"] { background: var(--green); color: var(--on-green); }
.guard { display: flex; align-items: center; gap: 0.7rem; min-height: 2.75rem; font-weight: 500; cursor: pointer; width: fit-content; }
.guard input { position: absolute; opacity: 0; }
.switch { width: 3.1rem; height: 1.75rem; border-radius: 1rem; background: var(--off); transition: background-color 160ms ease-out; }
.switch::after { content: ""; display: block; width: 1.35rem; height: 1.35rem; margin: 0.2rem; border-radius: 50%; background: #fff; transition: transform 180ms cubic-bezier(0.23, 1, 0.32, 1); }
.guard input:checked + .switch { background: var(--green); }
.guard input:checked + .switch::after { transform: translateX(1.35rem); }
.guard input:focus-visible + .switch { outline: 3px solid var(--ink); outline-offset: 3px; }
.run { min-height: 3.25rem; border-radius: 0.6rem; background: var(--red); color: #fff; font-size: 1.15rem; font-weight: 500; transition: transform 120ms ease-out; }
.run:active, .row button:active { transform: scale(0.97); }

.result { min-height: 11rem; }
.result h3 { font-size: 1.6rem; line-height: 1.15; overflow-wrap: anywhere; }
.result p { margin-top: 0.6rem; }
.result .live { margin: 0; font-size: 1.35rem; line-height: 1.35; }
.result.hijacked h3, .result.bent h3 { color: var(--red-text); }
.result.caught h3, .result.fine h3 { color: var(--green-text); }
.fine { padding: 1rem var(--side) 0; font-size: 1rem; opacity: 0.8; }
.result.fine { padding: 0; opacity: 1; font-size: inherit; }

@media (min-width: 64.01rem) and (max-height: 48rem) {
    .lesson { grid-template-rows: auto minmax(12.5rem, 1fr) auto auto; padding-bottom: 1rem; }
    header { padding-top: 4rem; }
    h1 { font-size: clamp(3.75rem, 6.5vw, 6.5rem); }
    .controls { font-size: 1.05rem; }
    form { gap: 0.55rem; }
    .fine:not(.result) { padding-top: 0.6rem; }
}
@media (max-width: 64rem) {
    .controls { grid-template-columns: 1fr 1fr; }
    .why { grid-column: 1 / -1; }
}
@media (max-width: 44rem) {
    .lesson { grid-template-rows: auto auto auto auto; }
    header { display: block; padding-top: 4.75rem; }
    header p { margin-top: 1rem; padding: 0; }
    .memory { height: 62vh; height: 62svh; order: 1; }
    canvas { inset: 0; height: 100%; }
    .controls { display: contents; }
    .why { padding: 2rem var(--side) 0; }
    form { order: 2; padding: 0 var(--side); }
    .result { order: 3; padding: 1.25rem var(--side) 0 !important; min-height: 12rem; }
    .fine:not(.result) { order: 4; }
    .flat { width: 14rem; }
}
@media (prefers-reduced-motion: reduce) { canvas, button, .switch, .switch::after { transition: none !important; } }
</style>
