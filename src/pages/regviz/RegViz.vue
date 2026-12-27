<script setup lang="ts">
import '@fontsource-variable/onest';
import '@fontsource-variable/spline-sans-mono';
import { computed, onBeforeUnmount, ref, type Ref } from 'vue';
import { useIntersectionObserver, useMediaQuery } from '@vueuse/core';
import { useLenis } from '@/composables/useLenis';
import { emailParts, emailPattern, emailProblems, examples, links } from './data';
import { compile, run, type StageId } from './regex-engine';
import PathDiagram from './PathDiagram.vue';
import { trailOf, useReading } from './useReading';

useLenis();
const phone = useMediaQuery('(max-width: 760px)');
const spoken = (c: string) => (c === ' ' ? 'a space' : `“${c}”`);

// ---------- The email check ----------
const email = ref('trev@mail');
const check = useReading(ref(emailPattern), email);
const letters = computed(() => [...email.value]);

// The machine is a single line, so walking it gives the parts in order.
const order = (() => {
    const { start, edges } = check.machine.value;
    const path = [start];
    for (let e; (e = edges.find((x) => x.from === path[path.length - 1] && !path.includes(x.to))); ) path.push(e.to);
    return path;
})();
const names = order.reduce<string[]>((all, s, i) => { all[s] = i ? emailParts[i - 1].name : 'Start'; return all; }, []);
const labels = Object.fromEntries(['a letter', 'an @', 'a letter', 'a dot', 'a letter'].flatMap((l, i) => [[`${order[i]}-${order[i + 1]}`, l], [`${order[i + 1]}-${order[i + 1]}`, 'more letters']]));

const verdict = computed(() => {
    const { phases, accepted } = check.result.value;
    if (accepted) return '';
    const end = phases[phases.length - 1];
    if (end?.lost) return `An email can’t have ${spoken(letters.value[end.char - 1])} there.`;
    return emailProblems[order.indexOf(end?.active[0] ?? order[0])];
});
/** The text cut wherever the machine moved on to the next part. */
const groups = computed(() => {
    const cut: { name: string; from: number; chars: string[]; bad?: boolean }[] = [];
    letters.value.forEach((c, i) => {
        const state = check.visited.value[i];
        const bad = i === check.visited.value.length;
        const name = bad ? 'Not allowed' : state === undefined ? '' : names[state];
        const last = cut[cut.length - 1];
        if (last && last.name === name) last.chars.push(c);
        else cut.push({ name, from: i, chars: [c], bad });
    });
    return cut;
});

/** Plays a reading the first time its diagram comes into view. */
function playOnView(target: Ref<HTMLElement | undefined>, play: () => void) {
    const { stop } = useIntersectionObserver(target, ([entry]) => {
        if (!entry.isIntersecting) return;
        stop();
        play();
    }, { threshold: 0.3 });
}
const path = ref<HTMLElement>();
playOnView(path, check.play);

// ---------- Any other pattern ----------
const pattern = ref(examples[0].pattern);
const text = ref(examples[0].text);
const other = useReading(pattern, text);
const chosen = computed(() => examples.find((e) => e.pattern === pattern.value));
const drawing = ref<HTMLElement>();
playOnView(drawing, other.play);
const tooBig = computed(() => other.machine.value.states.length > 14);
const answer = computed(() => {
    if (other.problem.value) return other.problem.value;
    if (!other.done.value) return '';
    const { phases, accepted } = other.result.value;
    if (accepted) return 'It fits.';
    const end = phases[phases.length - 1];
    return end?.lost ? `It doesn’t fit. There’s nowhere to go on ${spoken([...text.value][end.char - 1])}.` : 'It doesn’t fit. The text ran out before the double circle.';
});
function choose(e: (typeof examples)[number]) {
    pattern.value = e.pattern;
    text.value = e.text;
    other.play();
}

// ---------- The three drafts ----------
const drafts: { id: StageId; name: string; term: string; words: string }[] = [
    { id: 'nfa', name: 'A rough draft', term: 'an NFA, a nondeterministic finite automaton', words: 'Every symbol gets its own bit of path. Dashed arrows are free to take without reading a letter, so you could be in several circles at once.' },
    { id: 'dfa', name: 'One way to go', term: 'a DFA, where the D is for deterministic', words: 'Now each letter leads to exactly one place, so it never has to guess.' },
    { id: 'min', name: 'Nothing extra', term: 'the minimal DFA', words: 'Circles that behave the same get merged. The drawings earlier on this page are all this kind.' },
];
const demo = compile('(a|b)*abb');
const word = [...'babb'];
const rides = drafts.map((d) => run(demo[d.id], word.join('')).phases);
const letter = ref(word.length);
const demoTrails = computed(() => drafts.map((d, i) => trailOf(demo[d.id], rides[i].filter((s) => s.char <= letter.value))));
const still = useMediaQuery('(prefers-reduced-motion: reduce)');
let timer = 0;
function playDrafts() {
    clearInterval(timer);
    if (still.value) return;
    letter.value = 0;
    timer = window.setInterval(() => { if (++letter.value >= word.length) clearInterval(timer); }, 900);
}
onBeforeUnmount(() => clearInterval(timer));
const steps = ref<HTMLElement>();
playOnView(steps, playDrafts);
</script>

<template>
    <article class="regviz">
        <header>
            <p class="name">RegViz</p>
            <div>
                <h1>How does a form know that’s not an email?</h1>
                <p class="about">It follows a map of what an email looks like. RegViz is an app I built with a classmate that draws those maps.</p>
            </div>
            <form novalidate @submit.prevent="path?.scrollIntoView({ behavior: 'smooth', block: 'start' })">
                <p class="sign">Sign up</p>
                <label for="email">Email</label>
                <input id="email" v-model="email" :class="{ wrong: verdict }" :aria-invalid="!!verdict" aria-describedby="email-says" type="text" inputmode="email" maxlength="28" spellcheck="false" autocapitalize="off" autocomplete="off" />
                <p id="email-says" class="says" :class="{ wrong: verdict }" role="status">{{ verdict || 'That works.' }}</p>
                <button type="submit">Show me how it knows</button>
                <p class="note">Try your own. It stays on this page.</p>
            </form>
        </header>

        <section ref="path" class="path">
            <div class="lead">
                <h2>It reads one character at a time</h2>
                <p>Each character moves it along a path. If the text ends in the double circle, it counts as an email. If it stops anywhere else, you get the red message.</p>
            </div>

            <div class="word" :style="{ '--n': Math.max(letters.length, 9) }">
                <div v-for="g in groups" :key="g.from" class="group" :class="{ bad: g.bad, on: g.name && check.read.value > g.from }">
                    <div>
                        <button v-for="(c, i) in g.chars" :key="i" type="button" :class="{ read: check.read.value > g.from + i }" :aria-label="`Read up to ${spoken(c)}`" @click="check.show(g.from + i + 1)">{{ c === ' ' ? '␣' : c }}</button>
                    </div>
                    <span>{{ g.name }}</span>
                </div>
            </div>
            <PathDiagram :machine="check.machine.value" :upright="phone" :names="names" :labels="labels" :trail="check.trail.value" class="line" />
            <div class="after">
                <p>{{ check.done.value ? verdict || 'It made it to the end, so it counts as an email.' : 'Reading…' }}</p>
                <button type="button" @click="check.play()">Read it again</button>
            </div>
        </section>

        <section class="regex">
            <div class="lead">
                <h2>Programmers write that path in one line</h2>
                <p>It’s called a regular expression, or regex. It looks like someone sat on the keyboard, but it’s the same five parts you just saw, in the same order.</p>
            </div>
            <dl><div v-for="p in emailParts" :key="p.name"><dt>{{ p.pattern }}</dt><dd>{{ p.name }}</dd></div></dl>
            <p class="fine">In the brackets, <code>\w</code> means any letter, number or underscore, and the <code>+</code> after them means one or more. The check on a real site is usually fussier than this one.</p>
        </section>

        <section class="any">
            <div class="lead">
                <h2>RegViz draws the path for any of them</h2>
                <p>Pick one, or change the pattern and see what happens to the circles.</p>
            </div>
            <div class="bench">
                <ul><li v-for="e in examples" :key="e.label"><button type="button" :aria-pressed="e === chosen" @click="choose(e)">{{ e.label }}</button></li></ul>
                <div class="inputs">
                    <label>Pattern<input v-model="pattern" maxlength="40" spellcheck="false" autocapitalize="off" autocomplete="off" /></label>
                    <label>Text to check<input v-model="text" maxlength="24" spellcheck="false" autocapitalize="off" autocomplete="off" /></label>
                </div>
                <div ref="drawing" class="drawing">
                    <p v-if="tooBig">This one has {{ other.machine.value.states.length }} circles, too many to draw here. It still gets checked.</p>
                    <PathDiagram v-else :machine="other.machine.value" :upright="phone" :trail="other.trail.value" />
                </div>
                <p class="answer" role="status"><b>{{ answer }}</b> {{ chosen?.note }}</p>
            </div>
        </section>

        <section class="steps">
            <div class="lead">
                <h2>It gets there in three steps</h2>
                <p>This is the part we built RegViz to show. The pattern is <code>(a|b)*abb</code>, which means any mix of a’s and b’s that ends in “abb”. Here’s “babb” going through all three.</p>
                <p class="demo"><span aria-hidden="true"><i v-for="(c, i) in word" :key="i" :class="{ read: i < letter }">{{ c }}</i></span><button type="button" @click="playDrafts">Read it again</button></p>
            </div>
            <ol ref="steps">
                <li v-for="(d, i) in drafts" :key="d.id">
                    <div><h3>{{ d.name }}</h3><p>{{ d.words }}</p><p class="term">{{ demo[d.id].states.length }} circles. In class it’s called {{ d.term }}.</p></div>
                    <PathDiagram :machine="demo[d.id]" :upright="phone && d.id === 'nfa'" :trail="demoTrails[i]" :class="d.id" />
                </li>
            </ol>
        </section>

        <section class="app">
            <div class="lead">
                <h2>This is the app</h2>
                <p>You type a pattern and some text, then step through all three drawings yourself. It uses textbook symbols, where <code>a+b</code> means a or b, and its rough draft has a few more circles than the one above.</p>
            </div>
            <img src="/regviz-app.webp" width="1700" height="850" alt="The RegViz app, with a pattern and a test string on the left and its first machine drawn on the right" loading="lazy" />
        </section>

        <section class="why">
            <h2>It was our final project</h2>
            <div>
                <p>I took Automata Theory at USF in fall 2025. You learn that patterns and these little machines are the same thing, but on paper that’s hard to see happen. The tools that could show you were outdated, or closed so you couldn’t see how they worked.</p>
                <p>So <a :href="links.hung" target="_blank" rel="noopener">Hung Tran</a> and I built our own in Rust. We wrote every step ourselves, because seeing the steps was the point.</p>
                <p class="go"><a :href="links.web" target="_blank" rel="noopener">Open RegViz</a><a :href="links.repo" target="_blank" rel="noopener">See the code</a></p>
            </div>
        </section>
    </article>
</template>

<style scoped>
.regviz {
    --ground: #fff;
    --tint: #e9edf4;
    --field: #fff;
    --ink: #10151f;
    --soft: #3b4555;
    --quiet: #667183;
    --line: #a9b3c1;
    --blue: #1746d1;
    --red: #b92525;
    --side: clamp(1.4rem, 5.5vw, 6rem);
    --mono: "Spline Sans Mono Variable", ui-monospace, monospace;

    overflow-x: clip;
    background: var(--ground);
    color: var(--ink);
    font-family: "Onest Variable", "Helvetica Neue", Arial, sans-serif;
    font-size: 1.2rem;
    line-height: 1.5;
}
:global(.dark .regviz) { --ground: #10141b; --tint: #181e28; --field: #10141b; --ink: #edf1f7; --soft: #b7c0cd; --quiet: #929dae; --line: #56616f; --blue: #82a4ff; --red: #ff8a80; }
p, h1, h2, h3, ul, ol, dl, dd { margin: 0; padding: 0; }
ul, ol { list-style: none; }
h1 { font-size: clamp(3rem, 6.4vw, 6.6rem); font-weight: 700; letter-spacing: -0.045em; line-height: 0.98; text-wrap: balance; }
h2 { font-size: clamp(2rem, 3.4vw, 3.3rem); font-weight: 500; letter-spacing: -0.035em; line-height: 1.1; text-wrap: balance; }
h3 { font-size: 1.5rem; font-weight: 500; letter-spacing: -0.02em; }
code { font-family: var(--mono); font-size: 0.95em; white-space: nowrap; }
a { color: inherit; text-decoration: underline; text-underline-offset: 0.2em; }
button { font: inherit; cursor: pointer; }
:is(a, button, input):focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
label { color: var(--soft); font-size: 1.05rem; }
input { display: block; width: 100%; height: 3.6rem; margin-top: 0.4rem; padding: 0 1.1rem; border: 1.5px solid var(--quiet); border-radius: 0.5rem; background: var(--field); color: var(--ink); font: inherit; font-size: 1.3rem; }

header { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 30rem); grid-template-rows: auto 1fr; gap: 0 clamp(2rem, 6vw, 6rem); align-items: center; min-height: 100vh; min-height: 100dvh; padding: 4.8rem var(--side) 7rem; background: var(--tint); }
.name { grid-column: 1 / -1; }
form { padding: 2.6rem 2.4rem 1.8rem; border-radius: 0.9rem; background: var(--ground); box-shadow: 0 2rem 4rem -2rem rgb(27 43 77 / 0.28); }
.about { max-width: 33rem; margin-top: 1.8rem; color: var(--soft); font-size: 1.3rem; }
.sign { margin-bottom: 1.6rem; font-size: 1.75rem; font-weight: 500; letter-spacing: -0.02em; }
input.wrong { border-color: var(--red); }
.says { min-height: 1.5em; margin-top: 0.6rem; color: var(--blue); font-size: 1.1rem; }
.says.wrong { color: var(--red); }
form button { width: 100%; height: 3.6rem; margin-top: 1.4rem; border: 0; border-radius: 0.5rem; background: #1746d1; color: #fff; }
.note { margin-top: 1rem; color: var(--soft); font-size: 1rem; text-align: center; }

section { padding: clamp(5rem, 14vh, 8.5rem) var(--side); }
.lead p { max-width: 41rem; margin-top: 1.2rem; color: var(--soft); }

.path { display: flex; flex-direction: column; min-height: 100vh; padding-bottom: 4rem; }
.word { container-type: inline-size; display: flex; margin-top: 3.5rem; }
.group { min-width: 0; color: var(--blue); font-size: 1.05rem; }
.group > div { display: flex; border-bottom: 3px solid var(--line); transition: border-color 0.25s; }
.group + .group { margin-left: 0.4rem; }
.group.on > div { border-color: var(--blue); }
.group.on.bad > div { border-color: var(--red); }
.group button { width: min(5.6rem, (100cqw - 2.5rem) / var(--n)); padding: 0; border: 0; background: none; color: var(--line); font: 400 min(3.7rem, 135cqw / var(--n)) / 1.6 var(--mono); transition: color 0.25s; }
.group button.read { color: var(--ink); }
.group.bad { color: var(--red); }
.group > span { display: block; padding-top: 0.5rem; text-align: center; white-space: nowrap; opacity: 0; transition: opacity 0.25s; }
.group.on > span { opacity: 1; }
.line { width: 100%; max-height: 22rem; margin: 2.5rem 0 1.5rem; }
.after { display: flex; flex-wrap: wrap; gap: 0.6rem 2rem; align-items: baseline; justify-content: space-between; margin-top: auto; padding-top: 1.2rem; border-top: 1px solid var(--line); }
:is(.after, .demo) button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: var(--blue); text-decoration: underline; text-underline-offset: 0.25em; }

.regex { background: var(--tint); }
dl { display: flex; flex-wrap: wrap; gap: 1.8rem 0.5rem; margin-top: 3.5rem; }
dt { padding: 0 0.1em 0.35rem; border-bottom: 3px solid var(--blue); font: 400 clamp(2.2rem, 5vw, 5rem) / 1.2 var(--mono); letter-spacing: -0.06em; }
dd { padding-top: 0.5rem; color: var(--blue); font-size: 1.05rem; text-align: center; }
.fine { max-width: 41rem; margin-top: 3rem; color: var(--soft); }

.bench { display: grid; grid-template-columns: 17rem minmax(0, 1fr); gap: 2rem clamp(2rem, 5vw, 5rem); margin-top: 3.5rem; }
.bench ul { grid-row: 1 / 4; }
.bench li { border-bottom: 1px solid var(--line); }
.bench li button { width: 100%; min-height: 3.4rem; padding: 0.6rem 0; border: 0; background: none; color: var(--soft); text-align: left; }
.bench li button[aria-pressed="true"] { color: var(--blue); }
.inputs { display: grid; grid-template-columns: 1.6fr 1fr; gap: 1.2rem; }
.inputs input { font-family: var(--mono); font-size: 1.2rem; }
.drawing { display: grid; grid-template-rows: minmax(0, 1fr); align-items: center; height: 21rem; }
.drawing svg { width: 100%; height: 100%; }
.answer { min-height: 3em; color: var(--soft); }
.answer b { color: var(--ink); font-weight: 500; }

.steps { --line: var(--quiet); padding-top: 0; }
.demo { display: flex; gap: 2rem; align-items: baseline; }
.demo span { font: 400 2.6rem/1.2 var(--mono); letter-spacing: 0.12em; }
.demo i { color: var(--line); font-style: normal; transition: color 0.25s; }
.demo i.read { color: var(--ink); }
.steps ol { margin-top: 3rem; }
.steps li { display: grid; grid-template-columns: minmax(0, 22rem) minmax(0, 1fr); gap: 1rem 5rem; align-items: center; padding: 2.4rem 0; border-top: 1px solid var(--quiet); }
.steps li p { margin-top: 0.5rem; color: var(--soft); }
.steps li .term { color: var(--quiet); font-size: 1.05rem; }
.steps svg { width: 100%; height: 19rem; }

.app { padding-top: 0; }
.app img { display: block; width: 100%; height: auto; margin-top: 2.5rem; border-radius: 0.6rem; }
.why { display: grid; grid-template-columns: 1fr 1.4fr; gap: 1.5rem 4rem; background: #1746d1; color: #fff; }
.why a:focus-visible { outline-color: #fff; }
.why div { max-width: 40rem; }
.why p + p { margin-top: 1.1rem; }
.go { display: flex; flex-wrap: wrap; gap: 0.8rem 2rem; font-size: 1.4rem; font-weight: 500; }

@media (max-width: 1000px) {
    header { grid-template-columns: 1fr; gap: 2.5rem; padding-bottom: 4rem; }
    form { max-width: 34rem; }
    .bench { grid-template-columns: 1fr; }
    .bench ul { grid-row: auto; }
}
@media (max-width: 760px) {
    header { align-content: start; grid-template-rows: none; gap: 1.6rem; }
    form { padding: 1.6rem 1.4rem 1.2rem; }
    .group { font-size: 0.85rem; }
    .group + .group { margin-left: 0.2rem; }
    .group button { width: calc((100cqw - 1rem) / var(--n)); }
    .line { height: 34rem; max-height: none; }
    .inputs, .why, .steps li { grid-template-columns: 1fr; }
    .drawing { height: 28rem; }
    .app img { aspect-ratio: 1.15; object-fit: cover; object-position: right; }
    .steps svg { height: 15rem; }
    .steps .nfa { height: 38rem; }
}
</style>
