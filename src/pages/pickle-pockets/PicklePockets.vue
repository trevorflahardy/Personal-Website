<script setup lang="ts">
import '@fontsource-variable/archivo/wdth.css';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useFilm } from './useFilm';
import { useTurntable } from './useTurntable';

useLenis();

const reel = useTemplateRef<HTMLElement>('reel');
const film = useTemplateRef<HTMLCanvasElement>('film');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const swinger = useTemplateRef<HTMLElement>('swinger');

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const near = ref(0); // 0 at the top, 1 once the film has taken over from the holder you can turn
const played = ref(0); // how far through the film
const facing = computed(() => -0.25 + near.value * 1.25);
const colors = [
    { id: 'white', label: 'White', swatch: '#f1f0ec' },
    { id: 'pink', label: 'Pink', swatch: '#e59ab4' },
    { id: 'gray', label: 'Gray', swatch: '#8b929b' },
    { id: 'black', label: 'Black', swatch: '#1b1c20' },
    { id: 'blue', label: 'Blue', swatch: '#1c62c9' },
    { id: 'green', label: 'Green', swatch: '#4fae72' },
];
const color = ref('white');
const { turn, ready, onDown, onMove, onUp } = useTurntable({ canvas, swinger, color, facing });

// The slider shows where the holder faces, scroll included.
const angle = computed({
    get: () => Math.round((facing.value + turn.value) * 36),
    set: (deg: number) => { turn.value = deg / 36 - facing.value; },
});

// Scroll share against film share: it lingers wherever there's something to read.
const PACE = [[0, 0], [0.08, 0.014], [0.23, 0.18], [0.35, 0.21], [0.43, 0.325], [0.59, 0.415], [0.95, 1], [1, 1]] as const;
// With reduced motion the film is four stills instead.
const STILLS = [[0.12, 0], [0.4, 0.19], [0.72, 0.36], [1.01, 0.96]] as const;
const calm = ref(false);
const reelTime = computed(() => {
    const p = played.value;
    if (calm.value) return STILLS.find(([until]) => p < until)![1];
    const i = Math.max(1, PACE.findIndex(([at]) => at >= p));
    const [[a, from], [b, to]] = [PACE[i - 1], PACE[i]];
    return from + ((to - from) * (p - a)) / (b - a);
});
const { started } = useFilm(film, reelTime, computed(() => near.value > 0));

// When each caption is on screen, as a share of the film.
const beats = [[-0.1, 0.08], [0.22, 0.35], [0.42, 0.59], [0.92, 1.1]] as const;
const FADE = 0.025;
const shown = (i: number) => {
    const [from, to] = beats[i];
    const arrived = clamp((near.value - 0.94) / 0.06);
    return arrived * clamp(Math.min((played.value - from) / FADE + 1, (to - played.value) / FADE + 1));
};
let scroller: HTMLElement | null = null;
const onScroll = () => {
    if (!reel.value || !scroller) return;
    const h = scroller.clientHeight;
    const { top, height } = reel.value.getBoundingClientRect();
    near.value = clamp(1 - top / h);
    played.value = clamp(-top / (height - h));
};
onMounted(() => {
    calm.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller = document.querySelector('#main-content');
    scroller?.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll));
</script>

<template>
    <article class="pickle">
        <div class="journey">
            <div class="layer back">
                <picture>
                    <source media="(max-aspect-ratio: 95/100)" srcset="/pickle-pockets/court-tall.webp" />
                    <img src="/pickle-pockets/court.webp" alt="" fetchpriority="high" />
                </picture>
            </div>

            <div class="layer reel-layer" :style="{ opacity: started ? clamp((near - 0.78) / 0.14) : 0 }">
                <canvas ref="film" class="film" width="1440" height="900" role="img" aria-label="The holder clips onto a backpack by the court, a hand pulls a ball out of it, and the ball gets hit over the net" />
            </div>

            <div class="chapters">
                <section class="hero">
                    <h1>Pickle Pockets</h1>
                    <p class="lead">My pickleballs kept going everywhere, and I got tired of it. So I designed a holder that clips three of them to the outside of your bag.</p>
                    <div class="controls">
                        <label>
                            Drag it to turn it
                            <input v-model.number="angle" type="range" min="-36" max="36" step="3" :aria-valuetext="`${angle} degrees`" />
                        </label>
                        <fieldset>
                            <legend>Color: {{ colors.find((c) => c.id === color)?.label }}</legend>
                            <label v-for="c in colors" :key="c.id" :title="c.label" :style="{ '--swatch': c.swatch }">
                                <input v-model="color" type="radio" name="holder-color" :value="c.id" :aria-label="c.label" />
                            </label>
                        </fieldset>
                    </div>
                </section>

                <section ref="reel" class="reel">
                    <div class="stage">
                        <div class="caption bag" :style="{ '--on': shown(0) }">
                            <h2>It started at the bottom of my bag</h2>
                            <p>When I started playing, the balls rolled around in there and I was always digging for one.</p>
                        </div>
                        <div class="caption clip" :style="{ '--on': shown(1) }">
                            <h2>Then came one late-night print</h2>
                            <p>I couldn’t find anything that fixed it, so I drew something up and printed it on my own 3D printer.</p>
                        </div>
                        <div class="caption take" :style="{ '--on': shown(2) }">
                            <p>You push a ball in and it stays put. You pull and it comes out. The plastic is PETG, which bends a little before it would ever break, so it can do that all day.</p>
                        </div>
                        <div class="caption hit" :style="{ '--on': shown(3) }">
                            <p class="big">Then my friends at the courts wanted one too.</p>
                        </div>
                    </div>
                </section>
            </div>

            <div class="layer front" :style="{ visibility: near < 1 ? 'visible' : 'hidden' }">
                <div class="place" :style="{ '--near': near }">
                    <div ref="swinger" class="swinger">
                        <canvas ref="canvas" :class="{ ready }" width="800" height="1032" role="img" :aria-label="`A ${color} 3D-printed holder on a carabiner, with three yellow pickleballs pressed into it`" />
                        <div class="grab" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" />
                    </div>
                </div>
            </div>
        </div>

        <section class="business">
            <h2>So now I run a pickleball company</h2>
            <div class="story">
                <p>I started Pickle Pockets in August 2025, while studying computer science. I design the holders, print them and sell them.</p>
                <p>I built the online shop too, and I run the ads for it. It’s a Shopify store, with fulfilment set up to run on its own.</p>
                <p>Local pickleball clubs and shops stock it too. What players tell them, and me, goes into the next version.</p>
            </div>
            <a href="https://picklepockets.shop" target="_blank" rel="noopener">Visit picklepockets.shop</a>
        </section>
    </article>
</template>

<style scoped>
.pickle {
    --night: #14161c;
    --ball: #d9ef2b;

    background: var(--night);
    color: #fff;
    font-family: "Archivo Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    line-height: 1.5;
}

:where(.pickle) :where(h1, h2, p) { margin: 0; }
h1, h2 { font-stretch: 125%; font-weight: 500; letter-spacing: -0.035em; line-height: 0.95; text-wrap: balance; }
h1 { font-weight: 800; }
h2 { font-size: clamp(2rem, 3.6vw, 3.5rem); }
.pickle :focus-visible { outline: 3px solid #fff; outline-offset: 3px; }

.journey { display: grid; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.layer, .chapters { grid-area: 1 / 1; min-width: 0; }
.layer { position: sticky; top: 0; overflow-x: clip; height: 100vh; height: 100dvh; pointer-events: none; }
.chapters { position: relative; }

.back img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 60% 50%; }
.back::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(12 13 18 / 0.72), rgb(12 13 18 / 0.35) 42%, transparent 66%); }

.reel { height: 880vh; }
.stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden; }
.film { display: block; width: 100%; height: 100%; object-fit: cover; }
.caption {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1.1rem;
    padding: 5rem 5vw;
    opacity: var(--on);
    background: linear-gradient(270deg, rgb(12 13 18 / 0.78), rgb(12 13 18 / 0.5) 30%, transparent 56%);
    pointer-events: none;
}
.caption > * { width: min(27rem, 32vw); margin-left: auto; }
.caption p { font-size: clamp(1.2rem, 1.55vw, 1.6rem); line-height: 1.4; text-wrap: pretty; }
.caption .big { font-size: clamp(2rem, 3.6vw, 3.5rem); font-stretch: 125%; font-weight: 500; letter-spacing: -0.035em; line-height: 1; text-wrap: balance; }
/* The hand comes in from the right here, so this one sits up in the sky. */
@media (min-aspect-ratio: 95/100) {
    .caption.take { justify-content: flex-start; padding-top: 13vh; color: var(--night); background: radial-gradient(60vw 60vh at 100% 0, rgb(246 238 243 / 0.85), transparent); }
}

.place {
    position: absolute;
    top: 0;
    left: 73%;
    height: 94%;
    aspect-ratio: 800 / 1032;
    transform-origin: 50% 0;
    transform: translate(-50%, calc(-150% * var(--near) * var(--near) * var(--near))) scale(calc(1 + 0.12 * var(--near)));
}
.swinger { height: 100%; transform-origin: 50% 0; }
.grab { position: absolute; inset: 40% 10% 4%; border-radius: 40%; pointer-events: auto; touch-action: pan-y; cursor: grab; }
.grab:active { cursor: grabbing; }

.swinger canvas { display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 400ms ease; }
.swinger canvas.ready { opacity: 1; }

.hero { display: flex; flex-direction: column; justify-content: flex-end; height: 100vh; height: 100dvh; min-height: 38rem; padding: 5rem 5vw 3.5rem; }
h1 { max-width: 6em; margin-bottom: 1.6rem; font-size: clamp(3.5rem, 7.4vw, 8rem); line-height: 0.88; }
.lead { font-size: clamp(1.2rem, 1.55vw, 1.6rem); line-height: 1.4; max-width: 28rem; }
.controls { display: flex; flex-wrap: wrap; gap: 1rem 2.5rem; margin-top: 2rem; }
.controls > label { width: 13rem; }
.controls input[type='range'] { display: block; width: 100%; height: 2.5rem; accent-color: var(--ball); cursor: pointer; }
fieldset { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0 0 0 -0.4rem; padding: 0; border: 0; }
legend { margin: 0 0 0.3rem 0.4rem; padding: 0; }
fieldset label { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; cursor: pointer; }
fieldset input { width: 2rem; height: 2rem; margin: 0; appearance: none; border-radius: 50%; background: var(--swatch); box-shadow: 0 0 0 2px rgb(255 255 255 / 0.55); cursor: pointer; transition: box-shadow 160ms ease-out; }
fieldset input:checked { box-shadow: 0 0 0 3px var(--night), 0 0 0 6px #fff; }
.business a {
    min-height: 2.9rem;
    padding: 0 1.1rem;
    border-radius: 99rem;
    background: #fff;
    color: var(--night);
    font-weight: 500;
    font-size: 1rem;
    transition: background-color 160ms ease-out;
}
@media (hover: hover) { .business a:hover { background: var(--ball); } }

.business { position: relative; padding: clamp(5rem, 12vh, 9rem) 5vw; background: var(--night); }
.business::before { content: ""; position: absolute; inset: auto 0 100%; height: 40vh; background: linear-gradient(0deg, var(--night), transparent); pointer-events: none; }
.business h2 { max-width: 15em; }
.story { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5rem; margin: 3rem 0; max-width: 76rem; }
.business a { display: inline-flex; align-items: center; }

@media (max-aspect-ratio: 95/100) {
    .hero { padding: 4.6rem 1.25rem 1.5rem; }
    h1 { margin-bottom: 0.8rem; font-size: 15vw; }
    .lead { font-size: 1.1rem; }
    .controls { margin-top: 1rem; }
    .back img { object-position: 50% 0; }
    .back::after { background: linear-gradient(0deg, rgb(12 13 18 / 0.88) 20%, rgb(12 13 18 / 0.5) 45%, transparent 62%); }
    .place { left: 50%; height: 54%; transform: translate(-50%, calc(-150% * var(--near) * var(--near) * var(--near))); }
    .reel { height: 740vh; }
    .caption { justify-content: flex-end; gap: 0.7rem; padding: 0 1.25rem 2.5rem; background: linear-gradient(0deg, rgb(12 13 18 / 0.92) 12%, rgb(12 13 18 / 0.6) 32%, transparent 52%); }
    .caption > * { width: 100%; }
    .caption p { font-size: 1.1rem; }
    .caption .big { font-size: 1.9rem; }
    .business::before { height: 8vh; }
    .story { grid-template-columns: 1fr; gap: 1.25rem; }
}
@media (prefers-reduced-motion: reduce) { .swinger canvas, .business a { transition: none; } }

/* Text fades as it scrolls up over the scene. */
@supports (animation-timeline: view()) {
    .lead, .controls { animation: clear-stage linear both; animation-timeline: view(block 45% 0px); animation-range: exit 0% exit 80%; }
    @media (max-aspect-ratio: 95/100) { .lead, .controls, h1 { animation: clear-stage linear both; animation-timeline: view(block 48% 0px); animation-range: exit 0% exit 80%; } }
}
</style>
