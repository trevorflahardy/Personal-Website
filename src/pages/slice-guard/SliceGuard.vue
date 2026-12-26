<script setup lang="ts">
import '@fontsource-variable/onest';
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
                <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
                <FlatBenchy v-if="failed" :share="printed" aria-hidden="true" />
            </div>

            <div class="chapters">
                <section class="chapter">
                    <div class="copy">
                        <h1>Slice Guard</h1>
                        <p class="lead">I worked in a university lab with 12 3D printers and a lot of students who wanted to use them. I built Slice Guard so students can send in what they want printed, and staff can see all of it in one place.</p>
                        <p>Scroll, and this printer makes a boat.</p>
                        <p class="caption">{{ caption }}</p>
                    </div>
                </section>

                <section class="chapter long">
                    <div class="copy">
                        <h2>A print file already knows the answers</h2>
                        <p>How long will it take? How much plastic does it need? In a shared lab, those decide whether you can print it today. Both are buried in the file a student sends.</p>
                        <p>So I wrote a parser that opens the file and reads them out. This boat is the real file I test it with: 35 minutes and 9.5 grams. The nozzle is following its actual path, line by line. It works in my tests, and connecting it to uploads is next.</p>
                        <p class="caption">{{ caption }}</p>
                    </div>
                </section>

                <section class="chapter">
                    <div class="copy">
                        <h2>Your turn to run the lab</h2>
                        <p>A preview with made-up requests. I’m still building approvals into the app.</p>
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
                <p>Approving and denying, which you just tried. For now a request in the app is open or closed.</p>
                <p>The 3MF parser works in the tests and isn’t connected to uploads yet. A G-code parser, limits and usage statistics come after that.</p>
            </div>
            <p class="credit"><a href="https://github.com/trevorflahardy/slice-guard" target="_blank" rel="noopener">See the code on GitHub</a> The boat is 3DBenchy, the model people use to test a printer.</p>
        </section>
    </article>
</template>

<style scoped>
.slice {
    --wall: #dfe1e3;
    --floor: #c3c7ca;
    --card: #fff;
    --line: #c9cdd1;
    --text: #17191c;
    --mute: #4d545b;
    --go: #147a3d;

    background: linear-gradient(var(--wall) 55%, var(--floor));
    color: var(--text);
    font-family: "Onest Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    font-weight: 400;
    line-height: 1.5;
}
:global(html.dark .slice) {
    --wall: #24272b;
    --floor: #15171a;
    --card: #2d3136;
    --line: #454b52;
    --text: #f1f2f3;
    --mute: #b2b8be;
}

:where(.slice) :where(h1, h2, p) { margin: 0; }
h1, h2 { font-weight: 500; line-height: 1.06; letter-spacing: -0.03em; text-wrap: balance; }
h1 { font-size: clamp(3.4rem, 6.4vw, 7rem); font-weight: 700; line-height: 0.95; letter-spacing: -0.045em; }
h2 { font-size: clamp(2rem, 3.1vw, 3.1rem); }
.slice :focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }

.journey { display: grid; }
.stage, .chapters { grid-area: 1 / 1; min-width: 0; }
.stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden; }
canvas { position: relative; display: block; width: 100%; height: 100%; touch-action: pan-y; cursor: grab; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }

.chapters { position: relative; pointer-events: none; }
.chapter { display: flex; align-items: center; justify-content: flex-end; min-height: 100vh; min-height: 100dvh; padding: 4rem 6vw; margin-bottom: 40vh; }
.chapter.long { margin-bottom: 110vh; }
.chapter:last-child { margin-bottom: 0; }
.copy { width: min(28rem, 40vw); pointer-events: auto; }
.copy > * + * { margin-top: 1.1rem; }
.lead { font-size: 1.3rem; line-height: 1.42; }
h1 + .lead { margin-top: 1.8rem; }
.caption { padding-top: 0.9rem; border-top: 1px solid color-mix(in srgb, var(--text) 25%, transparent); color: var(--mute); font-size: 1rem; font-variant-numeric: tabular-nums; }

.facts {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3rem 6vw;
    padding: clamp(5rem, 13vh, 9rem) 6vw;
    background: var(--card);
    color: var(--text);
}
.facts h2 { font-size: clamp(1.7rem, 2.4vw, 2.3rem); }
.facts p { max-width: 34rem; margin-top: 1.1rem; }
.facts .credit { grid-column: 1 / -1; max-width: none; margin: 0; font-size: 1.05rem; }
.credit a { margin-right: 1.5rem; font-weight: 500; text-decoration: underline; text-underline-offset: 0.2em; }

@media (max-aspect-ratio: 95/100) {
    .slice { font-size: 1.05rem; line-height: 1.42; }
    .chapter { align-items: flex-end; justify-content: flex-start; padding: 48vh 1.25rem 1.75rem; }
    .copy { width: 100%; max-width: 34rem; }
    .copy > * + *, h1 + .lead { margin-top: 0.85rem; }
    h1 { font-size: 15vw; }
    h2 { font-size: 1.9rem; }
    .lead { font-size: 1.1rem; }
    .chapter:last-child { padding: 0; }
    .chapter:last-child .copy { max-width: none; padding: 1.4rem 1.25rem 1.5rem; border-radius: 1rem 1rem 0 0; background: var(--wall); }
    .facts { grid-template-columns: 1fr; padding-inline: 1.25rem; }
}
@media (prefers-reduced-motion: reduce) { canvas { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    @media (max-aspect-ratio: 95/100) { .chapter:not(:last-child) .copy > * { animation: clear-stage linear both; animation-timeline: view(block 50% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
