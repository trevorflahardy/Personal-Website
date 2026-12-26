<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import AgentFace from './AgentFace.vue';
import { requests, splitRequest } from './kew-agents';
import { createSim, WORKERS, type Task } from './kew-sim';

const { isDark } = useTheme();
const root = useTemplateRef<HTMLElement>('root');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const head = useTemplateRef<HTMLElement>('head');
const desk = useTemplateRef<HTMLElement>('desk');

const request = ref(requests[0].text);
const tasks = shallowRef<Task[]>([]);
const finished = ref(false);
const sim = createSim(() => {
    tasks.value = sim.tasks.map((t) => ({ ...t }));
    finished.value = sim.finished;
    scene.value?.invalidate();
});

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const [{ createWorkshop }] = await Promise.all([import('./workshop-scene'), document.fonts.load('800 40px "Grandstander Variable"')]);
    return createWorkshop(el, sim, reducedMotion);
});

const plan = computed(() => splitRequest(request.value));
const toolCalls = computed(() => tasks.value.reduce((n, t) => n + t.steps.length, 0));
const waiting = computed(() => tasks.value.filter((t) => t.state === 'pending').length);

const headline = computed(() => {
    const n = tasks.value.length;
    if (!n) return '';
    if (finished.value) return `${n === 1 ? 'One result' : `${n} results`} back with Claude. The ${toolCalls.value} tool calls behind ${n === 1 ? 'it' : 'them'} never left the workshop.`;
    if (n > WORKERS && waiting.value) return `${n} tasks, ${WORKERS} workers. The rest wait in line.`;
    return `Split into ${n === 1 ? 'one task' : `${n} tasks`}.`;
});
const words = { pending: 'waiting', assigned: 'on its way', running: 'working', done: 'done' };

function send() {
    if (!plan.value.length) return;
    sim.send(request.value);
    // On a phone the workshop sits above the form, so bring it back into view.
    const small = window.matchMedia('(max-width: 47rem)').matches;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (small) document.querySelector('#main-content')?.scrollTo({ top: (head.value?.offsetHeight ?? 0) * 0.8, behavior: still ? 'auto' : 'smooth' });
}
const pick = (text: string) => { request.value = text; send(); };
defineExpose({ pick });

const crew = computed(() => Array.from({ length: WORKERS }, (_, i) => tasks.value.find((t) => t.worker === i && t.state === 'running') ?? null));

// The clock. It stops when the page is hidden.
let raf = 0;
let slow = 0;
let last = 0;
const measure = () => { if (head.value && desk.value) scene.value?.setInsets(head.value.offsetHeight, desk.value.offsetHeight); };
const observer = new ResizeObserver(measure);
onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) slow = window.setInterval(() => sim.tick(0.2), 200);
    else {
        const loop = (t: number) => { sim.tick(Math.min(0.05, (t - last) / 1000)); last = t; raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);
    }
    [root, head, desk].forEach((r) => r.value && observer.observe(r.value));
});
onBeforeUnmount(() => { cancelAnimationFrame(raf); clearInterval(slow); observer.disconnect(); });

watch(scene, (s) => { if (!s) return; s.setNight(isDark.value); measure(); });
watch(isDark, (d) => scene.value?.setNight(d));
</script>

<template>
    <section ref="root" class="workshop">
        <canvas v-show="!failed" ref="canvas" class="scene" :class="{ ready: scene }" aria-hidden="true" />

        <header ref="head" class="head">
            <h1>Kew</h1>
            <p>Claude plans the work. Models on your own computer do it, four at a time.</p>
        </header>

        <div v-if="failed" class="bench" aria-hidden="true">
            <div v-for="(t, i) in crew" :key="i">
                <span class="says" :class="{ quiet: !t }">{{ t ? t.steps[t.step] : '…' }}</span>
                <AgentFace :agent="t?.agent" :asleep="!t" />
            </div>
        </div>

        <div ref="desk" class="desk">
            <form class="bubble" @submit.prevent="send">
                <label for="kew-request">What should Claude get done?</label>
                <div class="ask">
                    <textarea id="kew-request" v-model="request" rows="2" maxlength="240" @keydown.enter.exact.prevent="send" />
                    <button type="submit" class="go" :disabled="!plan.length">Send it</button>
                </div>
                <div class="ideas" role="group" aria-label="Ready-made requests">
                    <button v-for="r in requests" :key="r.label" type="button" @click="pick(r.text)">{{ r.label }}</button>
                </div>
            </form>

            <div class="board">
                <p v-if="!tasks.length">This is a cartoon, so no model is running. Send a request to see how kew splits it up.</p>
                <template v-else>
                    <p class="headline" aria-live="polite">{{ headline }}</p>
                    <ul>
                        <li v-for="t in tasks" :key="t.id" :class="t.state">
                            <AgentFace :agent="t.agent" />
                            <span><strong>{{ t.agent ?? 'no agent' }}</strong> {{ t.state === 'running' ? t.steps[t.step] : words[t.state] }}</span>
                        </li>
                    </ul>
                </template>
            </div>
        </div>
    </section>
</template>

<style scoped>
.workshop { position: relative; height: 100vh; height: 100dvh; min-height: 42rem; overflow: hidden; background: linear-gradient(var(--wall) 42%, var(--floor) 42%); }
.scene { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 400ms ease; }
.scene.ready { opacity: 1; }

.head { position: absolute; top: 0; left: 0; right: 0; padding: 5rem clamp(1.25rem, 4vw, 3.5rem) 0; display: flex; align-items: center; gap: 1.75rem; pointer-events: none; color: var(--on-wall); }
h1 { font-size: clamp(5rem, 9.5vw, 9rem); font-weight: 900; line-height: 0.78; letter-spacing: -0.05em; }
.head p { max-width: 21rem; font-size: 1.3rem; font-weight: 500; line-height: 1.3; }

.desk { position: absolute; bottom: 0; left: 0; right: 0; padding: 0 clamp(1.25rem, 4vw, 3.5rem) 1.5rem; display: grid; grid-template-columns: 1.15fr 1fr; gap: clamp(1.5rem, 3vw, 3rem); align-items: end; }

.bubble { position: relative; padding: 1rem 1.25rem; background: #fff; color: var(--ink); border: 4px solid var(--ink); border-radius: 1.75rem; }
/* The tail points up at Claude. */
.bubble::before { content: ""; position: absolute; left: 3.25rem; top: -1.7rem; width: 2.2rem; height: 1.8rem; background: var(--ink); clip-path: polygon(12% 0, 100% 100%, 0 100%); }
.bubble::after { content: ""; position: absolute; left: 3.5rem; top: -1.05rem; width: 1.55rem; height: 1.3rem; background: #fff; clip-path: polygon(9% 0, 100% 100%, 0 100%); }
label { font-weight: 500; }
.ask { display: flex; gap: 1rem; align-items: center; margin-top: 0.35rem; }
textarea { field-sizing: content; max-height: 4.2lh; flex: 1; min-width: 0; resize: none; border: 0; padding: 0.2rem 0.3rem; margin-left: -0.3rem; border-radius: 0.5rem; background: transparent; color: inherit; font: inherit; font-size: 1.2rem; font-weight: 500; line-height: 1.3; }
.go { flex: none; min-height: 3.5rem; padding: 0 1.4rem; background: #ff4f58; color: var(--ink); border: 4px solid var(--ink); border-radius: 1.1rem; font-size: 1.25rem; font-weight: 500; box-shadow: 0 5px 0 var(--ink); cursor: pointer; transition: transform 90ms ease-out, box-shadow 90ms ease-out; }
.go:active { transform: translateY(5px); box-shadow: 0 0 0 var(--ink); }
.go:disabled { background: #d9d4e4; cursor: not-allowed; }
.ideas { display: flex; flex-wrap: wrap; column-gap: 1.4rem; }
.ideas button { min-height: 2.75rem; font-weight: 500; text-decoration: underline wavy; text-decoration-color: #ff4f58; text-decoration-thickness: 2px; text-underline-offset: 0.3em; cursor: pointer; }
@media (hover: hover) { .ideas button:hover { color: #c3202b; } }

.board { color: #fff; font-weight: 500; min-height: 9.5rem; display: flex; flex-direction: column; justify-content: end; }
.board > p { font-size: 1.2rem; line-height: 1.3; max-width: 30rem; }
ul { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0.35rem 1.25rem; }
li { display: grid; grid-template-columns: 2.2rem 1fr; gap: 0.6rem; align-items: center; line-height: 1.15; }
li.done { opacity: 0.85; }
li strong { font-weight: 600; }

.bench { position: absolute; left: 50%; top: 40%; translate: -50% -50%; width: min(46rem, 88vw); display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem; text-align: center; }
.says { display: inline-block; margin-bottom: 0.8rem; padding: 0.2rem 0.7rem; background: #fff; color: var(--ink); border: 3px solid var(--ink); border-radius: 0.9rem; font-weight: 500; }
.says.quiet { visibility: hidden; }

@media (max-width: 47rem) {
    .workshop { height: auto; min-height: 0; background: var(--floor); display: flex; flex-direction: column; }
    .scene { height: 100%; }
    .head, .desk { position: relative; }
    .head { display: block; padding-top: 4.75rem; }
    .head p { margin-top: 1.1rem; font-size: 1.15rem; }
    .desk { margin-top: 62vh; grid-template-columns: 1fr; padding-bottom: 2.5rem; }
    .bubble { padding: 0.9rem 1rem; }
    .ask { gap: 0.6rem; }
    textarea { font-size: 1.05rem; }
    .go { padding: 0 0.9rem; font-size: 1.1rem; }
    .board { justify-content: start; min-height: 13rem; }
    .bench { top: 24rem; grid-template-columns: 1fr 1fr; width: 16rem; }
    ul { gap: 0.6rem 0.75rem; }
}
@media (prefers-reduced-motion: reduce) { .scene, .go { transition: none; } }
</style>
