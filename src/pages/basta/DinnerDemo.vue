<script setup lang="ts">
import { shallowRef } from "vue";
import type { Picture } from "./recipes";

/** The top of the app's Home. The questions and reasons are ones it asks. */
interface Moment { when: string; picture: Picture; title: string; question: string; why: string; tone: string }
const moments: Moment[] = [
    { when: "Friday evening", picture: "pasta", title: "Garlic butter pasta", question: "Pasta night?", why: "You have made it 6 times, and it takes 25 minutes.", tone: "#0c2524" },
    { when: "Sunday morning", picture: "pancakes", title: "Lemon pancakes", question: "Pancakes this morning?", why: "Good for breakfast, and it takes 20 minutes.", tone: "#3b2a19" },
    { when: "A cold night in January", picture: "soup", title: "Roast tomato soup", question: "Soup weather?", why: "Good for a cold night.", tone: "#4a1408" },
    { when: "Two weeks after you saved it", picture: "pan", title: "Squash traybake", question: "Still want to make this?", why: "You saved it 14 days ago and haven’t made it yet.", tone: "#2a1a12" },
];
const now = shallowRef(moments[0]!);
</script>

<template>
    <div class="dinner">
        <div class="when" role="group" aria-label="When you open Basta">
            <button v-for="moment in moments" :key="moment.when" type="button" :aria-pressed="moment === now" @click="now = moment">{{ moment.when }}</button>
        </div>
        <div class="phone">
            <div class="screen" :style="{ '--tone': now.tone }" aria-live="polite">
                <img v-for="moment in moments" :key="moment.picture" :src="`/basta-app/${moment.picture}.webp`" alt="" width="900" height="900" loading="lazy" :class="{ on: moment === now }" />
                <div class="shade" />
                <Transition name="words" mode="out-in">
                    <div :key="now.when" class="words">
                        <p class="question">{{ now.question }}</p>
                        <p class="dish">{{ now.title }}</p>
                        <p class="why">{{ now.why }}</p>
                        <div class="actions" aria-hidden="true"><span class="main">Cook this</span><span>Shop for it</span></div>
                    </div>
                </Transition>
            </div>
        </div>
    </div>
</template>

<style scoped>
p { margin: 0; }
.dinner { display: grid; grid-template-columns: 1fr auto; align-items: start; gap: 2rem clamp(2rem, 6vw, 6rem); }
.when { display: grid; justify-items: start; gap: 0.6rem; }
.when button { min-height: 3.2rem; padding: 0.4rem 1.4rem; border-radius: 1.6rem; background: var(--card); box-shadow: inset 0 0 0 1.5px var(--line); font-size: 1.2rem; font-weight: 600; text-align: left; cursor: pointer; }
.when [aria-pressed="true"] { background: var(--ink); color: var(--paper); box-shadow: none; }

.phone { width: 23rem; max-width: 100%; padding: 0.65rem; border-radius: 3.6rem; background: #17120f; box-shadow: 0 0 0 1px rgb(255 235 194 / 0.18), 0 30px 60px -20px rgb(60 25 5 / 0.5); }
.screen { position: relative; aspect-ratio: 9 / 18.6; overflow: hidden; border-radius: 3rem; background: var(--tone); color: #fff8ef; transition: background-color 500ms ease; }
.screen::before { content: ""; position: absolute; top: 0.75rem; left: 50%; z-index: 2; width: 6.6rem; height: 1.9rem; border-radius: 1rem; background: #000; transform: translateX(-50%); }
img { position: absolute; top: 0; left: 50%; width: auto; max-width: none; height: 66%; opacity: 0; transform: translateX(-50%) scale(1.06); transition: opacity 500ms ease, transform 900ms cubic-bezier(0.2, 0.9, 0.3, 1); }
img.on { opacity: 1; transform: translateX(-50%); }
.shade { position: absolute; inset: 0; background: linear-gradient(transparent 32%, var(--tone) 64%); }
.words { position: absolute; right: 1.4rem; bottom: 2.4rem; left: 1.4rem; }
.question { font-size: 2.55rem; font-weight: 700; letter-spacing: -0.035em; line-height: 1; text-wrap: balance; }
.dish { margin-top: 0.8rem; font-size: 1.15rem; font-weight: 600; }
.why { margin-top: 0.25rem; color: #f6e6d6; font-size: 1.05rem; line-height: 1.4; }
.actions { display: flex; gap: 0.5rem; margin-top: 1.2rem; font-weight: 600; }
.actions span { padding: 0.75rem 1.2rem; border-radius: 99px; background: rgb(255 248 239 / 0.17); }
.actions .main { background: #fff8ef; color: #2b1512; }
.words-enter-active { transition: opacity 300ms ease, transform 500ms cubic-bezier(0.2, 1.1, 0.4, 1); }
.words-leave-active { transition: opacity 150ms ease; }
.words-enter-from { opacity: 0; transform: translateY(1.2rem); }
.words-leave-to { opacity: 0; }

/* Room for the phone beside the words above it. */
@media (min-width: 981px) { .phone { margin-top: -13rem; } }
@media (max-width: 760px) {
    .dinner { grid-template-columns: minmax(0, 1fr); justify-items: center; }
    .when { justify-self: stretch; }
    .when button { min-height: 2.75rem; font-size: 1.05rem; }
}
@media (prefers-reduced-motion: reduce) { img, .screen, .words-enter-active, .words-leave-active { transition: none; } }
</style>
