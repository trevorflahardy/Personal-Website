<script setup lang="ts">
import '@fontsource/commit-mono';
import '@fontsource/commit-mono/700.css';
import '@fontsource/departure-mono';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { examples, staff, type Agent, type Line } from './order';
import Receipt from './Receipt.vue';

useLenis();

interface Job { agent: Agent; script: Line[]; length: number; typed: number; pace: number }
const AT_ONCE = 4; // Kew's default number of workers

const draft = ref('');
const request = ref('');
const answer = ref('');
const crew = shallowRef<Agent[]>([]);
const jobs = ref<Job[]>([]);
let timer = 0;

const finished = (job: Job) => job.typed >= job.length;
const done = computed(() => jobs.value.filter(finished).length);
// A waiting job takes over the pane of the first one that finishes.
const panes = computed(() => {
    const out = jobs.value.slice(0, AT_ONCE);
    for (const next of jobs.value.slice(AT_ONCE)) {
        const free = out.findIndex(finished);
        if (free < 0) break;
        out[free] = next;
    }
    return out;
});
const running = computed(() => panes.value.filter((job) => !finished(job)).length);
const waiting = computed(() => jobs.value.length - done.value - running.value);

/** What a pane has on screen so far. */
function screen(job: Job): Line[] {
    let left = Math.floor(job.typed);
    const out: Line[] = [];
    for (const [kind, text] of job.script) {
        if (left <= 0) break;
        out.push([kind, kind === 'tool' ? text : text.slice(0, left)]);
        left -= text.length + 14;
    }
    return out;
}

function tick() {
    for (const job of panes.value) if (!finished(job)) job.typed = Math.min(job.length, job.typed + job.pace);
    if (done.value === jobs.value.length) window.clearInterval(timer);
}
function send(text: string) {
    text = text.trim();
    if (!text) return;
    window.clearInterval(timer);
    const example = examples.find((e) => e.text === text);
    request.value = text;
    draft.value = '';
    crew.value = staff(text);
    answer.value = example?.answer ?? 'Claude reads what they found and answers you.';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Helpers finish in order, so nobody checks code before it's written.
    jobs.value = crew.value.map((agent, i) => {
        const script = example?.scripts[agent.id] ?? agent.script;
        const length = script.reduce((sum, [, line]) => sum + line.length + 14, 0);
        return { agent, script, length, typed: still ? length : 0, pace: length / (130 + (i % AT_ONCE) * 38) };
    });
    if (!still) timer = window.setInterval(tick, 40);
}
onMounted(() => send(examples[0].text));
onBeforeUnmount(() => window.clearInterval(timer));

const plan = computed(() => {
    const n = crew.value.length;
    if (!n) return 'Nobody’s needed for that, so Claude does it alone. Try words like implement, debug, test or document.';
    return n === 1 ? 'Claude hands it to one helper.' : `Claude splits it between ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][n]} helpers.`;
});
</script>

<template>
    <article class="kew">
        <header class="session">
            <div class="main">
                <h1>kew</h1>
                <p class="pitch">I wanted to use Claude for more without paying for more. So Kew hands the heavy work to models on my own computer, and Claude only plans it and checks the results.</p>

                <div class="talk" aria-live="polite">
                    <p><b>&gt;</b> {{ request }}</p>
                    <p class="dim">{{ plan }}</p>
                    <p v-if="crew.length" class="answer" :class="{ ready: done === jobs.length }">{{ answer }}</p>
                </div>
                <form @submit.prevent="send(draft)">
                    <label for="kew-ask"><b>&gt;</b><span class="sr-only">Ask for something</span></label>
                    <input id="kew-ask" v-model="draft" placeholder="Type your own request" maxlength="90" autocomplete="off" spellcheck="false" enterkeyhint="send" />
                    <button type="submit" :disabled="!draft.trim()">Send</button>
                </form>
                <div class="examples"><button v-for="e in examples" :key="e.label" type="button" :aria-pressed="e.text === request" @click="send(e.text)">{{ e.label }}</button></div>
            </div>

            <div class="panes" aria-hidden="true">
                <section v-for="job in panes" :key="job.agent.id" :class="{ busy: !finished(job) }">
                    <h2><span>{{ job.agent.id }}</span><span>{{ finished(job) ? 'done' : 'on your computer' }}</span></h2>
                    <p v-for="([kind, text], i) in screen(job)" :key="i" :class="kind"><template v-if="kind === 'tool'"><span class="dim">{{ text.split(' ')[0] }}</span> {{ text.split(' ').slice(1).join(' ') }}</template><template v-else>{{ text }}</template><span v-if="!finished(job) && i === screen(job).length - 1" class="cursor" /></p>
                </section>
                <section v-if="!panes.length" class="empty"><p class="dim">No panes open.</p></section>
            </div>

            <div class="status"><span>kew</span><span>{{ running }} running</span><span>{{ waiting }} waiting</span><span>{{ done }} done</span><span class="end">example session</span></div>
        </header>

        <section class="bill">
            <div class="text">
                <h2>You only pay for Claude’s part</h2>
                <p>Reading files, searching and writing drafts is most of what an AI does on a project, and it’s what runs the bill up. With Kew, that part runs on your computer.</p>
                <p>Claude plans the work, then checks what comes back. That’s one job on the bill. Here’s the receipt for the request above.</p>
            </div>
            <div class="paper"><Receipt :request="request" :jobs="crew" /></div>
        </section>

        <section class="why">
            <h2>How far does a small model get?</h2>
            <div>
                <p>That’s the other reason I built it. A model small enough for my computer isn’t as smart as Claude. I wanted to try it with something smarter planning the work and checking it.</p>
                <p>Up to four helpers work at the same time. There are eight kinds, and you can write your own.</p>
                <p>I started it in April 2026. You need Kew and <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a>, which runs the models. Then it’s one command in your project:</p>
                <p class="command"><b>$</b> kew init</p>
                <p><a href="https://github.com/trevorflahardy/kew" target="_blank" rel="noopener">Get Kew on GitHub</a></p>
            </div>
        </section>
    </article>
</template>

<style scoped>
.kew {
    --ground: #161711;
    --line: #45473a;
    --text: #e2e3d1;
    --quiet: #9b9d8d;
    --green: #a8c66c;
    --amber: #e8b64c;
    --rust: #ec9168;

    overflow-x: clip;
    background: var(--ground);
    color: var(--text);
    font: 400 1.05rem/1.6 "Commit Mono", ui-monospace, monospace;
}
p, h1, h2 { margin: 0; }
b { color: var(--amber); font-weight: 400; }
a { color: var(--green); text-decoration: underline; text-underline-offset: 0.25em; }
.dim { color: var(--quiet); }
:is(a, button):focus-visible { outline: 2px solid var(--amber); outline-offset: 3px; }

.session { display: grid; grid-template: minmax(0, 1fr) auto / 1.25fr 1fr; height: 100vh; height: 100dvh; min-height: 44rem; }
.main { display: flex; flex-direction: column; padding: 5.2rem clamp(1.4rem, 4.4vw, 4rem) 1rem; }
h1 { color: #f0f0de; font: 700 clamp(5.5rem, 9.5vw, 9rem) / 0.95 "Commit Mono", monospace; letter-spacing: -0.07em; }
.pitch { max-width: 27em; margin-top: 1.6rem; font-size: 1.4rem; line-height: 1.5; }
.talk { min-height: 9.8rem; margin-top: auto; padding-top: 1.5rem; }
.answer { visibility: hidden; max-width: 34em; }
.answer.ready { visibility: visible; }
form { display: flex; align-items: center; gap: 0.7rem; margin-top: 0.8rem; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
form:focus-within { border-color: var(--amber); }
input { flex: 1; min-width: 0; height: 3.2rem; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; caret-color: var(--amber); }
input::placeholder { color: var(--quiet); opacity: 1; }
button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: var(--green); font: inherit; cursor: pointer; }
button:disabled { visibility: hidden; }
.examples { display: flex; flex-wrap: wrap; gap: 0 1.8rem; padding-top: 0.4rem; }
.examples button { color: var(--text); text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 0.35em; }
.examples button[aria-pressed="true"] { text-decoration-color: var(--green); text-decoration-thickness: 2px; }

.panes { display: flex; flex-direction: column; min-width: 0; border-left: 1px solid var(--line); }
.panes section { flex: 1 1 0; min-height: 0; padding: 1rem 1.6rem; overflow: hidden; border: 1px solid transparent; border-bottom-color: var(--line); }
.panes section.busy { border-color: var(--green); }
.panes h2 { display: flex; justify-content: space-between; margin-bottom: 0.4rem; color: var(--green); font: inherit; }
.panes p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
.code { color: var(--green); }
.find { color: var(--rust); }
.cursor { display: inline-block; width: 0.6em; height: 1.2em; margin-left: 0.1em; background: var(--text); vertical-align: -0.22em; }
.status { grid-column: 1 / -1; display: flex; gap: 2rem; padding: 0.3rem clamp(1.4rem, 4.4vw, 4rem); background: var(--green); color: var(--ground); }
.end { margin-left: auto; }

.bill, .why { padding: clamp(5rem, 14vh, 9rem) clamp(1.4rem, 4.4vw, 4rem); }
.bill { display: grid; grid-template-columns: 1.25fr 1fr; align-items: center; gap: 3rem; }
.bill h2, .why h2 { max-width: 13em; color: #f0f0de; font: 400 clamp(2rem, 3.7vw, 3.5rem) / 1.12 "Commit Mono", monospace; letter-spacing: -0.06em; text-wrap: balance; }
.text p, .why p { max-width: 36em; font-size: 1.15rem; }
.text p { margin-top: 1.4rem; }
.paper { justify-self: center; font-size: clamp(0.85rem, 1.25vw, 1.15rem); transform: rotate(1.6deg); filter: drop-shadow(0 1.4rem 2rem rgb(0 0 0 / 0.5)); }
.why { display: grid; grid-template-columns: 1fr 1.25fr; gap: 2rem 4rem; border-top: 1px solid var(--line); }
.why p + p { margin-top: 1.3rem; }
.why .command { font-size: 2rem; }

@media (max-width: 900px) {
    .session { grid-template: auto auto auto / 1fr; height: auto; }
    .main { padding-bottom: 2rem; }
    .pitch { font-size: 1.15rem; }
    .talk { margin-top: 1.5rem; min-height: 13rem; }
    .panes { border-left: 0; border-top: 1px solid var(--line); }
    .panes section { flex: none; min-height: 13.5rem; padding: 1rem 1.4rem; }
    .status { gap: 1rem; font-size: 0.9rem; }
    .end { display: none; }
    .bill, .why { grid-template-columns: 1fr; }
    .paper { font-size: min(3.9vw, 1.1rem); }
}
</style>
