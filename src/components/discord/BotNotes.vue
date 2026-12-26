<script setup lang="ts">
// The story under the mock, told as messages from Trev in a channel of its own.
defineProps<{ channel: string; title: string; icon: string }>();
const me = `${import.meta.env.BASE_URL}profile-pic.webp`;
</script>

<template>
    <section id="bot-notes" class="bot-notes">
        <p class="channel"><span aria-hidden="true">#</span>{{ channel }}</p>
        <div class="post">
            <img class="me" :src="me" alt="" width="56" height="56" loading="lazy" />
            <div class="text">
                <p class="name">Trev</p>
                <h2>{{ title }}</h2>
                <slot />
                <p class="links"><slot name="links" /></p>
            </div>
            <img class="bot" :src="icon" alt="" loading="lazy" />
        </div>
    </section>
</template>

<style scoped>
.bot-notes { background: #fff; color: #2e3338; font: 400 1.125rem/1.6 "gg sans", "Noto Sans Variable", "Noto Sans", sans-serif; border: 0 solid #dcdee3; border-top-width: 1px; }
:global(html.dark .bot-notes) { background: #1c1d22; color: #dfe0e2; border-color: #303138; }
.channel { margin: 0; padding: 0.8rem clamp(1.25rem, 6vw, 6rem); border: 0 solid; border-color: inherit; border-bottom-width: 1px; font-size: 1rem; font-weight: 600; }
.channel span { margin-right: 0.4rem; opacity: 0.6; }
.post { display: grid; grid-template-columns: 56px minmax(0, 40rem) minmax(0, 1fr); gap: 0 1.25rem; padding: clamp(3rem, 8vh, 5.5rem) clamp(1.25rem, 6vw, 6rem); }
.me { border-radius: 50%; object-fit: cover; aspect-ratio: 1; }
.name { margin: 0; font-weight: 600; line-height: 1.3; }
h2 { margin: 0.35rem 0 1.2rem; font-size: clamp(1.7rem, 2.8vw, 2.4rem); font-weight: 600; line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
.text :slotted(p) { margin: 0 0 1rem; }
.bot { justify-self: center; align-self: center; width: min(17rem, 80%); border-radius: 50%; }
.links { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; margin: 1.5rem 0 0; }
.links :slotted(a) { padding: 0.4rem 0; color: #4752c4; text-decoration: underline; text-underline-offset: 0.2em; }
:global(html.dark .bot-notes .links a) { color: #a9bbff; }
.links :slotted(a.add) { padding: 0.65rem 1.2rem; border-radius: 0.5rem; background: #4752c4; color: #fff; font-weight: 500; text-decoration: none; }
:global(html.dark .bot-notes .links a.add) { color: #fff; }
.links :slotted(a.add:hover) { background: #3c45a5; }
.links :slotted(a:focus-visible) { outline: 2px solid #5865f2; outline-offset: 3px; }
@media (max-width: 56rem) {
    .post { grid-template-columns: 44px minmax(0, 1fr); gap: 0 0.9rem; }
    .me { width: 44px; height: 44px; }
    .bot { display: none; }
}
</style>
