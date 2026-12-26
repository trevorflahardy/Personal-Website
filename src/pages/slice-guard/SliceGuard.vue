<script setup lang="ts">
import '@fontsource-variable/baloo-2';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useScene } from '@/composables/useScene';
import FlatBenchy from './FlatBenchy.vue';
import RequestQueue from './RequestQueue.vue';

useLenis();

const LAYERS = 240;
const MINUTES = 35;

const journey = useTemplateRef<HTMLElement>('journey');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const layer = ref(1);
const printed = ref(0);

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createPrinterScene } = await import('./printer-scene');
    return createPrinterScene(el, { reducedMotion, onLayer: (n) => { layer.value = n; } });
});

const caption = computed(() => (layer.value >= LAYERS
    ? `All ${LAYERS} layers, ${MINUTES} minutes on a real printer`
    : `Layer ${layer.value} of ${LAYERS}, about ${Math.max(1, Math.round((layer.value / LAYERS) * MINUTES))} min in`));

let scroller: HTMLElement | null = null;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const onScroll = () => {
    if (!journey.value || !scroller) return;
    const h = scroller.clientHeight;
    const [, file, queue] = [...journey.value.querySelectorAll('.chapter')].map((c) => c.getBoundingClientRect().top / h);
    // The boat starts a few layers in and is finished as the queue arrives.
    printed.value = 0.1 + 0.9 * clamp(-journey.value.getBoundingClientRect().top / h / (queue - journey.value.getBoundingClientRect().top / h - 0.55));
    if (failed.value) layer.value = Math.max(1, Math.round(printed.value * LAYERS));
    scene.value?.setScroll(clamp(1 - file) + clamp((1 - queue) / 0.9), printed.value);
};
watch([scene, failed], onScroll);
onMounted(() => {
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
});
onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll));
</script>

<template>
    <article class="slice">
        <div ref="journey" class="journey">
            <div class="stage">
                <div class="spot" />
                <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
                <FlatBenchy v-if="failed" :share="printed" aria-hidden="true" />
            </div>

            <div class="chapters">
                <section class="chapter">
                    <div class="copy">
                        <h1>Slice Guard</h1>
                        <p class="lead">Students send their 3D prints. Lab staff keep the printers busy with the right ones. I built it for the university lab I worked in, which has 12 printers.</p>
                        <p>Scroll to print the boat.</p>
                        <p class="caption">{{ caption }}</p>
                    </div>
                </section>

                <section class="chapter long">
                    <div class="copy">
                        <h2>That boat is a real file</h2>
                        <p>It’s the sliced 3MF that Slice Guard’s tests run on. Every line the nozzle draws here comes from its <span class="nowrap">G-code</span>.</p>
                        <p>The parser unpacks a file like this and reads what staff would otherwise look up by hand. This one takes 35 minutes and 9.5 grams of plastic.</p>
                        <p class="caption">{{ caption }}</p>
                    </div>
                </section>

                <section class="chapter">
                    <div class="copy">
                        <h2>Now clear the queue</h2>
                        <RequestQueue @print="(job) => scene?.print(job)" />
                    </div>
                </section>
            </div>
        </div>

        <section class="facts">
            <div>
                <h2>What works today</h2>
                <p>Labs sign in, invite people and give them roles. Students send a request with a file and a description. Staff tag it, close it or reopen it, and talk in channels that update live.</p>
                <p>The front end is Vue 3. The back end runs on Bun with PostgreSQL and WebSockets, and has a test suite on both sides.</p>
            </div>
            <div>
                <h2>What’s still on the list</h2>
                <p>Approving and denying is planned, so the queue above is a demo with made-up requests. In the app, a request is open or closed.</p>
                <p>The 3MF parser works in the tests and isn’t connected to uploads yet. A G-code parser, limits and usage statistics come after that.</p>
            </div>
            <p class="credit">The boat is 3DBenchy, the model people use to test a printer.</p>
        </section>
    </article>
</template>

<style scoped>
.slice {
    --ink: #23123f;
    --wall: #ff9d86;
    --spot: #ffc5a6;
    --card: #fff7ec;
    --floor: #6fe0b4;
    --text: #23123f;

    background: var(--wall);
    color: var(--text);
    font-family: "Baloo 2 Variable", system-ui, sans-serif;
    font-size: 1.2rem;
    font-weight: 400;
    line-height: 1.4;
}
:global(html.dark .slice) {
    --wall: #2b1a5a;
    --spot: #47308c;
    --text: #fff3e4;
    --floor: #17594d;
}

:where(.slice) :where(h1, h2, p) { margin: 0; }
h1, h2 { font-weight: 600; line-height: 0.92; letter-spacing: -0.02em; text-wrap: balance; }
h1 { font-weight: 800; }
h1 { font-size: clamp(5rem, 11vw, 11rem); line-height: 0.76; margin-left: -0.04em; }
h2 { font-size: clamp(2.4rem, 4.2vw, 4rem); }
.slice :focus-visible { outline: 4px solid var(--text); outline-offset: 3px; }

.journey { display: grid; }
.stage, .chapters { grid-area: 1 / 1; min-width: 0; }
.stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden; }
.spot {
    position: absolute;
    top: 50%;
    left: 30%;
    width: max(46vw, 92vh);
    aspect-ratio: 1;
    translate: -50% -50%;
    border-radius: 50%;
    background: var(--spot);
}
canvas { position: relative; display: block; width: 100%; height: 100%; touch-action: pan-y; cursor: grab; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }

.chapters { position: relative; pointer-events: none; }
.chapter { display: flex; align-items: center; justify-content: flex-end; min-height: 100vh; min-height: 100dvh; padding: 4rem 6vw; margin-bottom: 40vh; }
.chapter.long { margin-bottom: 110vh; }
.chapter:last-child { margin-bottom: 0; }
.copy { width: min(28rem, 40vw); pointer-events: auto; }
.copy > * + * { margin-top: 1.1rem; }
.lead { font-size: 1.4rem; line-height: 1.3; }
h1 + .lead { margin-top: 2.4rem; }
.nowrap { white-space: nowrap; }
.caption {
    display: inline-block;
    padding: 0.35rem 1rem 0.25rem;
    border: 3px solid var(--ink);
    border-radius: 1rem;
    background: #ffe07a;
    color: var(--ink);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
}

.facts {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3rem 6vw;
    padding: clamp(5rem, 13vh, 9rem) 6vw;
    background: var(--floor);
    color: var(--text);
}
.facts h2 { font-size: clamp(2rem, 3.2vw, 3rem); }
.facts p { max-width: 34rem; margin-top: 1.1rem; }
.facts .credit { grid-column: 1 / -1; margin: 0; font-size: 1.05rem; }

@media (max-aspect-ratio: 95/100) {
    .slice { font-size: 1.1rem; line-height: 1.32; }
    .spot { left: 50%; top: 27%; width: 50vh; }
    .chapter { align-items: flex-end; justify-content: flex-start; padding: 48vh 1.25rem 1.75rem; }
    .copy { width: 100%; max-width: 34rem; }
    .copy > * + *, h1 + .lead { margin-top: 0.85rem; }
    h1 { font-size: 20vw; }
    h2 { font-size: 2.3rem; }
    .lead { font-size: 1.2rem; }
    .chapter:last-child { padding-top: 40vh; }
    .facts { grid-template-columns: 1fr; padding-inline: 1.25rem; }
}
@media (prefers-reduced-motion: reduce) { canvas { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    @media (max-aspect-ratio: 95/100) { .chapter:not(:last-child) .copy > * { animation: clear-stage linear both; animation-timeline: view(block 50% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
