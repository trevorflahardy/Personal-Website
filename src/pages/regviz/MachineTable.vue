<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import MachineFlat from './MachineFlat.vue';
import { compile, run, PatternError, type Machine, type StageId } from './regex-engine';
import { examples, stages } from './regviz-data';

const emit = defineEmits<{ machine: [machine: Machine] }>();
const { isDark } = useTheme();

const root = useTemplateRef<HTMLElement>('root');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const head = useTemplateRef<HTMLElement>('head');
const controls = useTemplateRef<HTMLElement>('controls');

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const [{ createTableScene }] = await Promise.all([import('./table-scene'), document.fonts.load('700 40px "Recursive Variable"')]);
    return createTableScene(el, {
        reducedMotion,
        onPhase: (k) => { at.value = k; },
        onEnd: () => { running.value = false; done.value = true; },
    });
});

// ---------- The pattern ----------
const FITS = { states: 36, edges: 72 };
const fits = (m: Machine) => m.states.length <= FITS.states && m.edges.length <= FITS.edges;

const pattern = ref(examples[0].pattern);
const text = ref(examples[0].text);
const wantedStage = ref<StageId>('min');
const built = shallowRef(compile(pattern.value));
const problem = ref<{ message: string; at: number } | null>(null);

const stage = computed<StageId>(() => (fits(built.value[wantedStage.value]) ? wantedStage.value : 'min'));
const machine = computed(() => built.value[stage.value]);

watch(pattern, (p) => {
    try {
        const next = compile(p);
        if (!fits(next.min)) throw new PatternError(`Even the smallest machine for this has ${next.min.states.length} states and ${next.min.edges.length} moves. That’s more than the table holds.`, -1);
        built.value = next;
        problem.value = null;
    } catch (error) {
        if (!(error instanceof PatternError)) throw error;
        problem.value = { message: error.message, at: error.at };
    }
});
const marked = computed(() => {
    const chars = [...pattern.value];
    const at = problem.value?.at ?? -1;
    return at < 0 ? null : { before: chars.slice(0, at).join(''), bad: chars[at] ?? ' ', after: chars.slice(at + 1).join('') };
});

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const stageNote = computed(() => {
    const n = machine.value.states.length;
    if (stage.value === 'nfa') return `${count(n, 'state')}, built piece by piece from the pattern. Pale rods are free moves, so it can be in several places at once.`;
    if (stage.value === 'dfa') return `${count(n, 'state')}. Each one stands for a set of places the NFA could be, so there’s only ever one ball.`;
    const saved = built.value.dfa.states.length - n;
    return `${count(n, 'state')}. ${saved ? `${saved === 1 ? 'One was' : `${saved} were`} doing the same job as another, so they merged.` : 'Nothing could be merged.'} No smaller machine does this.`;
});

// ---------- The string ----------
const at = ref(-1); // phase reached so far
const running = ref(false);
const done = ref(false);
const result = computed(() => run(machine.value, text.value));
const letters = computed(() => [...text.value]);
const active = computed(() => (at.value < 0 ? [machine.value.start] : result.value.phases[at.value]?.active ?? []));
const readSoFar = computed(() => (at.value < 0 ? 0 : result.value.phases[at.value]?.char ?? 0));

const verdict = computed(() => {
    if (!done.value) return null;
    const word = text.value ? `“${text.value}”` : 'The empty string';
    if (result.value.accepted) return { ok: true, message: `${word} fits. It finished on a ringed state.` };
    const last = result.value.phases[result.value.phases.length - 1];
    if (last?.lost) return { ok: false, message: `${word} doesn’t fit. There was nowhere to go on “${letters.value[last.char - 1]}”.` };
    return { ok: false, message: `${word} doesn’t fit. It ran out before reaching a ringed state.` };
});

const reset = () => { clearTimeout(timer); at.value = -1; running.value = false; done.value = false; };
function roll() {
    reset();
    running.value = true;
    if (scene.value) scene.value.play(result.value.phases, result.value.accepted);
    else { at.value = result.value.phases.length - 1; running.value = false; done.value = true; }
}
function submit() {
    // On a phone the controls sit below the machine, so bring both into view.
    if (window.matchMedia('(max-width: 47rem)').matches) document.querySelector('#main-content')?.scrollTo({ top: head.value?.offsetHeight, behavior: 'smooth' });
    roll();
}
// Rewind or skip to just after a letter.
function seek(read: number) {
    reset();
    const { phases } = result.value;
    let k = -1;
    phases.forEach((p, i) => { if (p.char <= read) k = i; });
    at.value = k;
    done.value = read === letters.value.length || Boolean(phases[k]?.lost);
    scene.value?.show(phases, k);
}

let timer = 0;
watch(text, () => { reset(); scene.value?.show([], -1); });
watch(machine, (m, before) => {
    reset();
    scene.value?.setMachine(m, before && m.stage !== before.stage && built.value[before.stage] === before ? 'stage' : 'edit');
    emit('machine', m);
}, { flush: 'post' });
emit('machine', machine.value);

async function tryExample(e: (typeof examples)[number]) {
    pattern.value = e.pattern;
    text.value = e.text;
    await nextTick(); // the watchers above cancel any roll in progress
    timer = window.setTimeout(roll, 1500);
}

// ---------- Scene upkeep ----------
const upright = ref(false);
const measure = () => {
    if (!root.value || !head.value || !controls.value) return;
    const box = root.value.getBoundingClientRect();
    upright.value = box.width / box.height < 0.85;
    root.value.style.setProperty('--top', `${head.value.offsetHeight}px`);
    root.value.style.setProperty('--bottom', `${controls.value.offsetHeight}px`);
    scene.value?.setInsets(head.value.offsetHeight + 10, controls.value.offsetHeight + 16);
};
const watcher = new ResizeObserver(measure);

watch(scene, (s) => {
    if (!s) return;
    s.setNight(isDark.value);
    measure();
    s.setMachine(machine.value, 'edit');
    timer = window.setTimeout(roll, 1800);
});
watch(isDark, (d) => scene.value?.setNight(d));

onMounted(() => { [root, head, controls].forEach((r) => r.value && watcher.observe(r.value)); });
onBeforeUnmount(() => { watcher.disconnect(); clearTimeout(timer); });
</script>

<template>
    <section ref="root" class="regviz-table">
        <canvas v-show="!failed" ref="canvas" class="felt" :class="{ ready: scene }" aria-hidden="true" />
        <div v-if="failed" class="flat-holder"><MachineFlat :machine="machine" :active="active" :upright="upright" /></div>

        <header ref="head" class="head">
            <div class="intro">
                <h1>RegViz</h1>
                <p>Type a pattern and it becomes a machine. Give the machine a word and it decides whether the word fits.</p>
            </div>
            <div class="stages">
                <div class="switch" role="group" aria-label="Which machine to show">
                    <button v-for="s in stages" :key="s.id" type="button" :aria-pressed="stage === s.id" :disabled="!fits(built[s.id])" @click="wantedStage = s.id">{{ s.label }}</button>
                </div>
                <p>{{ stageNote }}</p>
            </div>
        </header>

        <form ref="controls" class="controls" @submit.prevent="submit">
            <div class="field">
                <label for="regviz-pattern">Pattern</label>
                <input id="regviz-pattern" v-model="pattern" type="text" maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" :aria-invalid="problem ? 'true' : undefined" aria-describedby="regviz-problem">
                <p id="regviz-problem" class="under" aria-live="polite">
                    <template v-if="problem">
                        <code v-if="marked" aria-hidden="true">{{ marked.before }}<mark>{{ marked.bad }}</mark>{{ marked.after }}</code>
                        {{ problem.message }}
                    </template>
                    <template v-else>Or start from one of these:</template>
                </p>
                <div class="examples">
                    <button v-for="e in examples" :key="e.label" type="button" @click="tryExample(e)">{{ e.label }}</button>
                </div>
            </div>
            <div class="field">
                <label for="regviz-text">Word to test</label>
                <div class="row">
                    <input id="regviz-text" v-model="text" type="text" maxlength="24" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
                    <button type="submit" class="roll" :disabled="!!problem">{{ running ? 'Again' : 'Roll' }}</button>
                </div>
                <p class="under" aria-live="polite" :class="verdict && (verdict.ok ? 'yes' : 'no')">{{ verdict ? verdict.message : 'The ball starts at the arrow. It needs to end on a ringed state.' }}</p>
                <div v-if="letters.length" class="letters" role="group" aria-label="Step through the word">
                    <button v-for="(c, i) in letters" :key="i" type="button" :class="{ read: i < readSoFar, now: i === readSoFar - 1 }" :aria-label="`Stop after letter ${i + 1}, ${c}`" @click="seek(i + 1)">{{ c === ' ' ? '␣' : c }}</button>
                </div>
            </div>
        </form>
    </section>
</template>

<style scoped>
.regviz-table {
    position: relative;
    height: 100vh;
    height: 100dvh;
    min-height: 40rem;
    background: var(--felt);
    color: var(--chalk);
    overflow: hidden;
}
.felt { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 600ms ease; }
.felt.ready { opacity: 1; }
.flat-holder { position: absolute; inset: calc(var(--top, 10rem) + 1rem) 2rem calc(var(--bottom, 14rem) + 1rem); }

.head, .controls { position: absolute; left: 0; right: 0; padding-inline: clamp(1.25rem, 4vw, 3.5rem); display: grid; grid-template-columns: 1fr 1fr; gap: clamp(1.5rem, 5vw, 5rem); }
.head { top: 0; padding-top: 4.75rem; align-items: end; pointer-events: none; }
.head > * { pointer-events: auto; }
.controls { bottom: 0; padding-bottom: 1.5rem; align-items: start; }

.intro { display: flex; align-items: end; gap: 1.5rem; }
h1 { font-size: clamp(3.25rem, 6.2vw, 6rem); font-weight: 900; line-height: 0.78; letter-spacing: -0.05em; }
.intro p { max-width: 21rem; }
.stages p { margin-top: 0.6rem; min-height: 3em; max-width: 34rem; }
.switch { display: flex; gap: 1.5rem; }
.switch button {
    min-height: 2.75rem;
    font-weight: 500;
    font-size: 1.1rem;
    border-bottom: 3px solid transparent;
    opacity: 0.75;
    cursor: pointer;
    transition: border-color 160ms ease-out, opacity 160ms ease-out;
}
.switch button[aria-pressed="true"] { border-color: var(--brass); opacity: 1; }
.switch button:disabled { opacity: 0.35; cursor: not-allowed; }

.field { min-width: 0; }
label { font-weight: 500; }
input {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 0.1rem 0 0.25rem;
    background: none;
    border: 0;
    border-bottom: 3px solid var(--chalk);
    border-radius: 0;
    color: inherit;
    font: inherit;
    font-variation-settings: "MONO" 1;
    font-size: clamp(1.6rem, 3.1vw, 2.8rem);
    font-weight: 500;
    line-height: 1.2;
    outline: none;
    transition: border-color 160ms ease-out;
}
.field input:focus-visible { border-color: var(--brass); outline: none; }
input[aria-invalid="true"] { border-color: var(--wrong); }
.row { display: flex; align-items: flex-end; gap: 1rem; }
.roll {
    flex: none;
    width: 4.6rem;
    height: 4.6rem;
    margin-top: -1.6rem;
    border-radius: 50%;
    background: radial-gradient(circle at 36% 28%, #ff8a80, #d41f26 42%, #8e0f16);
    color: #fff;
    font-weight: 500;
    font-size: 1.1rem;
    cursor: pointer;
    box-shadow: 0 6px 14px rgba(0, 20, 10, 0.35);
    transition: transform 120ms ease-out;
}
.roll:active { transform: scale(0.94); }
.roll:disabled { filter: grayscale(0.8); cursor: not-allowed; }

.under { margin-top: 0.55rem; min-height: 1.5em; }
.under code { font: inherit; font-variation-settings: "MONO" 1; font-weight: 500; margin-right: 0.5em; }
.under mark { background: var(--wrong); color: #17352a; }
.under.yes, .under.no { font-weight: 500; }

.examples { display: flex; flex-wrap: wrap; column-gap: 1.25rem; }
.examples button { min-height: 2.75rem; text-decoration: underline; text-decoration-color: var(--brass); text-decoration-thickness: 2px; text-underline-offset: 0.3em; cursor: pointer; }
@media (hover: hover) { .examples button:hover, .switch button:not(:disabled):hover { opacity: 1; text-decoration-thickness: 4px; } }

.letters { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.letters button {
    min-width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.35rem;
    background: color-mix(in srgb, var(--chalk) 18%, transparent);
    font-variation-settings: "MONO" 1;
    font-weight: 500;
    font-size: 1.2rem;
    cursor: pointer;
    transition: background-color 160ms ease-out, color 160ms ease-out;
}
.letters .read { background: var(--ivory); color: #17352a; }
.letters .now { box-shadow: inset 0 -4px 0 #d41f26; }

@media (max-width: 62rem) {
    .intro { display: block; }
    .intro p { margin-top: 1rem; }
}
@media (max-width: 47rem) {
    .regviz-table { height: auto; min-height: 0; display: flex; flex-direction: column; }
    .felt { height: 100%; }
    .head, .controls { position: relative; grid-template-columns: 1fr; gap: 1rem; }
    .head { padding-top: 4.5rem; }
    .controls { margin-top: 46vh; gap: 1.4rem; }
    .stages p { min-height: 4.5em; margin-top: 0.3rem; }
    .examples { column-gap: 1rem; }
    .letters button { min-width: 2.2rem; }
}
@media (prefers-reduced-motion: reduce) { .felt, input, button { transition: none; } }
</style>
