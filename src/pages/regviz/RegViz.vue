<script setup lang="ts">
import '@fontsource-variable/recursive/mono.css';
import { shallowRef } from 'vue';
import { useLenis } from '@/composables/useLenis';
import MachineTable from './MachineTable.vue';
import RegVizNotes from './RegVizNotes.vue';
import type { Machine } from './regex-engine';

useLenis();
const machine = shallowRef<Machine | null>(null);
</script>

<template>
    <article class="regviz">
        <MachineTable @machine="machine = $event" />
        <RegVizNotes v-if="machine" :machine="machine" />
    </article>
</template>

<style scoped>
.regviz {
    --felt: #1c7a52;
    --chalk: #fbfff6;
    --ivory: #f6eedb;
    --brass: #f0c063;
    --wrong: #ffb3a7;
    --baize-edge: #0c3b2a;

    background: var(--baize-edge);
    color: var(--chalk);
    font-family: "Recursive Variable", ui-monospace, monospace;
    font-size: 1.0625rem;
    line-height: 1.5;
}
:global(html.dark .regviz) { --felt: #0a2f22; --baize-edge: #061b13; --chalk: #eef5ec; }

:where(.regviz) :deep(:where(h1, h2)) { margin: 0; font-weight: 500; line-height: 1.02; letter-spacing: -0.035em; text-wrap: balance; }
:where(.regviz) :deep(:where(h1)) { font-weight: 800; }
:where(.regviz) :deep(:where(h2)) { font-size: clamp(2rem, 4vw, 3.4rem); }
:where(.regviz) :deep(:where(p)) { margin: 0; }
.regviz :deep(:focus-visible) { outline: 3px solid var(--brass); outline-offset: 3px; }
</style>
