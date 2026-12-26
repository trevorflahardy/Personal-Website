<script setup lang="ts">
import '@fontsource-variable/caveat';
import '@fontsource/libertinus-serif/400.css';
import '@fontsource/libertinus-serif/600.css';
import { useLenis } from '@/composables/useLenis';
import ExamPaper from './ExamPaper.vue';
import LevelsLesson from './LevelsLesson.vue';
import OverflowLesson from './OverflowLesson.vue';
import TypedNotes from './TypedNotes.vue';

useLenis();
</script>

<template>
    <article class="study">
        <div class="board">
            <header>
                <p class="when">Secure Coding, spring 2026</p>
                <h1>Study Hub</h1>
                <p class="pitch">I typed up my notes for this class all semester. Then I built a site that can answer questions about them and quiz me on them. For this page I put two of the lessons on the board, so pick up the chalk. <a href="https://trevorflahardy.github.io/cnt_4419_class_notes/" target="_blank" rel="noopener">Or go straight to the site.</a></p>
            </header>
            <OverflowLesson />
            <div class="ledge" aria-hidden="true" />
        </div>
        <div class="board">
            <LevelsLesson />
            <div class="ledge" aria-hidden="true" />
        </div>
        <div class="desk">
            <ExamPaper />
            <TypedNotes />
        </div>
    </article>
</template>

<style scoped>
.study {
    --chalk: #f1f4ec;
    --yellow: #ffe28a;
    --pink: #ffb0a6;
    --blue: #a9d6f5;
    --hand: "Caveat Variable", "Bradley Hand", cursive;
    --side: clamp(1.75rem, 6vw, 6rem);

    overflow-x: clip;
    background: #2a1a11;
    font-family: "Libertinus Serif", "Times New Roman", serif;
    font-size: 1.2rem;
    line-height: 1.45;
}

/* A slate board in an oak frame. */
.board {
    position: relative;
    padding: 4.6rem var(--side) 7.6rem;
    border: solid transparent;
    border-width: 0 1.1rem;
    background: url("/study-hub/board.webp") 50% 0 / max(100%, 1500px) auto padding-box, url("/study-hub/oak.webp") 0 0 / 22rem border-box;
    box-shadow: inset 0 0 0.5rem rgb(0 0 0 / 0.8), inset 0 1.4rem 2.4rem -1rem rgb(0 0 0 / 0.55);
    color: var(--chalk);
    font-family: var(--hand);
    font-size: 1.65rem;
    line-height: 1.22;
}
/* The ledge under it, where the chalk sits. */
.ledge { position: absolute; inset: auto -1.1rem 0; height: 5.5rem; background: url("/study-hub/ledge.webp") 50% 100% / auto 100% no-repeat, url("/study-hub/ledge-plain.webp") 50% 100% / auto 100% repeat-x; }

header { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 clamp(2rem, 6vw, 6rem); align-items: end; }
.when { grid-column: 1 / -1; color: var(--blue); }
h1 { font-size: clamp(5rem, 11vw, 10.5rem); font-weight: 700; line-height: 0.82; letter-spacing: -0.02em; }
.pitch { max-width: 27em; }
.pitch a { color: var(--yellow); text-decoration: underline; text-underline-offset: 0.15em; }
header, .board :deep(.chalk) { mask: url("/study-hub/grain.webp") 0 0 / 350px; }

:where(.study) :deep(:where(h1, h2, h3, p, figure, ol)) { margin: 0; }
.study :deep(:focus-visible) { outline: 3px solid var(--yellow); outline-offset: 3px; }

.desk { padding: clamp(3rem, 8vw, 7rem) clamp(0.75rem, 4vw, 4rem); background: #6b4a30 url("/study-hub/desk.webp") 50% 0 / 60rem; box-shadow: inset 0 1rem 2rem -0.6rem rgb(0 0 0 / 0.6); }
:global(html.dark .study .desk) { background-color: #2c2320; background-blend-mode: multiply; }
.desk :deep(.sheet) { max-width: 58rem; margin-inline: auto; padding: clamp(1.75rem, 6vw, 5.5rem); background: #fdfdfb; color: #1b1b1a; box-shadow: 0 0.1rem 0.2rem rgb(0 0 0 / 0.3), 0 1.4rem 2.6rem -0.6rem rgb(0 0 0 / 0.55); }
.desk :deep(.sheet :focus-visible) { outline-color: #a3271f; }
:global(html.dark .study .desk .sheet) { background: #d9d8d3; }

@media (max-width: 48rem) {
    .board { padding: 5rem 1.1rem 7rem; border-width: 0 0.5rem; font-size: 1.5rem; }
    .ledge { inset-inline: -0.5rem; height: 4.2rem; }
    header { grid-template-columns: 1fr; }
    .pitch { margin-top: 1rem; }
}
</style>
