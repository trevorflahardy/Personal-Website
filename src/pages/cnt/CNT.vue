<script setup lang="ts">
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import OverflowLesson from './OverflowLesson.vue';
import LevelsLesson from './LevelsLesson.vue';
import QuickQuiz from './QuickQuiz.vue';
import HubTour from './HubTour.vue';
import { useLenis } from '@/composables/useLenis';

useLenis();
</script>

<template>
    <article class="study">
        <!-- The red bookmark from the cover of the notes. -->
        <span class="bookmark" aria-hidden="true" />
        <OverflowLesson />
        <LevelsLesson />
        <QuickQuiz />
        <HubTour />
    </article>
</template>

<style scoped>
.study {
    --side: clamp(1.25rem, 5vw, 5rem);
    --ink: #11291f;
    --paper: #ffffff;
    --wash: #eaf2ee;
    --code: #e6efeb;
    --code-hover: #d3e3dc;
    --field: #ffffff;
    --green: #15533f;
    --on-green: #ffffff;
    --green-text: #15533f;
    --green-deep: #0f3a2c;
    --red: #b83a35;
    --red-text: #a82f2b;
    --off: #7c918a;
    --rule: #b9ccc4;
    --mono: "Atkinson Hyperlegible Mono Variable", ui-monospace, monospace;

    position: relative;
    background: var(--paper);
    color: var(--ink);
    font-family: "Atkinson Hyperlegible Next Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    line-height: 1.5;
}

:global(html.dark .study) {
    --ink: #e4f1eb;
    --paper: #14241e;
    --wash: #1a3028;
    --code: #223c32;
    --code-hover: #2c4d40;
    --field: #0e1a15;
    --green: #7fd8b1;
    --on-green: #0c261c;
    --green-text: #8fe3bd;
    --green-deep: #0b2c21;
    --red-text: #ff9b93;
    --off: #5d766c;
    --rule: #355348;
}

.bookmark { position: absolute; z-index: 1; top: 0; right: var(--side); width: 4.25rem; height: 8.5rem; background: var(--red); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%); }

:where(.study) :deep(:where(h1, h2, h3)) { margin: 0; font-weight: 500; line-height: 1.02; letter-spacing: -0.025em; text-wrap: balance; }
:where(.study) :deep(:where(h1)) { font-weight: 750; }
:where(.study) :deep(:where(p, figure)) { margin: 0; }
.study :deep(:focus-visible) { outline: 3px solid currentColor; outline-offset: 3px; }

@media (max-width: 44rem) { .bookmark { width: 2.75rem; height: 5.5rem; } }
</style>
