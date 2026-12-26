<script setup lang="ts">
import { computed, ref } from 'vue';
import { quiz } from './lessons';

const answers = ref<(number | null)[]>(quiz.map(() => null));
const graded = ref(false);
const score = computed(() => quiz.filter((q, i) => answers.value[i] === q.answer).length);
const left = computed(() => answers.value.filter((a) => a === null).length);
const again = () => { graded.value = false; answers.value = quiz.map(() => null); };
</script>

<template>
    <section class="sheet exam">
        <header>
            <p>CNT 4419, Secure Coding</p>
            <p>Name: <span class="hand">You</span></p>
        </header>
        <h2>Pop quiz</h2>
        <p>Four questions. The first lesson helps with the last one.</p>
        <p v-if="graded" class="grade hand" aria-live="polite">{{ score }}/{{ quiz.length }}</p>

        <ol>
            <li v-for="(q, i) in quiz" :key="q.ask">
                <fieldset :disabled="graded">
                    <legend>{{ q.ask }}</legend>
                    <label v-for="(o, k) in q.options" :key="o" :class="graded ? (k === q.answer ? 'right' : answers[i] === k ? 'wrong' : '') : ''">
                        <input v-model="answers[i]" type="radio" :name="`cnt-q${i}`" :value="k" />
                        <span class="bubble" aria-hidden="true">{{ 'ABC'[k] }}</span>{{ o }}
                    </label>
                </fieldset>
                <p v-if="graded" class="note hand">{{ answers[i] === q.answer ? 'Yes!' : `It’s ${'ABC'[q.answer]}.` }} {{ q.because }}</p>
            </li>
        </ol>
        <button v-if="!graded" type="button" :disabled="left > 0" @click="graded = true">{{ left ? `${left} left to answer` : 'Hand it in' }}</button>
        <button v-else type="button" @click="again">Take it again</button>
    </section>
</template>

<style scoped>
.exam { position: relative; rotate: -0.5deg; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem 2rem; padding-bottom: 0.6rem; border-bottom: 1px solid; }
.hand { font-family: var(--hand); font-size: 1.5em; line-height: 1.15; }
header .hand { display: inline-block; min-width: 7rem; border-bottom: 1px solid; color: #27408b; line-height: 0.9; }
h2 { margin-top: 2.2rem; font-size: 2.4rem; font-weight: 600; line-height: 1.1; }
.grade { position: absolute; top: 9rem; right: 9%; display: grid; place-items: center; width: 7.5rem; height: 6rem; border: 4px solid #c0281f; border-radius: 52% 48% 55% 45% / 48% 55% 45% 52%; color: #c0281f; font-size: 3.4rem; font-weight: 700; rotate: -9deg; }
ol { display: grid; gap: 1.9rem; margin: 2.2rem 0 0; padding: 0; list-style: none; counter-reset: q; }
li { padding-left: 1.7rem; counter-increment: q; }
legend::before { content: counter(q) "."; float: left; margin-left: -1.7rem; }
fieldset { margin: 0; padding: 0; border: 0; }
legend { padding: 0; margin-bottom: 0.5rem; text-wrap: pretty; }
label { display: flex; align-items: center; gap: 0.75rem; min-height: 2.75rem; cursor: pointer; }
fieldset:disabled label { cursor: default; }
input { position: absolute; opacity: 0; }
.bubble { flex: none; display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border: 1px solid #1b1b1a; border-radius: 50%; font-size: 0.9rem; line-height: 1; transition: background-color 160ms ease-out; }
input:checked + .bubble { background: #2f3138; color: #2f3138; }
input:focus-visible + .bubble { outline: 3px solid #a3271f; outline-offset: 3px; }
.right .bubble { box-shadow: 0 0 0 3px #fdfdfb, 0 0 0 5px #c0281f; }
.wrong { text-decoration: line-through 2px #c0281f; }
.note { margin-top: 0.4rem; color: #b3231b; }
button { min-height: 3rem; margin-top: 2.2rem; padding: 0 1.5rem; border: 1px solid #1b1b1a; background: #1b1b1a; color: #fff; font-size: 1.15rem; cursor: pointer; }
button:disabled { background: none; color: #55534e; border-color: #8d8a83; cursor: default; }
@media (max-width: 48rem) { .grade { top: auto; bottom: 1.5rem; right: 1.25rem; width: 6rem; height: 4.8rem; font-size: 2.6rem; } }
@media (prefers-reduced-motion: reduce) { .bubble { transition: none; } }
</style>
