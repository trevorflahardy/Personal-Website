<script setup lang="ts">
import '@fontsource-variable/gabarito';
import { useTemplateRef } from 'vue';
import BaroStage from './BaroStage.vue';
import BaroNotes from './BaroNotes.vue';
import { useLenis } from '@/composables/useLenis';
import { useSectionSnap } from '@/composables/useSectionSnap';

const page = useTemplateRef<HTMLElement>('page');
const scroll = useLenis();
useSectionSnap(() => scroll.lenis, () => page.value?.querySelectorAll<HTMLElement>('.snap') ?? []);
</script>

<template>
    <article ref="page" class="baro">
        <BaroStage />
        <BaroNotes />
    </article>
</template>

<style scoped>
.baro {
    --ink: #13242c;
    --paper: #eaf0f0;
    --yellow: #f4b41f;
    --blue: #1f5fa8;

    background: var(--paper);
    color: var(--ink);
    font-family: "Gabarito Variable", system-ui, sans-serif;
    font-size: 1.125rem;
    line-height: 1.5;
}

:global(html.dark .baro) {
    --ink: #e8f0f2;
    --paper: #14222a;
    --blue: #8fc3ff;
}

:where(.baro) :deep(:where(h1, h2)) {
    margin: 0;
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.025em;
    text-wrap: balance;
}

:where(.baro) :deep(:where(h2)) { font-size: clamp(2.25rem, 4.6vw, 4.25rem); }

:where(.baro) :deep(:where(p)) { margin: 0; }

.baro :deep(:focus-visible) {
    outline: 3px solid currentColor;
    outline-offset: 3px;
}
</style>
