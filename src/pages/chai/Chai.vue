<script setup lang="ts">
import '@fontsource-variable/sour-gummy';
import '@fontsource-variable/onest';
import ChaiChat from './ChaiChat.vue';
import ChaiKitchen from './ChaiKitchen.vue';
import { useLenis } from '@/composables/useLenis';

useLenis();
</script>

<template>
    <article class="chai-page">
        <ChaiChat />
        <ChaiKitchen />
    </article>
</template>

<style scoped>
.chai-page {
    --ink: #33102b;
    --pink: #ffb3cf;
    --panel: #ffffff;
    --bubble: #f8e9f0;
    --bubble-hover: #f1d5e1;
    --soft: #fdf4f8;
    --key: #ffffff;
    --edge: #b98aa3;
    --violet: #6a46e5;

    background: var(--pink);
    color: var(--ink);
    font-family: "Onest Variable", system-ui, sans-serif;
    font-size: 1.0625rem;
    line-height: 1.5;
}

:global(html.dark .chai-page) {
    --ink: #ffe9f2;
    --pink: #571a3f;
    --panel: #2c0d22;
    --bubble: #471a38;
    --bubble-hover: #5e264b;
    --soft: #381329;
    --key: #632a50;
    --edge: #a56a8b;
}

:where(.chai-page) :deep(:where(h1, h2, h3)) { margin: 0; font-family: "Sour Gummy Variable", system-ui, sans-serif; font-weight: 600; line-height: 1; letter-spacing: -0.015em; text-wrap: balance; }
:where(.chai-page) :deep(:where(h1)) { font-weight: 700; }
:where(.chai-page) :deep(:where(p, figure)) { margin: 0; }
.chai-page :deep(:focus-visible) { outline: 3px solid currentColor; outline-offset: 2px; }
</style>
