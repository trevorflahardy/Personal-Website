<script setup lang="ts">
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/instrument-sans/wght-italic.css';
import '@fontsource-variable/martian-mono';
import { useLenis } from '@/composables/useLenis';
import SlowReader from './SlowReader.vue';

useLenis();
</script>

<template>
    <article class="docuflow">
        <header class="hero">
            <div class="intro">
                <h1>Docuflow</h1>
                <p>Docuflow turns Markdown files into a documentation site. Something has to read the Markdown and work out what every symbol means. I wanted to write that part myself, mostly for fun. Here’s my parser, slowed right down.</p>
            </div>
            <SlowReader />
        </header>

        <section class="why">
            <h2>There were plenty of parsers already</h2>
            <div>
                <p>I didn’t need another one. I wanted to know what happens between typing two stars and seeing bold text, and the best way I know to learn something like that is to build it.</p>
                <p>It turns out a parser spends a lot of time looking ahead. Two stars might start something bold, or they might just be two stars. It can’t know until it finds the other end.</p>
                <p>I started it in the summer of 2024. It reads headings, paragraphs, bold and italic. Lists, code blocks, links and images are still on the list.</p>
            </div>
        </section>

        <section class="site">
            <h2>The parser is for this</h2>
            <p>Docuflow turns a folder of Markdown files into a documentation site. The site works, and for now it runs on MDX, a parser somebody else wrote. Mine lives on its own branch until it can take over.</p>
            <img src="/docuflow-docs.png" alt="A Docuflow documentation page, with a list of pages on the left and the headings of the page on the right" loading="lazy" />
            <p class="links">
                <a href="https://github.com/trevorflahardy/docuflow/tree/custom-md-parser/src/parser" target="_blank" rel="noopener">Read my parser</a>
                <a href="https://github.com/trevorflahardy/docuflow" target="_blank" rel="noopener">See Docuflow on GitHub</a>
            </p>
        </section>
    </article>
</template>

<style scoped>
.docuflow {
    --blue: #2438d6;
    --sun: #ffd23f;
    --night: #17206b;
    --side: clamp(1.5rem, 5.5vw, 5rem);

    overflow-x: clip;
    background: var(--blue);
    color: #fff;
    font-family: "Instrument Sans Variable", system-ui, sans-serif;
    font-size: 1.15rem;
    line-height: 1.5;
}
.docuflow p { margin: 0; }
h1, h2 { margin: 0; font-family: "Bricolage Grotesque Variable", sans-serif; }
h1 { font-size: clamp(3rem, 5.2vw, 4.8rem); font-weight: 750; letter-spacing: -0.045em; line-height: 0.95; }

.hero { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; padding: 5rem var(--side) 2rem; }
.intro { display: grid; grid-template-columns: 1fr minmax(0, 36rem); align-items: start; gap: 1rem 3rem; margin-bottom: clamp(0.5rem, 3vh, 2.5rem); }
.intro p { font-size: 1.2rem; }

.why, .site { display: grid; grid-template-columns: 1fr 1.25fr; gap: 2rem 5rem; padding: clamp(5rem, 13vh, 9rem) var(--side); }
.why { background: var(--sun); color: var(--night); font-size: 1.4rem; line-height: 1.45; }
.why h2, .site h2 { max-width: 9em; font-size: clamp(2.3rem, 4.4vw, 4.2rem); font-weight: 600; letter-spacing: -0.04em; line-height: 1; text-wrap: balance; }
.why div { max-width: 34rem; }
.why p + p { margin-top: 1.3rem; }

.site { background: #f3f4fb; color: var(--night); }
.site p { max-width: 34rem; font-size: 1.3rem; }
.site img { grid-column: 1 / -1; width: 100%; height: auto; margin-top: 1.5rem; border-radius: 0.8rem; box-shadow: 0 0 0 1px rgb(23 32 107 / 0.14); }
.links { display: flex; flex-wrap: wrap; grid-column: 1 / -1; gap: 0.5rem 2.2rem; }
.links a { color: var(--blue); font-weight: 600; text-decoration: underline; text-underline-offset: 0.25em; }
a:focus-visible { outline: 3px solid var(--blue); outline-offset: 4px; }

@media (max-width: 860px) {
    .intro, .why, .site { grid-template-columns: 1fr; }
    .why, .site { gap: 1.8rem; }
    .why { font-size: 1.2rem; }
    .site p { font-size: 1.15rem; }
}
:global(.dark .site) { background: #11153d; color: #eef0ff; }
:global(.dark .site a) { color: #aab4ff; }
</style>
