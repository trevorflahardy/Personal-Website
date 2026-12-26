<script setup lang="ts">
import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
import '@fontsource-variable/spline-sans-mono';
import { computed, ref } from 'vue';
import { useLenis } from '@/composables/useLenis';
import { useTheme } from '@/composables/useTheme';
import DocuflowDesk from './DocuflowDesk.vue';
import DocuflowNotes from './DocuflowNotes.vue';
import { accents } from './docuflow-data';
import { blend, inkOn } from './press';

useLenis();
const { isDark } = useTheme();

// The accent colours the whole page, the way it does in a Docuflow site.
const accent = ref(accents[0].value);
const wall = computed(() => (isDark.value ? blend('#120b0a', accent.value, 0.2) : accent.value));
const colors = computed(() => ({ '--accent': accent.value, '--on-accent': inkOn(accent.value), '--wall': wall.value, '--ink': isDark.value ? '#fbeee9' : inkOn(wall.value) }));
</script>

<template>
    <article class="docuflow" :class="{ night: isDark }" :style="colors">
        <DocuflowDesk v-model:accent="accent" />
        <DocuflowNotes />
    </article>
</template>

<style scoped>
.docuflow {
    --mono: "Spline Sans Mono Variable", ui-monospace, monospace;
    --sheet: #ffffff;
    --sheet-ink: #1c0f0a;

    background: var(--wall);
    color: var(--ink);
    font-family: "Literata Variable", Georgia, serif;
    font-size: 1.1875rem;
    line-height: 1.55;
    transition: background-color 350ms ease, color 350ms ease;
}
.docuflow.night { --sheet: #221c1a; --sheet-ink: #f6eee8; }

:where(.docuflow) :deep(:where(h1, h2, h3, h4, h5, h6)) { margin: 0; font-weight: 500; line-height: 1.08; letter-spacing: -0.02em; text-wrap: balance; }
:where(.docuflow) :deep(:where(h1)) { font-weight: 700; }
:where(.docuflow) :deep(:where(h2)) { font-size: clamp(2.2rem, 4.6vw, 4rem); }
:where(.docuflow) :deep(:where(p, ul, ol, blockquote, pre)) { margin: 0; }
.docuflow :deep(:focus-visible) { outline: 3px solid currentColor; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .docuflow { transition: none; } }
</style>
