<script setup lang="ts">
import '@fontsource-variable/grandstander';
import { useTemplateRef } from 'vue';
import { useLenis } from '@/composables/useLenis';
import KewNotes from './KewNotes.vue';
import KewWorkshop from './KewWorkshop.vue';

useLenis();
const workshop = useTemplateRef<InstanceType<typeof KewWorkshop>>('workshop');

function tryAgent(text: string) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('#main-content')?.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    workshop.value?.pick(text);
}
</script>

<template>
    <article class="kew">
        <KewWorkshop ref="workshop" />
        <KewNotes @try="tryAgent" />
    </article>
</template>

<style scoped>
.kew {
    --ink: #1d1433;
    --wall: #ffa8c5;
    --floor: #2f55e0;
    --on-wall: #1d1433;

    background: var(--floor);
    color: var(--ink);
    font-family: "Grandstander Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    font-weight: 400;
    line-height: 1.45;
}
:global(html.dark .kew) { --wall: #6b1f47; --floor: #1f3190; --on-wall: #ffe9f0; }

:where(.kew) :deep(:where(h1, h2)) { margin: 0; font-weight: 600; line-height: 0.98; letter-spacing: -0.03em; text-wrap: balance; }
:where(.kew) :deep(:where(h1)) { font-weight: 900; }
:where(.kew) :deep(:where(h2)) { font-size: clamp(2.4rem, 5vw, 4.5rem); }
:where(.kew) :deep(:where(p)) { margin: 0; }
.kew :deep(:focus-visible) { outline: 4px solid currentColor; outline-offset: 3px; }
</style>
