<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
    <section class="bot-notes">
        <h2>{{ title }}</h2>
        <div class="text"><slot /></div>
        <p class="links"><slot name="links" /></p>
    </section>
</template>

<style scoped>
.bot-notes { padding: clamp(4rem, 10vh, 7rem) clamp(1.25rem, 6vw, 6rem); background: #fff; color: #2e3338; font: 400 1.0625rem/1.6 "gg sans", "Noto Sans Variable", "Noto Sans", sans-serif; }
:global(html.dark .bot-notes) { background: #121214; color: #dfe0e2; }
h2 { max-width: 20ch; margin: 0; font-size: clamp(1.75rem, 3vw, 2.5rem); font-weight: 600; line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
.text { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: 1.25rem 2.5rem; max-width: 72rem; margin-top: 2rem; }
.text :slotted(p) { margin: 0; }
.links { display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; margin: 2rem 0 0; }
.links :slotted(a) { padding: 0.4rem 0; color: #4752c4; text-decoration: underline; text-underline-offset: 0.2em; }
:global(html.dark .bot-notes .links a) { color: #a9bbff; }
.links :slotted(a:focus-visible) { outline: 2px solid #5865f2; outline-offset: 3px; }
</style>
