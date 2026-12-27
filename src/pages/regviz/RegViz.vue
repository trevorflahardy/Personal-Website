<script setup lang="ts">
import '@fontsource-variable/overpass';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import { useLenis } from '@/composables/useLenis';
import { examples, links } from './data';
import { compile, PatternError, run, type Machine, type StageId } from './regex-engine';
import TransitMap from './TransitMap.vue';

useLenis();
const phone = useMediaQuery('(max-width: 760px)');
const still = useMediaQuery('(prefers-reduced-motion: reduce)');

const pattern = ref(examples[0].pattern);
const text = ref(examples[0].text);
const machines = shallowRef<Record<StageId, Machine>>(compile(pattern.value));
const problem = ref('');
const small = computed(() => machines.value.min);
const tooBig = computed(() => small.value.states.length > 14);

// ---------- The ride ----------
const rest = () => ({ track: -1, at: 0, station: small.value.start, letter: '', lost: false });
const train = ref(rest());
const read = ref(0);
const verdict = ref('');
let frame = 0;

function ride() {
    cancelAnimationFrame(frame);
    train.value = rest();
    read.value = 0;
    verdict.value = '';
    if (problem.value) return;
    const letters = [...text.value];
    const { phases, accepted } = run(small.value, text.value);
    const finish = () => {
        const lost = phases[phases.length - 1]?.lost;
        train.value = { ...train.value, track: -1, letter: lost ? '×' : accepted ? '✓' : '', lost: !accepted };
        verdict.value = accepted ? 'It matches.' : lost ? `No match. There’s no way to go on ${letters[read.value - 1] === ' ' ? 'a space' : `“${letters[read.value - 1]}”`}.` : 'No match. It ran out of letters too soon.';
    };
    if (still.value) {
        const last = phases[phases.length - 1];
        train.value.station = last?.active[0] ?? small.value.start;
        read.value = last?.char ?? 0;
        return finish();
    }
    let step = 0;
    let began = performance.now() + 350;
    const tick = (now: number) => {
        const phase = phases[step];
        if (!phase || phase.lost) { if (phase) read.value = phase.char; return finish(); }
        const t = Math.max(0, (now - began) / 620);
        if (t > 0) read.value = phase.char;
        if (t >= 1.18) {
            train.value = { ...train.value, track: -1, station: phase.active[0], letter: '' };
            step++;
            began = now;
        } else if (t > 0) {
            const p = Math.min(1, t);
            train.value = { ...train.value, track: phase.moves[0], at: p * p * (3 - 2 * p), letter: letters[phase.char - 1] };
        }
        frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
}

watch([pattern, text], async () => {
    try {
        if (!pattern.value) throw new PatternError('Type a pattern to draw its map.', 0);
        const next = compile(pattern.value);
        problem.value = '';
        machines.value = next;
    } catch (error) {
        problem.value = error instanceof PatternError ? error.message : 'I can’t read that pattern.';
    }
    await nextTick();
    ride();
});
function choose(e: (typeof examples)[number]) {
    if (e.pattern === pattern.value && e.text === text.value) return ride();
    pattern.value = e.pattern;
    text.value = e.text;
}
onMounted(ride);
onBeforeUnmount(() => cancelAnimationFrame(frame));

// ---------- The three drafts ----------
const drafts: { id: StageId; name: string; term: string; words: string }[] = [
    { id: 'nfa', name: 'First draft', term: 'an NFA, a nondeterministic finite automaton', words: 'Every symbol in the pattern becomes its own bit of track. The dashed parts are free to take without reading a letter, so a train could be in several places at once.' },
    { id: 'dfa', name: 'One way to go', term: 'a DFA. The D is for deterministic', words: 'Now each letter leads to one place. The train never has to guess.' },
    { id: 'min', name: 'Nothing extra', term: 'the minimal DFA', words: 'Stops that behave the same get merged. The map at the top of this page is this kind.' },
];
const demo = compile('(a|b)*abb');
</script>

<template>
    <article class="regviz">
        <header>
            <div class="intro">
                <h1>RegViz</h1>
                <p>A regex is a tiny pattern that finds text, like the one that checks your email address on a form. They look like someone sat on the keyboard, but each one is really a map. RegViz draws it.</p>
            </div>

            <div class="map">
                <svg class="river" viewBox="0 0 1600 700" preserveAspectRatio="none" aria-hidden="true"><path d="M-40 560H330Q390 560 430 520L640 310Q680 270 740 270H1090Q1150 270 1190 230L1460 -40" /></svg>
                <p v-if="tooBig" class="big">This map has {{ small.states.length }} stops, too many to draw here. The ride still works.</p>
                <TransitMap v-else :machine="small" :upright="phone" :train="train" class="lines" />
            </div>

            <div class="board">
                <p class="word" aria-hidden="true"><span v-for="(c, i) in [...text]" :key="i" :class="{ read: i < read, bad: i === read - 1 && train.lost }">{{ c === ' ' ? '\u00a0' : c }}</span></p>
                <p class="verdict" role="status">{{ problem || verdict }}</p>
                <form @submit.prevent="ride">
                    <label>Pattern<input v-model="pattern" maxlength="40" spellcheck="false" autocapitalize="off" autocomplete="off" /></label>
                    <label>Text to try<input v-model="text" maxlength="24" spellcheck="false" autocapitalize="off" autocomplete="off" /></label>
                    <button type="submit">Ride again</button>
                </form>
                <div class="examples"><button v-for="e in examples" :key="e.label" type="button" :aria-pressed="e.pattern === pattern" @click="choose(e)">{{ e.label }}</button></div>
            </div>
        </header>

        <section class="how">
            <div class="rules">
                <h2>One letter, one ride</h2>
                <p>Start at the first stop and read your text a letter at a time. Each letter is a line you can take. If you finish on a stop with a filled center, the text matches.</p>
            </div>
            <h2>How a pattern becomes a map</h2>
            <p>This one finds anything made of a’s and b’s that ends in “abb”. You’d write it <code>(a|b)*abb</code>. RegViz gets to the map in three steps.</p>
            <ol>
                <li v-for="d in drafts" :key="d.id">
                    <div><h3>{{ d.name }}</h3><p>{{ d.words }}</p><p class="count">{{ demo[d.id].states.length }} stops. In class it’s called {{ d.term }}.</p></div>
                    <div class="scroll"><TransitMap :machine="demo[d.id]" :upright="phone && d.id === 'nfa'" :class="d.id" /></div>
                </li>
            </ol>
        </section>

        <section class="app">
            <h2>And this is the app</h2>
            <p>The transit maps are just for this page. The app draws the same machines the way a textbook does, and lets you step through a string one letter at a time. It uses textbook symbols too, where <code>a+b</code> means a or b, and its first draft has a few more free hops than the one above.</p>
            <img src="/regviz-app.webp" width="1700" height="850" alt="The RegViz app, with a pattern and a test string on the left and its first machine drawn on the right" loading="lazy" />
        </section>

        <section class="why">
            <h2>It was our final project</h2>
            <div>
                <p>I took Automata Theory at USF in fall 2025. You learn that patterns and these little machines are the same thing, but on paper that’s hard to see happen. The tools that could show you were outdated, or closed so you couldn’t see how they worked.</p>
                <p>So <a :href="links.hung" target="_blank" rel="noopener">Hung Tran</a> and I built our own in Rust. We wrote every step ourselves, because seeing the steps was the point.</p>
                <p>It runs on your desktop or in the browser.</p>
                <p class="go"><a :href="links.web" target="_blank" rel="noopener">Open RegViz</a><a :href="links.repo" target="_blank" rel="noopener">See the code</a></p>
            </div>
        </section>
    </article>
</template>

<style scoped>
.regviz {
    --ground: #f5f7f6;
    --ink: #14181c;
    --water: #cfe4ee;
    --side: clamp(1.4rem, 4.5vw, 4.5rem);

    overflow-x: clip;
    background: var(--ground);
    color: var(--ink);
    font-family: "Overpass Variable", "Helvetica Neue", Arial, sans-serif;
    font-size: 1.2rem;
    line-height: 1.45;
}
:global(.dark .regviz) { --ground: #14191d; --ink: #eef2f3; --water: #1c3440; }
p, h1, h2, h3 { margin: 0; }
h1 { font-size: clamp(4.2rem, 9.5vw, 9rem); font-weight: 800; letter-spacing: -0.055em; line-height: 0.8; }
h2 { font-size: clamp(2rem, 3.6vw, 3.4rem); font-weight: 600; letter-spacing: -0.035em; line-height: 1.05; }
h3 { font-size: 1.6rem; font-weight: 600; letter-spacing: -0.02em; }
code { font: inherit; font-weight: 600; white-space: nowrap; }
a { color: inherit; text-decoration: underline; text-underline-offset: 0.2em; }
:is(a, button, input, .scroll):focus-visible { outline: 3px solid #f6b400; outline-offset: 3px; }

header { position: relative; overflow: clip; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100vh; height: 100dvh; min-height: 43rem; }
.intro { z-index: 1; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1.5rem 4rem; padding: 5.2rem var(--side) 0; }
.intro p { max-width: 35rem; font-size: 1.3rem; }
.map { position: relative; display: grid; min-height: 0; padding: 1rem var(--side); }
.river { position: absolute; inset: -75% 0 -4rem; width: 100%; height: calc(175% + 4rem); }
.river path { fill: none; stroke: var(--water); stroke-width: 74; stroke-linejoin: round; }
.lines { position: relative; place-self: center; width: 100%; height: 100%; max-height: 24rem; }
.big { position: relative; place-self: center; font-size: 1.6rem; }

.board { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.6rem 2.5rem; padding: 1.5rem var(--side) 0.9rem; background: #111417; color: #fff; }
.word { min-height: 1.1em; overflow: hidden; color: #767e85; font-size: clamp(2.4rem, 5vw, 4.4rem); font-weight: 600; letter-spacing: 0.02em; line-height: 1.1; white-space: nowrap; }
.word .read { color: #fff; }
.word .bad { color: #ff6b6b; }
.verdict { grid-column: 1; min-height: 1.45em; }
form { grid-row: 1 / 3; grid-column: 2; display: flex; align-items: flex-end; gap: 0.9rem; }
label { font-size: 1rem; }
input { display: block; width: 14rem; height: 3rem; margin-top: 0.3rem; padding: 0.2rem 0.8rem 0; border: 0; border-radius: 0.25rem; background: #fff; color: #14181c; font: 500 1.2rem "Overpass Variable", sans-serif; }
label + label input { width: 10rem; }
form button { height: 3rem; padding: 0.2rem 1.2rem 0; border: 0; border-radius: 0.25rem; background: #f6b400; color: #14181c; font: 600 1.1rem "Overpass Variable", sans-serif; cursor: pointer; }
.examples { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0 1.8rem; border-top: 1px solid #3a4148; }
.examples button { min-height: 2.75rem; padding: 0.3rem 0 0; border: 0; background: none; color: #c5ccd1; font: inherit; font-size: 1.05rem; cursor: pointer; }
.examples button[aria-pressed="true"] { color: #fff; text-decoration: underline; text-decoration-color: #f6b400; text-decoration-thickness: 3px; text-underline-offset: 0.4em; }

section { padding: clamp(4.5rem, 13vh, 8rem) var(--side); }
.rules { display: grid; grid-template-columns: 1fr 1.4fr; gap: 1.5rem 4rem; margin-bottom: clamp(5rem, 14vh, 9rem); }
.rules p, .how > p { max-width: 38rem; }
.how > p { margin-top: 1.2rem; }
ol { margin: 3.5rem 0 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(0, 22rem) minmax(0, 1fr); gap: 1rem 4rem; align-items: center; padding: 2.4rem 0; border-top: 2px solid var(--ink); }
li p { margin-top: 0.5rem; }
.count { font-weight: 600; }
.scroll { overflow-x: auto; }
.scroll svg { height: 17rem; }
.scroll .nfa { width: 100%; height: auto; }

.app { padding-top: 0; }
.app p { max-width: 38rem; margin-top: 1.2rem; }
.app img { display: block; width: 100%; height: auto; margin-top: 2.5rem; border-radius: 0.5rem; }
.why { display: grid; grid-template-columns: 1fr 1.4fr; gap: 1.5rem 4rem; background: #f6b400; color: #14181c; }
.why div { max-width: 38rem; }
.why p + p { margin-top: 1.1rem; }
.go { display: flex; flex-wrap: wrap; gap: 0.8rem 2rem; font-size: 1.5rem; font-weight: 600; }

@media (max-width: 1000px) {
    .board { grid-template-columns: 1fr; }
    form { grid-row: auto; grid-column: 1; }
}
@media (max-width: 760px) {
    header { height: auto; }
    .intro { padding-top: 5rem; }
    .intro p { font-size: 1.2rem; }
    .map { padding: 2rem var(--side); }
    .lines { height: 25rem; max-height: none; }
    .river { inset: -24rem 0 -5rem; height: calc(100% + 29rem); }
    form { flex-wrap: wrap; }
    form label { flex: 1 1 100%; }
    label input, label + label input { width: 100%; }
    form button { width: 100%; }
    .examples { gap: 0 1.4rem; margin-top: 0.6rem; }
    .rules, .why, li { grid-template-columns: 1fr; }
    .scroll .nfa { width: 11rem; height: auto; margin: 0 auto; }
    .scroll svg { height: 9.5rem; margin: 0; }
}
</style>
