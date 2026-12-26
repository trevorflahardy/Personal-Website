<script setup lang="ts">
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/instrument-sans';
import '@fontsource/departure-mono';
import { computed, ref, watch } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { examples, staff } from './order';
import Receipt from './Receipt.vue';

useLenis();

const request = ref(examples[0].text);
const billed = ref<string[]>([]); // jobs the visitor sends to the API instead
const jobs = computed(() => staff(request.value).map((agent) => ({ ...agent, home: !billed.value.includes(agent.id) })));

const toggle = (id: string) => { billed.value = billed.value.includes(id) ? billed.value.filter((x) => x !== id) : [...billed.value, id]; };

// A new receipt comes out once the order settles.
const printed = ref({ id: 0, request: request.value, jobs: jobs.value });
let wait = 0;
watch([request, jobs], () => {
    window.clearTimeout(wait);
    wait = window.setTimeout(() => { printed.value = { id: printed.value.id + 1, request: request.value.trim() || 'Nothing yet', jobs: jobs.value }; }, 450);
});

const steps = [
    ['list_dir', 'src/api'],
    ['read_file', 'src/api/router.rs'],
    ['grep', '"middleware" src/'],
    ['read_file', 'src/api/client.rs'],
    ['write_file', 'src/api/limit.rs'],
    ['read_file', 'src/api/limit.rs'],
    ['write_file', 'src/api/router.rs'],
];
</script>

<template>
    <article class="kew">
        <header class="counter">
            <div class="words">
                <h1>Kew</h1>
                <p>I wanted to use Claude for more without paying for more. So Kew hands the heavy work to models on my own computer, and Claude only reads the results.</p>

                <form class="order" @submit.prevent>
                    <label for="kew-request">What do you need done?</label>
                    <textarea id="kew-request" v-model="request" rows="3" maxlength="90" spellcheck="false" />
                    <div class="examples">
                        <button v-for="e in examples" :key="e.label" type="button" @click="request = e.text">{{ e.label }}</button>
                    </div>
                    <fieldset v-if="jobs.length">
                        <legend>Who works at home?</legend>
                        <label v-for="job in jobs" :key="job.id"><input type="checkbox" role="switch" :checked="job.home" @change="toggle(job.id)" />{{ job.id }}</label>
                    </fieldset>
                    <p v-else class="alone">Nobody’s needed for that, so Claude does it alone. Try words like build, debug, test or document.</p>
                </form>
            </div>

            <div class="printer">
                <Transition name="print">
                    <div :key="printed.id" class="paper"><Receipt :request="printed.request" :jobs="printed.jobs" /></div>
                </Transition>
            </div>
        </header>

        <section class="tape">
            <h2>Claude only pays for the last line</h2>
            <div class="long">
                <ol>
                    <li v-for="([tool, path], i) in steps" :key="i"><span>{{ tool }}</span> {{ path }}</li>
                    <li class="result">Rate limiting works. I added one file and changed one.</li>
                </ol>
                <p class="home">A helper reads files, searches, writes, and checks what it wrote. All of that stays on your computer.</p>
                <p class="sent">This is what Claude gets.</p>
            </div>
        </section>

        <section class="why">
            <h2>Can a small model do the job?</h2>
            <div>
                <p>That’s the other reason I built it. A model small enough for my computer isn’t as smart as Claude. I wanted to find out how far it gets when something smarter plans the work and checks it.</p>
                <p>So Claude stays in charge. It splits up what you asked for, up to four helpers work at the same time, and it looks over everything they bring back.</p>
                <p>I started it in April 2026. You need <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> to run the models, then it’s one command in your project:</p>
                <pre>kew init</pre>
                <a class="code" href="https://github.com/trevorflahardy/kew" target="_blank" rel="noopener">Get Kew on GitHub</a>
            </div>
        </section>
    </article>
</template>

<style scoped>
.kew {
    --ground: #c9cfc4;
    --ink: #1b211a;
    --soft: rgb(27 33 26 / 0.16);
    --side: clamp(1.5rem, 5.8vw, 5.5rem);

    overflow-x: clip;
    background: var(--ground);
    color: var(--ink);
    font-family: "Instrument Sans Variable", system-ui, sans-serif;
    font-size: 1.25rem;
    line-height: 1.45;
}
:global(.dark .kew) { --ground: #232a23; --ink: #e8ecdf; --soft: rgb(232 236 223 / 0.18); }
.kew p { margin: 0; }
h1, h2 { margin: 0; font-family: "Bricolage Grotesque Variable", sans-serif; }
h1 { margin-left: -0.04em; font-size: clamp(6rem, 14.5vw, 13rem); font-weight: 800; letter-spacing: -0.06em; line-height: 0.78; }
h2 { font-size: clamp(2.3rem, 4.4vw, 4.2rem); font-weight: 600; letter-spacing: -0.04em; line-height: 1; text-wrap: balance; }

.counter { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: clamp(2rem, 7vw, 7rem); min-height: 100vh; min-height: 100dvh; padding: 0 clamp(1.5rem, 11vw, 11rem) 0 var(--side); }
.words { display: flex; flex-direction: column; justify-content: flex-end; max-width: 36rem; padding: 6rem 0 2.6rem; }
.words > p { margin-top: clamp(1.4rem, 4vh, 2.4rem); font-size: 1.45rem; line-height: 1.4; }

.order { margin-top: clamp(1.6rem, 5vh, 3.2rem); font-size: 1.05rem; }
.order > label, legend { display: block; padding: 0; font-weight: 500; }
textarea { display: block; width: 100%; margin-top: 0.5rem; padding: 0.7rem 0.9rem; border: 2px solid var(--ink); border-radius: 0.3rem; background: transparent; color: inherit; font: 1.05rem/1.45 "Departure Mono", ui-monospace, monospace; resize: none; }
.examples { display: flex; flex-wrap: wrap; gap: 0 1.4rem; }
.examples button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 0.25em; cursor: pointer; }
fieldset, .alone { min-height: 4.6rem; margin: 0.9rem 0 0; padding: 0; border: 0; }
fieldset label { display: inline-flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; margin-right: 1.5rem; cursor: pointer; }
input { position: relative; flex: none; width: 2.7rem; height: 1.55rem; margin: 0; border: 2px solid var(--ink); border-radius: 1rem; appearance: none; background: transparent; cursor: pointer; }
input::after { content: ""; position: absolute; top: 0.19rem; left: 0.22rem; width: 0.92rem; height: 0.92rem; border-radius: 50%; background: var(--ink); transition: transform 160ms ease; }
input:checked { background: var(--ink); }
input:checked::after { background: var(--ground); transform: translateX(1.1rem); }
:is(a, button, input, textarea):focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }

/* The paper feeds in from the top of the screen, a line at a time. */
.printer { position: relative; width: 21.5em; font-size: clamp(0.85rem, min(1.45vw, 2.3vh), 1.35rem); }
.paper { position: absolute; top: -1.4em; right: 0; transform: rotate(1.6deg); transform-origin: 50% 0; filter: drop-shadow(0 0.15em 0.12em rgb(20 26 18 / 0.25)) drop-shadow(-1.3em 1.9em 1.6em rgb(20 26 18 / 0.3)); }
.print-enter-active { transition: transform 1.5s steps(24, end); }
.print-enter-from { transform: translateY(-100%); }
.print-leave-active { transition: transform 620ms cubic-bezier(0.5, 0, 0.9, 0.5), opacity 200ms 420ms; }
.print-leave-to { opacity: 0; transform: translate(-3em, 70vh) rotate(-9deg); }

.tape { display: grid; grid-template-columns: 1fr 1.35fr; gap: 3rem 5rem; padding: clamp(5rem, 14vh, 9rem) var(--side); border-top: 2px solid var(--soft); }
.long { display: grid; grid-template-columns: minmax(0, 25rem) 1fr; gap: 0 2rem; }
ol { grid-row: 1 / 3; margin: 0; padding: 0; list-style: none; background: #f8f7f2; color: #2a2a2d; font: 1.02rem/1.5 "Departure Mono", ui-monospace, monospace; box-shadow: -1.2rem 1.8rem 2.6rem rgb(20 26 18 / 0.2); }
li { padding: 0.62rem 1.3rem; }
li span { display: inline-block; width: 7.2rem; color: #5b5b5e; }
.result { padding-block: 1.3rem; border-top: 0.15rem dashed rgb(42 42 45 / 0.5); background: #ffd98a; }
.home { align-self: center; max-width: 17rem; }
.sent { align-self: end; padding-bottom: 1.8rem; }

.why { display: grid; grid-template-columns: 1fr 1.35fr; gap: 2rem 5rem; padding: clamp(5rem, 14vh, 9rem) var(--side); border-top: 2px solid var(--soft); }
.why div { max-width: 36rem; }
.why p + p { margin-top: 1.2rem; }
.why a { color: inherit; text-decoration: underline; text-underline-offset: 0.2em; }
pre { margin: 1.1rem 0 1.6rem; font: 2rem/1.2 "Departure Mono", ui-monospace, monospace; }
.why .code { font-weight: 600; }

@media (max-width: 900px) {
    .counter { grid-template-columns: 1fr; gap: 2.5rem; padding: 0 var(--side) 5rem; }
    .words { padding: 5.5rem 0 0; }
    .words > p { font-size: 1.25rem; }
    .printer { justify-self: center; width: 21.5em; min-height: 47em; overflow: clip; overflow-clip-margin: 3rem; font-size: min(4.05vw, 1.2rem); }
    .paper { top: 0; }
    .tape, .why { grid-template-columns: 1fr; gap: 2rem; }
    .long { grid-template-columns: 1fr; gap: 1.4rem; }
    ol { grid-row: auto; font-size: min(3.6vw, 1rem); }
    li { padding-inline: 1rem; }
    .home { max-width: none; order: -1; }
    .sent { padding: 0; }
}
@media (prefers-reduced-motion: reduce) { .print-enter-active, .print-leave-active, input::after { transition: none; } }
</style>
