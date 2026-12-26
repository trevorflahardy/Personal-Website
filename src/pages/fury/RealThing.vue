<script setup lang="ts">
import { about, pages } from './club-night';
</script>

<template>
    <section class="real">
        <h2>The real ones look like this</h2>
        <div class="strip">
            <figure v-for="p in pages" :key="p.id" :class="p.id">
                <div class="panel"><img :src="p.img" :width="p.w" :height="p.h" :alt="p.alt" loading="lazy" /></div>
                <figcaption><strong>{{ p.command }}</strong> {{ p.text }}</figcaption>
            </figure>
        </div>
    </section>

    <section class="story">
        <div>
            <h2>Why a school needed its own bot</h2>
            <p>I was the lead student of the esports club at Florida Virtual School. We wanted a busy gaming community, and the school wanted moderation, organized teams and someone accountable. I couldn’t find a bot made for that, so I wrote one.</p>
            <p>It grew past our server. Other schools can invite Fury to theirs.</p>
            <p>Fury is written in Python with discord.py. It keeps its records in PostgreSQL, runs as a systemd service, and checks requested images with NudeNet before a moderator sees them.</p>
            <div class="links">
                <a href="https://github.com/trevorflahardy/Fury-Bot" target="_blank" rel="noreferrer">Read the code</a>
                <a href="https://discord.com/oauth2/authorize?client_id=808814834326044732&scope=bot+applications.commands" target="_blank" rel="noreferrer">Invite Fury</a>
                <a href="https://github.com/users/trevorflahardy/projects/12/views/1" target="_blank" rel="noreferrer">See what’s planned</a>
            </div>
        </div>
        <figure>
            <div class="panel"><img :src="about.img" :width="about.w" :height="about.h" :alt="about.alt" loading="lazy" /></div>
            <figcaption>Fury describing itself, nine months after its last restart. The numbers are from the day I took the screenshot.</figcaption>
        </figure>
    </section>
</template>

<style scoped>
.real, .story { padding: clamp(4rem, 9vw, 8rem) clamp(1.25rem, 5vw, 5rem); }
.real { background: var(--paper); border-top: 5px solid var(--line); }
.real > * { max-width: 76rem; margin-inline: auto; }
h2 { font-size: clamp(2.4rem, 5vw, 4.5rem); max-width: 14ch; margin-inline: 0; }
.real h2 { max-width: 76rem; }

/* A comic page: panels keep their own shapes and lock together. */
.strip { display: grid; grid-template-columns: 1.25fr 1fr; gap: 2rem; margin-top: 3rem; align-items: start; }
.scrim { grid-column: 1; }
.photo { grid-column: 2; grid-row: 1 / span 2; }
.team { grid-column: 1; grid-row: 2; }
.infractions { grid-column: 1 / -1; display: grid; grid-template-columns: 1.25fr 1fr; gap: 2rem; align-items: end; }
.panel { border: 5px solid var(--line); border-radius: 1.4rem; overflow: hidden; background: #1c1b20; }
.panel img { display: block; width: 100%; height: auto; }
figcaption { margin-top: 0.8rem; font-size: 1.15rem; font-weight: 400; max-width: 34ch; }
figcaption strong { display: block; font-size: 1.5rem; }

.story { display: grid; grid-template-columns: 1fr 1.1fr; gap: clamp(2rem, 5vw, 5rem); align-items: center; background: var(--cyan); color: #1a1426; }
.story > div > p { margin-top: 1.2rem; max-width: 38rem; font-weight: 400; }
.story .panel { rotate: 2deg; border-color: #1a1426; }
.story figcaption { margin-top: 1.6rem; }
.links { display: flex; flex-wrap: wrap; gap: 0.7rem; margin-top: 1.8rem; }
.links a { display: inline-flex; align-items: center; min-height: 3rem; padding: 0.2rem 1.2rem 0; border: 4px solid #1a1426; border-radius: 1.1rem; background: #fff; color: #1a1426; font-weight: 500; transition: transform 120ms ease-out; }
.links a:first-child { background: #1a1426; color: #fff; }
.links a:active { transform: scale(0.96); }

@media (max-width: 52rem) {
    .strip, .infractions, .story { grid-template-columns: minmax(0, 1fr); }
    .strip > * { grid-column: 1 !important; grid-row: auto !important; }
    .infractions { gap: 0; }
}
@media (prefers-reduced-motion: reduce) { .links a { transition: none; } }
</style>
