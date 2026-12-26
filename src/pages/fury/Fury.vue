<script setup lang="ts">
import '@fontsource-variable/grandstander';
import ClubNight from './ClubNight.vue';
import RealThing from './RealThing.vue';
import { useLenis } from '@/composables/useLenis';

useLenis();
</script>

<template>
    <article class="fury">
        <ClubNight />
        <RealThing />
    </article>
</template>

<style scoped>
.fury {
    --ink: #1a1426;
    --line: #1a1426;
    --sky: #ff9d4d;
    --dot: #ff8a33;
    --paper: #ffffff;
    --bubble: #ffffff;
    --chip: #ffd84d;
    --on-chip: #1a1426;
    --cyan: #4edbfc;

    background: var(--paper);
    color: var(--ink);
    font-family: "Grandstander Variable", system-ui, sans-serif;
    font-size: 1.2rem;
    line-height: 1.45;
}

:global(html.dark .fury) {
    --ink: #fff8ee;
    --line: #0c0a1c;
    --sky: #a63a4e;
    --dot: #96304a;
    --paper: #2a2450;
    --bubble: #3a3270;
}

:where(.fury) :deep(:where(h1, h2)) { margin: 0; font-weight: 600; line-height: 1; letter-spacing: -0.02em; text-wrap: balance; }
:where(.fury) :deep(:where(h1)) { font-weight: 800; }
:where(.fury) :deep(:where(p, figure)) { margin: 0; }
.fury :deep(:focus-visible) { outline: 4px solid var(--ink); outline-offset: 3px; }
</style>
