<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { quiz } from './lessons';

const at = ref(0);
const picked = ref<number | null>(null);
const score = ref(0);
const heading = useTemplateRef<HTMLElement>('heading');
const q = computed(() => quiz[at.value]);

const pick = (i: number) => {
    if (picked.value !== null) return;
    picked.value = i;
    if (i === q.value.answer) score.value++;
};
const move = async (to: number) => {
    if (to === 0) score.value = 0;
    at.value = to;
    picked.value = null;
    await nextTick();
    heading.value?.focus({ preventScroll: true });
};
</script>

<template>
    <section class="quiz">
        <template v-if="q">
            <p class="count">Question {{ at + 1 }} of {{ quiz.length }}</p>
            <h2 ref="heading" tabindex="-1">{{ q.ask }}</h2>
            <div class="options">
                <button v-for="(o, i) in q.options" :key="o" type="button" :aria-disabled="picked !== null"
                    :class="picked === null ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'other'" @click="pick(i)">{{ o }}</button>
            </div>
            <div class="after" aria-live="polite">
                <p v-if="picked !== null"><strong>{{ picked === q.answer ? 'Right.' : `It’s “${q.options[q.answer]}”.` }}</strong> {{ q.because }}</p>
            </div>
            <button v-if="picked !== null" type="button" class="next" @click="move(at + 1)">{{ at + 1 < quiz.length ? 'Next question' : 'See how you did' }}</button>
        </template>
        <template v-else>
            <p class="count">All done</p>
            <h2 ref="heading" tabindex="-1">You got {{ score }} of {{ quiz.length }}</h2>
            <div class="after"><p>{{ score === quiz.length ? 'You’d do fine on the midterm.' : 'The notes cover all of these.' }} The site can write you more questions, on any chapter.</p></div>
            <button type="button" class="next" @click="move(0)">Start over</button>
        </template>
    </section>
</template>

<style scoped>
.quiz { min-height: 40rem; padding: clamp(4rem, 9vw, 8rem) var(--side); }
.quiz > * { max-width: 62rem; }
.count { font-weight: 500; }
h2 { margin-top: 0.8rem; font-size: clamp(1.7rem, 3.2vw, 2.9rem); line-height: 1.15; outline: none !important; }
.options { display: grid; gap: 0.6rem; margin-top: 2rem; }
button { cursor: pointer; }
.options button { min-height: 3.75rem; padding: 0.6rem 1.25rem; border-radius: 0.7rem; background: var(--code); text-align: left; font-size: 1.25rem; font-weight: 500; transition: background-color 160ms ease-out, transform 120ms ease-out; }
.options button[aria-disabled="true"] { cursor: default; }
.options .right { background: var(--green); color: var(--on-green); }
.options .wrong { background: var(--red); color: #fff; }
.options .other { opacity: 0.55; }
@media (hover: hover) { .options button[aria-disabled="false"]:hover { background: var(--code-hover); } }
.after { min-height: 3.5rem; margin-top: 1.4rem; font-size: 1.2rem; }
.next { min-height: 3.25rem; margin-top: 0.8rem; padding: 0 1.5rem; border-radius: 0.7rem; background: var(--ink); color: var(--paper); font-weight: 500; font-size: 1.1rem; }
.options button[aria-disabled="false"]:active, .next:active { transform: scale(0.98); }
@media (prefers-reduced-motion: reduce) { button { transition: none !important; } }
</style>
