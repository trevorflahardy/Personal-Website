<script setup lang="ts">
import { computed, ref } from 'vue';
import { judge, levels, models, type Model, type Move } from './lessons';

const model = ref<Model>('blp');
const tried = ref<{ move: Move; level: number } | null>(null);
const verdict = computed(() => tried.value && judge(model.value, tried.value.move, tried.value.level));
</script>

<template>
    <section class="levels">
        <div class="intro">
            <h2>You work on the middle floor</h2>
            <p>Every floor has files. Two old security models disagree about which ones you can touch. Pick a model, then try to read or write on each floor.</p>
            <div class="models" role="group" aria-label="Security model">
                <button v-for="(m, id) in models" :key="id" type="button" :aria-pressed="model === id" @click="model = id"><strong>{{ m.name }}</strong>{{ m.goal }}</button>
            </div>
        </div>

        <div class="tower">
            <div v-for="(name, i) in levels" :key="name" class="floor" :class="{ here: i === 1 }">
                <p>{{ name }} <span v-if="i === 1">You are here</span></p>
                <div>
                    <button v-for="move in (['read', 'write'] as Move[])" :key="move" type="button"
                        :class="tried?.level === i && tried.move === move ? (verdict!.ok ? 'yes' : 'no') : ''"
                        :aria-label="`${move === 'read' ? 'Read from' : 'Write to'} the ${name.toLowerCase()} floor`"
                        @click="tried = { move, level: i }">{{ move === 'read' ? 'Read' : 'Write' }}</button>
                </div>
            </div>
            <p class="verdict" aria-live="polite">
                <template v-if="verdict"><strong>{{ verdict.ok ? 'Allowed.' : 'Not allowed.' }}</strong> {{ verdict.why }}</template>
                <template v-else>Nothing tried yet.</template>
            </p>
        </div>
    </section>
</template>

<style scoped>
.levels { display: grid; grid-template-columns: 1fr 1.15fr; gap: clamp(2rem, 6vw, 7rem); align-items: center; padding: clamp(4rem, 9vw, 8rem) var(--side); background: var(--green-deep); color: #f3fbf7; }
h2 { font-size: clamp(2.25rem, 4.4vw, 4rem); }
.intro > p { margin-top: 1.2rem; max-width: 30rem; }
.models { display: grid; gap: 0.6rem; margin-top: 1.8rem; max-width: 26rem; }
.models button { padding: 0.8rem 1.1rem; border-radius: 0.7rem; text-align: left; background: rgba(255, 255, 255, 0.1); cursor: pointer; transition: background-color 160ms ease-out; }
.models strong { display: block; font-size: 1.25rem; }
.models button[aria-pressed="true"] { background: #f3fbf7; color: #0f3a2c; }

.floor { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.4rem 1.5rem; background: #1d6b52; border-bottom: 0.6rem solid #0a2a20; }
.floor:first-child { border-radius: 1rem 1rem 0 0; margin-inline: 3rem; }
.floor:nth-child(2) { margin-inline: 1.5rem; }
.floor.here { background: #f3fbf7; color: #0f3a2c; }
.floor p { font-size: 1.4rem; font-weight: 500; }
.floor p span { margin-left: 0.6rem; font-weight: 500; font-size: 1.1rem; }
.floor div { display: flex; gap: 0.5rem; }
.floor button { min-width: 5rem; min-height: 2.9rem; border-radius: 0.6rem; background: #0a2a20; color: #fff; font-weight: 500; cursor: pointer; transition: background-color 160ms ease-out, transform 120ms ease-out; }
.floor button:active { transform: scale(0.95); }
.floor .yes { background: #b9f3d6; color: #0a2a20; outline: 3px solid #0a2a20; }
.floor .no { background: #b83a35; }
.verdict { min-height: 5.5rem; margin-top: 1.5rem; font-size: 1.3rem; line-height: 1.4; }

@media (max-width: 56rem) {
    .levels { grid-template-columns: minmax(0, 1fr); }
    .floor, .floor:first-child, .floor:nth-child(2) { margin-inline: 0; padding: 1rem; }
    .floor p span { display: block; margin: 0; }
    .floor button { min-width: 4.4rem; }
}
@media (prefers-reduced-motion: reduce) { button { transition: none !important; } }
</style>
