<script setup lang="ts">
import { preview } from './chai-content';
</script>

<template>
    <section class="real">
        <figure>
            <img :src="preview.img" width="930" height="1084" :alt="preview.alt" loading="lazy" />
        </figure>
        <div>
            <h2>A real locker is a lot bigger</h2>
            <p>This is Chai in Discord, drawing 2,061 cosmetics in 7.8 seconds. Each colored band is a rarity, and the dropdown under the picture filters it.</p>
        </div>
    </section>

    <section class="how">
        <h2>Who does what when you type /locker</h2>
        <ol>
            <li>
                <h3>Python listens</h3>
                <p>The bot is written with discord.py. It handles commands, buttons and account linking, and keeps accounts and privacy settings in PostgreSQL. It finds your cosmetics, applies your filters, and passes the list on.</p>
            </li>
            <li>
                <h3>Rust draws</h3>
                <p>A separate API, built on Axum, lays the pictures out across several threads. The merging is done by <a href="https://github.com/trevorflahardy/image-merger" target="_blank" rel="noreferrer">image-merger</a>, a crate I wrote for this. Redis remembers cosmetics that people ask for often.</p>
            </li>
            <li>
                <h3>Discord shows it</h3>
                <p>The finished picture goes back to the bot, which posts it as a reply. Every part runs in its own Docker container, and new features reach a few servers before the rest.</p>
            </li>
        </ol>
        <p class="more"><a href="https://github.com/users/trevorflahardy/projects/11" target="_blank" rel="noreferrer">See what I’m planning next</a></p>
    </section>
</template>

<style scoped>
.real { display: grid; grid-template-columns: minmax(0, 38rem) minmax(0, 1fr); gap: clamp(2rem, 5vw, 5rem); align-items: center; padding: clamp(3rem, 8vw, 7rem) clamp(1.25rem, 5vw, 5rem); }
.real img { display: block; width: 100%; height: auto; border-radius: 1.75rem; }
h2 { font-size: clamp(2.5rem, 5vw, 4.75rem); }
.real p { margin-top: 1.4rem; font-size: 1.25rem; max-width: 30rem; }

.how { padding: clamp(4rem, 9vw, 8rem) clamp(1.25rem, 5vw, 5rem); background: var(--violet); color: #fff; }
.how h2 { max-width: 13ch; }
ol { list-style: none; margin: clamp(2.5rem, 6vw, 5rem) 0 0; padding: 0; }
li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 1rem 3rem; align-items: baseline; }
li + li { margin-top: clamp(2.5rem, 5vw, 4rem); }
h3 { font-size: clamp(2rem, 3.6vw, 3.25rem); }
li p { max-width: 42rem; font-size: 1.2rem; }
.how a { color: #fff; font-weight: 500; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 0.2em; }
.more { margin-top: clamp(2.5rem, 5vw, 4rem); font-size: 1.2rem; }
.more a { display: inline-block; padding: 0.6rem 0; }

@media (max-width: 52rem) {
    .real, li { grid-template-columns: minmax(0, 1fr); }
}
</style>
