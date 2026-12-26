<script setup lang="ts">
import { ref } from 'vue';
import { shots, topics } from './lessons';

const flipped = ref(false);
</script>

<template>
    <section class="sheet notes">
        <!-- The red bookmark from the cover of the real notes. -->
        <span class="bookmark" aria-hidden="true" />
        <h2>What’s on the real site</h2>
        <p class="lead">The board and the quiz are things I made for this page. The Study Hub itself is a website anyone in the class can open, built around my typed notes.</p>
        <p class="links">
            <a href="https://trevorflahardy.github.io/cnt_4419_class_notes/" target="_blank" rel="noopener">Open the Study Hub</a>
            <a href="https://github.com/trevorflahardy/cnt_4419_class_notes" target="_blank" rel="noopener">Read the source</a>
        </p>

        <h3>1. Notes you can ask questions</h3>
        <p>An assistant sits beside the notes. Ask it something, and it finds the passages that fit, then answers from those. It all runs on your own computer, in the browser, so your questions never leave it.</p>
        <figure>
            <img :src="shots.home" width="2560" height="1498" loading="lazy" alt="The Study Hub. An assistant on the left answers a question about mechanisms, beside the first page of the typed notes." />
            <figcaption>Figure 1. The assistant, answering from the first chapter.</figcaption>
        </figure>

        <h3>2. Quizzes and flashcards that write themselves</h3>
        <p>The same model writes practice questions from the notes. It isn’t perfect. One of the choices below is “Mon Feb”.</p>
        <div class="pair">
            <figure>
                <img :src="shots.quiz" width="1698" height="1280" loading="lazy" alt="A generated multiple-choice question asking you to complete the definition of a CSPRNG, question 1 of 10." />
                <figcaption>Figure 2. A generated question.</figcaption>
            </figure>
            <figure>
                <button type="button" class="card" :aria-pressed="flipped" @click="flipped = !flipped">
                    <img v-show="!flipped" :src="shots.question" width="1742" height="610" loading="lazy" alt="Flashcard question: Input Validation" />
                    <img v-show="flipped" :src="shots.answer" width="1784" height="632" loading="lazy" alt="Flashcard answer: Ensure user input is validated and sanitized to prevent SQL injection and cross-site scripting attacks." />
                </button>
                <figcaption>Figure 3. A flashcard. Press it to turn it over.</figcaption>
            </figure>
        </div>

        <h3>3. Contents</h3>
        <ol>
            <li v-for="t in topics" :key="t"><span>{{ t }}</span></li>
        </ol>

        <h3>4. How it’s made</h3>
        <p>I wrote the notes in Typst, which typesets them into a PDF. The site is Nuxt on GitHub Pages, so there’s no server to pay for. Transformers.js handles the search, and the language model runs on your graphics card through WebGPU.</p>
    </section>
</template>

<style scoped>
.notes { position: relative; margin-top: clamp(2.5rem, 6vw, 5rem) !important; rotate: 0.3deg; }
.bookmark { position: absolute; top: 0; right: 8%; width: 3.2rem; height: 5.6rem; background: #b14d49; clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%); }
h2 { max-width: 12em; padding-right: 4rem; font-size: clamp(2.2rem, 4.4vw, 3.4rem); font-weight: 600; line-height: 1.05; letter-spacing: -0.01em; }
.lead { margin-top: 1.2rem; font-size: 1.35rem; text-wrap: pretty; }
h3 { margin-top: 3rem; font-size: 1.6rem; font-weight: 600; line-height: 1.2; }
h3 + p { margin-top: 0.6rem; }
figure { margin-top: 1.6rem; }
img { display: block; width: 100%; height: auto; }
figcaption { margin-top: 0.6rem; font-size: 1.05rem; text-align: center; }
.pair { display: grid; grid-template-columns: 1fr 1.25fr; gap: 2rem; align-items: end; }
.card { display: block; width: 100%; cursor: pointer; }
.links { display: flex; flex-wrap: wrap; gap: 0.7rem 1.6rem; align-items: center; margin-top: 1.4rem; }
.links a { padding: 0.5rem 0; text-decoration: underline; text-underline-offset: 0.2em; }
.links a:first-child { padding: 0.65rem 1.3rem; background: #1b1b1a; color: #fff; text-decoration: none; }
ol { margin-top: 0.8rem; padding: 0; list-style: none; counter-reset: c; }
li { display: flex; gap: 1rem; padding: 0.35rem 0; counter-increment: c; }
li::before { content: counter(c); min-width: 1ch; }
@media (max-width: 48rem) { .pair { grid-template-columns: minmax(0, 1fr); } .bookmark { width: 2.4rem; height: 4.2rem; right: 1.25rem; } }
</style>
