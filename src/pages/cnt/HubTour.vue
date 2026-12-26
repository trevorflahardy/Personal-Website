<script setup lang="ts">
import { ref } from 'vue';
import { shots, topics } from './lessons';

const flipped = ref(false);
</script>

<template>
    <section class="hub">
        <h2>What’s on the site</h2>

        <figure class="wide">
            <img :src="shots.home" width="2560" height="1498" loading="lazy" alt="The Study Hub. An assistant on the left answers a question about mechanisms, beside the first page of the typed notes." />
            <figcaption>
                <h3>Notes with something to ask</h3>
                <p>The assistant finds the passages in my notes that fit your question, then answers from those. Transformers.js does the searching and a language model runs on your own graphics card through WebGPU. Your questions stay in your browser.</p>
            </figcaption>
        </figure>

        <div class="pair">
            <figure>
                <img :src="shots.quiz" width="1698" height="1280" loading="lazy" alt="A generated multiple-choice question asking you to complete the definition of a CSPRNG, question 1 of 10." />
                <figcaption>
                    <h3>Quizzes from the notes</h3>
                    <p>The site writes these itself, and it isn’t perfect. One of the choices here is “Mon Feb”.</p>
                </figcaption>
            </figure>
            <figure>
                <button type="button" class="card" :class="{ flipped }" :aria-pressed="flipped" @click="flipped = !flipped">
                    <img :src="shots.question" width="1742" height="610" loading="lazy" alt="Flashcard question: Input Validation" :aria-hidden="flipped" />
                    <img :src="shots.answer" width="1784" height="632" loading="lazy" alt="Flashcard answer: Ensure user input is validated and sanitized to prevent SQL injection and cross-site scripting attacks." :aria-hidden="!flipped" />
                </button>
                <figcaption>
                    <h3>Flashcards</h3>
                    <p>Press the card to turn it over. On the site you also rate how well you remembered it.</p>
                </figcaption>
            </figure>
        </div>
    </section>

    <section class="notes">
        <div>
            <h2>Eight chapters from the spring 2026 class</h2>
            <p>I wrote the notes in Typst, which turns them into a PDF. The site is built with Nuxt and hosted on GitHub Pages, so there’s no server behind it.</p>
            <div class="links">
                <a href="https://trevorflahardy.github.io/cnt_4419_class_notes/" target="_blank" rel="noreferrer">Open the Study Hub</a>
                <a href="https://github.com/trevorflahardy/cnt_4419_class_notes" target="_blank" rel="noreferrer">Read the source</a>
            </div>
        </div>
        <ol>
            <li v-for="t in topics" :key="t">{{ t }}</li>
        </ol>
    </section>
</template>

<style scoped>
.hub { padding: clamp(4rem, 8vw, 7rem) var(--side); background: var(--wash); }
h2 { font-size: clamp(2.25rem, 4.4vw, 4rem); }
h3 { font-size: 1.6rem; }
figcaption p { margin-top: 0.5rem; }
img { display: block; width: 100%; height: auto; border-radius: 0.8rem; }
.wide { display: grid; grid-template-columns: 2.1fr 1fr; gap: clamp(1.5rem, 4vw, 3.5rem); align-items: end; margin-top: 2.75rem; }
.pair { display: grid; grid-template-columns: 1fr 1.35fr; gap: clamp(1.5rem, 4vw, 3.5rem); align-items: end; margin-top: clamp(3rem, 6vw, 5rem); }
.pair figcaption { margin-top: 1.2rem; min-height: 6.5rem; max-width: 30rem; }

.card { display: grid; width: 100%; perspective: 90rem; cursor: pointer; border-radius: 0.8rem; }
.card img { grid-area: 1 / 1; height: 100%; object-fit: cover; object-position: left; background: #191a1b; backface-visibility: hidden; transition: transform 520ms cubic-bezier(0.3, 0.9, 0.3, 1); }
.card img:last-child { transform: rotateX(-180deg); }
.card.flipped img:first-child { transform: rotateX(180deg); }
.card.flipped img:last-child { transform: none; }

.notes { display: grid; grid-template-columns: 1.1fr 1fr; gap: clamp(2rem, 6vw, 6rem); padding: clamp(4rem, 9vw, 8rem) var(--side); }
.notes > div > p { margin-top: 1.4rem; max-width: 34rem; }
.links { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 1.8rem; }
.links a { display: inline-flex; align-items: center; min-height: 3.25rem; padding: 0 1.4rem; border-radius: 0.7rem; background: var(--code); font-weight: 500; }
.links a:first-child { background: var(--red); color: #fff; }
ol { margin: 0; padding: 0; list-style: none; font-size: 1.35rem; line-height: 1.3; }
li { padding: 0.75rem 0; border-top: 2px solid var(--rule); }

@media (max-width: 56rem) {
    .wide, .pair, .notes { grid-template-columns: minmax(0, 1fr); }
    .pair figcaption { min-height: 0; }
}
@media (prefers-reduced-motion: reduce) { .card img { transition: none; } }
</style>
