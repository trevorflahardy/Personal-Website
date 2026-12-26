<script setup lang="ts">
import '@fontsource-variable/archivo/wdth.css';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import CourtBackdrop from './CourtBackdrop.vue';
import FlatPocket from './FlatPocket.vue';
import { colours, type Colour } from './pocket-content';

useLenis();
const { isDark } = useTheme();

const journey = useTemplateRef<HTMLElement>('journey');
const second = useTemplateRef<HTMLElement>('second');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');

const near = ref(0); // 0 at the top, 1 once the close-up fills the screen
const loaded = ref(3);
const clipped = ref(true);
const colour = ref<Colour>(colours[0]);

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createPocketScene } = await import('./pocket-scene');
    return createPocketScene(el, { reducedMotion, surface: journey.value!, onBalls: (n) => { loaded.value = n; } });
});

const load = () => { if (scene.value) scene.value.load(); else loaded.value = Math.min(3, loaded.value + 1); };
const release = () => { if (scene.value) scene.value.release(); else loaded.value = Math.max(0, loaded.value - 1); };

const status = computed(() => {
    const count = ['It’s empty', 'One ball in', 'Two balls in', 'Three balls in, and that’s full'][loaded.value];
    return `${count}. ${clipped.value ? 'Clipped to the strap.' : 'Off the strap, so you can turn it all the way round.'}`;
});

watch(clipped, (on) => scene.value?.setClipped(on));
watch(colour, (c) => scene.value?.setColour(c.hex));
watch([isDark, scene], () => scene.value?.setNight(isDark.value));

let scroller: HTMLElement | null = null;
const onScroll = () => {
    if (!second.value || !scroller) return;
    const h = scroller.clientHeight;
    near.value = Math.min(1, Math.max(0, 1 - second.value.getBoundingClientRect().top / h));
    scene.value?.setChapter(near.value);
};
watch(scene, (s) => { if (s) { s.setColour(colour.value.hex); onScroll(); } });
onMounted(() => {
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll));
</script>

<template>
    <article class="pickle">
        <div ref="journey" class="journey">
            <div class="layer back">
                <CourtBackdrop />
                <div class="veil" :style="{ opacity: near * 0.62 }" />
            </div>

            <div class="chapters">
                <section class="hero">
                    <h1><span>Pickle</span> <span>Pockets</span></h1>
                    <p class="lead">A 3D-printed holder that clips three pickleballs to the outside of your bag. I designed it, I print it and I sell it.</p>
                    <div class="controls">
                        <p id="pocket-try" class="hint">Drag to swing it. Tap a ball to pull it out.</p>
                        <div class="buttons" role="group" aria-labelledby="pocket-try">
                            <button type="button" :disabled="loaded === 0" @click="release">Take a ball</button>
                            <button type="button" :disabled="loaded === 3" @click="load">Put one back</button>
                            <button type="button" @click="clipped = !clipped">{{ clipped ? 'Unclip it' : 'Clip it on' }}</button>
                        </div>
                        <p class="status" aria-live="polite">{{ status }}</p>
                    </div>
                </section>

                <section ref="second" class="closer">
                    <div class="copy">
                        <h2>Printed to give a little</h2>
                        <p>The holder is PETG, a plastic that flexes before it breaks. That matters for something you push a ball into and pull a ball out of all day.</p>
                        <p>It comes in seven colours.</p>
                        <div class="swatches" role="group" aria-label="Holder colour">
                            <button v-for="c in colours" :key="c.name" type="button" :aria-pressed="colour === c" :aria-label="c.name" :title="c.name" :style="{ '--c': c.hex }" @click="colour = c" />
                        </div>
                        <p class="status" aria-live="polite">{{ colour.name }}</p>
                        <p class="fine">The 3D model here was made for this page. It isn’t the file I print.</p>
                    </div>
                </section>
            </div>

            <div class="layer front">
                <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
                <FlatPocket v-if="failed" :loaded="loaded" :clipped="clipped" :colour="colour.hex" />
            </div>
        </div>

        <section class="business">
            <h2>Then came the rest of the business</h2>
            <div class="story">
                <p>I started Pickle Pockets in August 2025 and took the holder from a first prototype to a product people can buy.</p>
                <p>The shop runs on Shopify. I set up the storefront, the search listings and automatic fulfilment, and I run the ads on Instagram and Meta.</p>
                <p>Local pickleball clubs and shops stock it too. What players tell them, and me, goes into the next version.</p>
            </div>
            <a href="https://picklepockets.shop" target="_blank" rel="noopener">Visit picklepockets.shop</a>
        </section>
    </article>
</template>

<style scoped>
.pickle {
    --sky: #cfe6f7;
    --trees: #467a52;
    --apron: #3b8a63;
    --play: #2467ab;
    --line: #f6fbff;
    --lamps: 0;
    --night: #0d2f55;
    --ball: #d9ef2b;

    background: var(--play);
    color: #fff;
    font-family: "Archivo Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    line-height: 1.5;
}
:global(html.dark .pickle) {
    --sky: #0b1626;
    --trees: #10231f;
    --apron: #14402f;
    --play: #123a68;
    --line: #a9c3dc;
    --lamps: 1;
}

:where(.pickle) :where(h1, h2, p) { margin: 0; }
h1, h2 { font-stretch: 125%; font-weight: 500; letter-spacing: -0.035em; line-height: 0.95; text-wrap: balance; }
h1 { font-weight: 800; }
h2 { font-size: clamp(2rem, 3.6vw, 3.5rem); }
.pickle :focus-visible { outline: 3px solid #fff; outline-offset: 3px; }

.journey { display: grid; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.layer, .chapters { grid-area: 1 / 1; min-width: 0; }
.layer { position: sticky; top: 0; height: 100vh; height: 100dvh; pointer-events: none; }
.chapters { position: relative; }

.veil { position: absolute; inset: 0; background: var(--night); }

canvas { display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }

.hero {
    display: grid;
    grid-template: 1fr auto / 1fr 1fr;
    align-items: end;
    gap: 2rem 30vw;
    height: 100vh;
    height: 100dvh;
    min-height: 36rem;
    padding: 5rem 3vw 2.5rem;
}
h1 {
    grid-column: 1 / -1;
    align-self: center;
    display: flex;
    justify-content: space-between;
    font-size: 6.4vw;
    text-shadow: 0 0.02em 0.3em rgb(8 40 70 / 0.28);
}
.lead { font-size: clamp(1.15rem, 1.45vw, 1.5rem); line-height: 1.4; max-width: 25rem; }
.controls { justify-self: end; width: 100%; max-width: 25rem; }
.controls > * + * { margin-top: 0.75rem; }
.hint, .status { font-size: 1rem; }

.buttons { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.buttons button, .business a {
    min-height: 2.9rem;
    padding: 0 1.1rem;
    border-radius: 99rem;
    background: #fff;
    color: var(--night);
    font-weight: 500;
    font-size: 1rem;
    cursor: pointer;
    transition: transform 120ms ease-out, background-color 160ms ease-out, opacity 160ms ease-out;
}
.buttons button:active { transform: scale(0.96); }
.buttons button:disabled { opacity: 0.45; cursor: default; }
@media (hover: hover) { .buttons button:enabled:hover, .business a:hover { background: var(--ball); } }

.closer { display: flex; align-items: center; justify-content: flex-end; min-height: 100vh; min-height: 100dvh; margin-top: 30vh; padding: 5rem 6vw; }
.copy { width: min(27rem, 40vw); }
.copy > * + * { margin-top: 1.1rem; }
.swatches { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.swatches button {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 0 1px rgb(255 255 255 / 0.35);
    cursor: pointer;
    transition: transform 140ms ease-out, box-shadow 140ms ease-out;
}
.swatches button[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--play), 0 0 0 6px #fff; }
.swatches button:active { transform: scale(0.92); }
.fine { font-size: 0.95rem; opacity: 0.85; }

.business { position: relative; padding: clamp(5rem, 12vh, 9rem) 6vw; background: var(--night); }
.business h2 { max-width: 15em; }
.story { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5rem; margin: 3rem 0; max-width: 76rem; }
.business a { display: inline-flex; align-items: center; }

@media (max-aspect-ratio: 95/100) {
    .hero { grid-template: 1fr auto auto / 1fr; gap: 1rem; padding: 4.6rem 1.25rem 1.5rem; }
    h1 { flex-direction: column; font-size: 15vw; align-self: end; }
    .buttons button { padding: 0 0.85rem; font-size: 0.95rem; }
    .swatches { gap: 0.5rem; }
    .swatches button { width: 2.5rem; height: 2.5rem; }
    .lead { grid-row: 2; align-self: end; font-size: 1.05rem; }
    .controls { grid-row: 3; justify-self: start; max-width: none; }
    .hint { display: none; }
    .closer { align-items: flex-end; padding: 50vh 1.25rem 2.5rem; margin-top: 15vh; }
    .copy { width: 100%; }
    .copy > * + * { margin-top: 0.8rem; }
    .story { grid-template-columns: 1fr; gap: 1.25rem; }
}
@media (prefers-reduced-motion: reduce) { canvas, .buttons button, .swatches button { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    .lead, .controls { animation: clear-stage linear both; animation-timeline: view(block 45% 0px); animation-range: exit 0% exit 80%; }
    @media (max-aspect-ratio: 95/100) { .lead, .controls, h1 { animation: clear-stage linear both; animation-timeline: view(block 48% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
