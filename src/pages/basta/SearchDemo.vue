<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import type { Picture } from "./recipes";

/** What Basta makes of a search, with the labels the app gives it. */
type Term = "Quick" | "Not made yet" | "Lemon" | "Cozy" | "No meat or fish" | "For friends" | "Something sweet";
interface Dish { picture: Picture; title: string; line: string; fits: Term[] }

const dishes: Dish[] = [
    { picture: "shakshuka", title: "Smoky shakshuka", line: "30 min", fits: ["Quick", "Not made yet", "Cozy", "No meat or fish", "For friends"] },
    { picture: "lasagne", title: "Sunday lasagna", line: "90 min", fits: ["Cozy", "For friends"] },
    { picture: "pasta", title: "Garlic butter pasta", line: "25 min", fits: ["Quick", "Lemon", "Cozy", "No meat or fish"] },
    { picture: "pan", title: "Squash traybake", line: "45 min", fits: ["Not made yet", "Cozy", "No meat or fish", "For friends"] },
    { picture: "soup", title: "Roast tomato soup", line: "50 min", fits: ["Cozy", "No meat or fish"] },
    { picture: "salad", title: "Tomato and feta salad", line: "15 min", fits: ["Quick", "Not made yet", "Lemon", "No meat or fish"] },
    { picture: "pancakes", title: "Lemon pancakes", line: "20 min", fits: ["Quick", "Lemon", "Cozy", "No meat or fish", "Something sweet"] },
    { picture: "bread", title: "Banana bread", line: "75 min", fits: ["Cozy", "No meat or fish", "Something sweet"] },
];
const searches: { text: string; terms: Term[] }[] = [
    { text: "quick, never made", terms: ["Quick", "Not made yet"] },
    { text: "lemon, cozy, no meat", terms: ["Lemon", "Cozy", "No meat or fish"] },
    { text: "for friends", terms: ["For friends"] },
    { text: "something sweet", terms: ["Something sweet"] },
];

const asked = shallowRef(searches[0]!);
const terms = ref<Term[]>([...asked.value.terms]);
const found = computed(() => dishes.filter((dish) => terms.value.every((term) => dish.fits.includes(term))));

function ask(search: (typeof searches)[number]) {
    asked.value = search;
    terms.value = [...search.terms];
}
</script>

<template>
    <div class="search">
        <div class="asks" role="group" aria-label="Try a search">
            <button v-for="search in searches" :key="search.text" type="button" :aria-pressed="search === asked" @click="ask(search)">“{{ search.text }}”</button>
        </div>
        <div class="understood">
            <span>Basta understood</span>
            <button v-for="term in terms" :key="term" type="button" :aria-label="`Take out ${term}`" @click="terms = terms.filter((t) => t !== term)">
                {{ term }}<i class="pi pi-times" aria-hidden="true" />
            </button>
            <span v-if="!terms.length">nothing yet, so here’s everything</span>
        </div>
        <p class="sr-only" aria-live="polite">{{ found.length }} recipes: {{ found.map((dish) => dish.title).join(", ") }}</p>
        <ul>
            <li v-for="dish in dishes" :key="dish.picture" :class="{ out: !found.includes(dish) }" :aria-hidden="!found.includes(dish)">
                <img :src="`/basta-app/${dish.picture}-small.webp`" alt="" width="360" height="360" loading="lazy" />
                <h3>{{ dish.title }}</h3>
                <p>{{ dish.line }}</p>
            </li>
        </ul>
    </div>
</template>

<style scoped>
p, h3, ul { margin: 0; padding: 0; }
.asks, .understood { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.asks button { min-height: 2.75rem; padding: 0 1.2rem; border-radius: 99px; background: var(--card); box-shadow: inset 0 0 0 1.5px var(--line); font-weight: 600; cursor: pointer; }
.asks [aria-pressed="true"] { background: var(--ink); color: var(--paper); box-shadow: none; }
.understood { min-height: 2.75rem; margin: 1rem 0 1.5rem; color: var(--soft); }
.understood button { display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; padding: 0 1rem; border-radius: 99px; background: var(--butter); color: var(--ink); cursor: pointer; }
.understood i { font-size: 0.65rem; }
ul { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.6rem 1.1rem; list-style: none; }
li { border-radius: 16px; background: var(--paper); transition: transform 500ms cubic-bezier(0.2, 1.2, 0.4, 1); }
li > * { transition: opacity 400ms ease; }
li.out { transform: scale(0.94); }
li.out > * { opacity: 0.16; }
img { display: block; width: 100%; height: auto; border-radius: 16px; }
h3 { margin-top: 0.7rem; font-size: 1.1rem; font-weight: 600; line-height: 1.25; }
li p { color: var(--soft); font-size: 1rem; }
@media (max-width: 760px) { ul { grid-template-columns: 1fr 1fr; } }
@media (prefers-reduced-motion: reduce) { li, li > * { transition: none; } }
</style>
