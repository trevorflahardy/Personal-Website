<script setup lang="ts">
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/instrument-sans/wght-italic.css';
import '@fontsource-variable/martian-mono';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import { useLenis } from '@/composables/useLenis';
import PullLine from './PullLine.vue';
import SlowReader from './SlowReader.vue';

useLenis();
</script>

<template>
    <article class="docuflow">
        <PullLine />

        <section class="what">
            <h2>Docs that can do things</h2>
            <div>
                <p>Docuflow turns a folder of files into a documentation site. The files are MDX, which is Markdown with React components inside. So a page can hold a chart, a sum or a button that works, right next to the words about it.</p>
                <p>You don’t need any of that to start. Write plain Markdown, and add code when a page needs it.</p>
            </div>
            <img src="/docuflow-docs.png" alt="A Docuflow documentation page, with a list of pages on the left and the headings of the page on the right" loading="lazy" />
        </section>

        <section class="mine">
            <div class="intro">
                <h2>Then I wrote my own parser</h2>
                <p>Docuflow runs on the parser that comes with MDX, and it’s a good one. But I wanted to know what happens between typing two stars and seeing bold text, so in the summer of 2024 I built my own, mostly for fun. Here it is, slowed right down.</p>
            </div>
            <SlowReader />
        </section>

        <section class="next">
            <h2>What’s left to teach it</h2>
            <div>
                <p>Mine reads headings, paragraphs, bold and italic. It doesn’t know lists, links, images or code yet, so it isn’t running the site yet. One day I’d like it to, code and all.</p>
                <p class="links">
                    <a href="https://github.com/trevorflahardy/docuflow" target="_blank" rel="noopener">See Docuflow on GitHub</a>
                    <a href="https://github.com/trevorflahardy/docuflow/tree/custom-md-parser/src/parser" target="_blank" rel="noopener">Read my parser</a>
                </p>
            </div>
        </section>
    </article>
</template>

<style scoped>
.docuflow {
    --night: #1c1d24;
    --paper: #fdfdfb;
    --ink: #17181d;
    --orange: #ff8a5c;
    --handle: #f0531c;
    --sun: var(--orange);
    --side: clamp(1.4rem, 5.5vw, 5rem);

    overflow-x: clip;
    background: var(--paper);
    color: var(--ink);
    font-family: "Instrument Sans Variable", system-ui, sans-serif;
    font-size: 1.25rem;
    line-height: 1.5;
}
:global(.dark .docuflow) { --night: #0e0f13; --paper: #24262f; --ink: #f1f1ee; }
p { margin: 0; }
h2 { max-width: 9em; margin: 0; font: 500 clamp(2.5rem, 5vw, 4.8rem) / 1 "Newsreader Variable", serif; letter-spacing: -0.035em; text-wrap: balance; }
.what, .next { display: grid; grid-template-columns: 1fr 1.2fr; gap: 1.8rem 5rem; padding: clamp(5rem, 13vh, 9rem) var(--side); }
.what div, .next div { max-width: 35rem; }
p + p { margin-top: 1.2rem; }
img { grid-column: 1 / -1; width: 100%; height: auto; margin-top: 2rem; border-radius: 0.6rem; box-shadow: 0 0 0 1px rgb(23 24 29 / 0.14); }
.mine { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; padding: 4rem var(--side) 2rem; background: var(--night); color: #fff; }
.intro { display: grid; grid-template-columns: 1fr 1.2fr; gap: 1rem 5rem; margin-bottom: 2rem; }
.intro p { max-width: 35rem; }
.links { display: flex; flex-wrap: wrap; gap: 0.5rem 2.2rem; }
.links a { color: inherit; font-weight: 600; text-decoration: underline; text-decoration-color: var(--handle); text-decoration-thickness: 3px; text-underline-offset: 0.25em; }
a:focus-visible { outline: 3px solid var(--handle); outline-offset: 4px; }
@media (max-width: 860px) { .what, .next, .intro { grid-template-columns: 1fr; } .docuflow { font-size: 1.15rem; } }
</style>
