<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { clean, layout, limit, run, samples, type Zone } from './lessons';

const text = ref('Sam');
const guard = ref(false);
const result = ref<ReturnType<typeof run> | null>(null);
const cells = computed(() => layout(text.value, guard.value));
const spilled = computed(() => text.value.length + 1 - 8);

const labels: Record<Zone, string> = { name: 'name, 8 bytes', guard: 'stack guard', frame: 'saved frame', return: 'return address' };
const groups = computed(() => (['name', 'guard', 'frame', 'return'] as Zone[])
    .map((zone) => ({ zone, cells: cells.value.filter((c) => c.zone === zone) }))
    .filter((g) => g.cells.length));

const live = computed(() => {
    if (!text.value) return 'Type something and watch it land in memory.';
    if (spilled.value <= 0) return 'Still inside the 8 bytes. Keep typing.';
    return `${spilled.value} byte${spilled.value === 1 ? '' : 's'} past the end now. Run it.`;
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
</script>

<template>
    <section class="lesson" aria-labelledby="overflow">
        <div class="why chalk">
            <h2 id="overflow">Lesson 1. Overflow this buffer</h2>
            <p>This function saves 8 bytes for a name and never checks how long the name is. Right after it sits the return address, which tells the program where to go next. Write over that, and you choose where it goes.</p>
            <pre tabindex="0" aria-label="C code"><code>void greet(char *input) {
  char name[8];
  strcpy(name, input);
}</code></pre>
        </div>

        <div class="work">
            <div class="memory chalk" aria-hidden="true">
                <div v-for="g in groups" :key="g.zone" :class="['zone', g.zone]">
                    <div class="cells"><span v-for="c in g.cells" :key="c.at" :class="{ written: c.written }"><i :key="shown(c)">{{ shown(c) }}</i></span></div>
                    <p>{{ labels[g.zone] }}</p>
                </div>
            </div>

            <form @submit.prevent="go">
                <label for="cnt-name">Your name goes here</label>
                <input id="cnt-name" :value="text" type="text" :maxlength="limit(guard)" autocomplete="off" autocapitalize="off" spellcheck="false" @input="type" />
                <div class="row" role="group" aria-label="Try an example">
                    <button v-for="s in samples(guard)" :key="s.label" type="button" :aria-pressed="text === s.text" @click="text = s.text">{{ s.label }}</button>
                    <label class="guard"><input v-model="guard" type="checkbox" /><span class="box" aria-hidden="true" />Add a stack guard</label>
                </div>
                <button type="submit" class="run">Run the function</button>
            </form>

            <div class="result chalk" :class="result?.outcome" aria-live="polite">
                <template v-if="result"><h3>{{ result.title }}</h3><p>{{ result.detail }}</p></template>
                <p v-else>{{ live }}</p>
            </div>
        </div>
        <p class="fine">This is a simplified 32-bit stack with made-up addresses. The 0 after your name is the zero byte that ends every string in C.</p>
    </section>
</template>

<style scoped>
.lesson { display: grid; grid-template-columns: minmax(17rem, 0.75fr) 1.6fr; gap: 1rem clamp(2rem, 5vw, 5rem); margin-top: clamp(2rem, 5vh, 4rem); }
h2 { font-size: clamp(2.3rem, 3.3vw, 3.2rem); font-weight: 600; line-height: 1; color: var(--yellow); }
.why p { margin-top: 0.9rem; }
pre { margin: 1.2rem 0 0; font: inherit; line-height: 1.3; overflow-x: auto; }
pre code { font: inherit; }

.memory { display: flex; gap: 0.5rem; }
.zone { --c: var(--chalk); flex: 4; min-width: 0; text-align: center; color: var(--c); }
.zone.name { flex: 8; }
.zone.guard { --c: var(--blue); }
.zone.return { --c: var(--pink); }
.cells { display: flex; }
.cells span { flex: 1; display: grid; place-items: center; min-width: 0; height: clamp(3.2rem, 5vw, 4.6rem); margin-left: -2px; border: 3px solid var(--c); border-radius: 14px 5px 12px 4px / 5px 13px 4px 12px; font-size: clamp(1.3rem, 2vw, 1.8rem); opacity: 0.85; }
.cells span:nth-child(even) { border-radius: 4px 12px 5px 14px / 12px 4px 13px 5px; }
.cells .written { opacity: 1; font-size: clamp(1.9rem, 3vw, 2.8rem); font-weight: 700; color: var(--yellow); background: rgb(255 226 138 / 0.12); }
.cells i { font-style: normal; line-height: 1; animation: write 260ms ease-out; }
@keyframes write { from { opacity: 0; transform: translateY(-0.2em) rotate(-8deg); } }
.zone p { margin-top: 0.4rem; padding-top: 0.2rem; border-top: 3px solid; border-radius: 50% 50% 0 0 / 8px; font-size: 1.4rem; line-height: 1; }

form { margin-top: 1.4rem; display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1.5rem; align-items: end; }
form > label, .row { grid-column: 1 / -1; }
input[type="text"] { width: 100%; min-height: 3.6rem; border: 0; border-bottom: 3px solid var(--chalk); background: none; color: var(--yellow); font: 600 2.6rem/1 var(--hand); letter-spacing: 0.06em; }
.row { grid-row: 4; display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.8rem; }
button { cursor: pointer; }
.row button { min-height: 2.9rem; padding: 0 1rem; border: 2px solid rgb(241 244 236 / 0.7); border-radius: 18px 6px 16px 7px / 7px 16px 6px 18px; font-size: 1.45rem; transition: background-color 140ms ease-out; }
.row button[aria-pressed="true"] { background: var(--chalk); color: #20392f; }
.guard { display: flex; align-items: center; gap: 0.6rem; min-height: 2.9rem; margin-left: 0.6rem; cursor: pointer; }
.guard input { position: absolute; opacity: 0; }
.box { display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border: 3px solid var(--blue); border-radius: 6px 3px 7px 4px; line-height: 1; }
.guard input:checked + .box::after { content: "✕"; color: var(--blue); font: 700 1.4rem/1 var(--hand); }
.guard input:focus-visible + .box { outline: 3px solid var(--yellow); outline-offset: 3px; }
.run { min-height: 3.6rem; padding: 0 1.6rem; border-radius: 22px 8px 20px 9px / 9px 20px 8px 22px; background: var(--yellow); color: #20392f; font-size: 1.75rem; font-weight: 600; transition: transform 120ms ease-out; }
.run:active { transform: scale(0.98); }

.result { min-height: 7.6rem; margin-top: 1.2rem; }
.result h3 { font-size: 2.2rem; font-weight: 700; line-height: 1.05; overflow-wrap: anywhere; }
.result h3 + p { margin-top: 0.3rem; max-width: 34em; }
.hijacked h3, .bent h3 { color: var(--pink); }
.caught h3, .result.fine h3 { color: var(--yellow); }
.fine:not(.result) { grid-column: 1 / -1; font-size: 1.35rem; opacity: 0.85; }

@media (max-width: 64rem) { .lesson { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 48rem) {
    .memory { flex-wrap: wrap; gap: 1rem 0; }
    .zone, .zone.name { flex: 0 0 50%; }
    .zone.name { flex-basis: 100%; }
    form { grid-template-columns: 1fr; }
    .row { grid-row: auto; }
    .guard { margin-left: 0; }
    .run { margin-top: 0.8rem; }
    .result { min-height: 12rem; }
}
@media (prefers-reduced-motion: reduce) { .cells i { animation: none; } button { transition: none !important; } }
</style>
