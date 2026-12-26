<script setup lang="ts">
import { computed } from 'vue';
import type { Machine } from './regex-engine';
import { links } from './regviz-data';

const props = defineProps<{ machine: Machine }>();

const labels = computed(() => [...new Set(props.machine.edges.map((e) => e.label))]);
const cell = (from: number, label: string) => props.machine.edges.filter((e) => e.from === from && e.label === label).map((e) => e.to + 1).join(', ');
</script>

<template>
    <div class="notes">
        <section class="sheet">
            <h2>The same machine, written down</h2>
            <p>This is all a computer keeps. Find the row for where you are, look under what you just read, and go to that state. A dash means the word is turned away.</p>
            <div class="scroller" tabindex="0" role="region" aria-label="Table of moves">
                <table>
                    <thead><tr><th scope="col">State</th><th v-for="l in labels" :key="l" scope="col">{{ l }}</th><th scope="col">Can end here</th></tr></thead>
                    <tbody>
                        <tr v-for="(s, i) in machine.states" :key="i">
                            <th scope="row">{{ i + 1 }}<template v-if="i === machine.start"> (start)</template></th>
                            <td v-for="l in labels" :key="l">{{ cell(i, l) || '–' }}</td>
                            <td>{{ s.accept ? 'Yes' : 'No' }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <section class="about">
            <h2>We built the real one in Rust</h2>
            <div class="prose">
                <p>RegViz was the final project for COT 4210, Automata Theory and Formal Languages, at the University of South Florida. I made it with <a :href="links.hung">Hung Tran</a>. We wrote the lexer, the parser and every conversion from scratch, because seeing the steps was the point.</p>
                <p>It’s a desktop app made with Iced. You type an expression, see its NFA, its DFA and the smallest DFA, and step through a string. It also compiles to WebAssembly, so it runs in a browser.</p>
                <p>The felt table up top is a separate version, written for this page. It reads the syntax most programmers know. The app uses textbook notation, where <code>a+b</code> means a or b and <code>\e</code> is the empty string.</p>
            </div>
            <ul class="links">
                <li><a :href="links.web">Open RegViz in the browser</a></li>
                <li><a :href="links.release">Releases</a></li>
                <li><a :href="links.repo">Source on GitHub</a></li>
                <li><a :href="links.papers">Proposal and report files</a></li>
            </ul>
        </section>
    </div>
</template>

<style scoped>
.notes { padding: clamp(4rem, 9vw, 8rem) clamp(1.25rem, 4vw, 3.5rem); display: grid; gap: clamp(5rem, 10vw, 9rem); }
.sheet > p { margin-top: 1.25rem; max-width: 40rem; }
.scroller { margin-top: 2rem; overflow-x: auto; }
table { border-collapse: collapse; min-width: min(100%, 34rem); font-variation-settings: "MONO" 1; font-variant-numeric: tabular-nums; }
th, td { padding: 0.6rem 1.75rem 0.6rem 0; text-align: left; white-space: nowrap; border-bottom: 1px solid color-mix(in srgb, var(--chalk) 22%, transparent); }
thead th { border-bottom: 3px solid var(--brass); }
th { font-weight: 500; }

.about { display: grid; grid-template-columns: 1fr 1.35fr; gap: 2rem clamp(1.5rem, 5vw, 5rem); }
.prose { max-width: 40rem; }
.prose > * + * { margin-top: 1rem; }
code { font: inherit; font-variation-settings: "MONO" 1; font-weight: 500; color: var(--brass); }
a { color: inherit; text-decoration: underline; text-decoration-color: var(--brass); text-decoration-thickness: 2px; text-underline-offset: 0.25em; }
.links { grid-column: 2; list-style: none; margin: 0; padding: 0; }
.links a { display: inline-flex; align-items: center; min-height: 2.75rem; font-size: 1.25rem; font-weight: 500; }
@media (max-width: 47rem) { .about { grid-template-columns: 1fr; } .links { grid-column: 1; } }
</style>
