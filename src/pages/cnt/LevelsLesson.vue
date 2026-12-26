<script setup lang="ts">
import { computed, ref } from 'vue';
import { judge, levels, models, type Model, type Move } from './lessons';

const model = ref<Model>('blp');
const tried = ref<{ move: Move; level: number } | null>(null);
const verdict = computed(() => tried.value && judge(model.value, tried.value.move, tried.value.level));
</script>

<template>
    <section class="levels">
        <div class="chalk">
            <h2>Lesson 2. You work on the middle floor</h2>
            <p>Every floor has files. Two old security models disagree about which ones you can touch. Pick a model, then try to read or write on each floor.</p>
        </div>
        <div class="models" role="group" aria-label="Security model">
            <button v-for="(m, id) in models" :key="id" type="button" :aria-pressed="model === id" @click="model = id"><strong>{{ m.name }}</strong> {{ m.goal }}</button>
        </div>

        <div class="tower">
            <div v-for="(name, i) in levels" :key="name" class="floor">
                <svg v-if="i === 1" viewBox="0 0 40 70" aria-hidden="true"><path d="M20 23v24M20 47 9 67M20 47l11 20M20 30 7 40M20 30l13-8" /><circle cx="20" cy="13" r="9" /></svg>
                <p>{{ name }} floor<span v-if="i === 1">, that’s you</span></p>
                <div>
                    <button v-for="move in (['read', 'write'] as Move[])" :key="move" type="button"
                        :class="tried?.level === i && tried.move === move ? (verdict!.ok ? 'yes' : 'no') : ''"
                        :aria-label="`${move === 'read' ? 'Read from' : 'Write to'} the ${name.toLowerCase()} floor`"
                        @click="tried = { move, level: i }">{{ move === 'read' ? 'Read' : 'Write' }}</button>
                </div>
            </div>
            <p class="verdict chalk" aria-live="polite">
                <template v-if="verdict"><strong :class="{ no: !verdict.ok }">{{ verdict.ok ? 'Allowed.' : 'Not allowed.' }}</strong> {{ verdict.why }}</template>
                <template v-else>Go on, try a door.</template>
            </p>
        </div>
    </section>
</template>

<style scoped>
.levels { display: grid; grid-template: auto 1fr / 1fr 1.25fr; gap: 1.8rem clamp(2rem, 6vw, 7rem); }
h2 { font-size: clamp(2.3rem, 3.3vw, 3.2rem); font-weight: 600; line-height: 1; color: var(--yellow); text-wrap: balance; }
h2 + p { margin-top: 1rem; max-width: 24em; }
.models { display: grid; gap: 0.8rem; align-content: start; max-width: 27rem; }
button { cursor: pointer; }
.models button { padding: 0.7rem 1.2rem 0.8rem; border: 2px solid rgb(241 244 236 / 0.7); border-radius: 22px 8px 20px 9px / 9px 20px 8px 22px; text-align: left; line-height: 1.1; transition: background-color 160ms ease-out; }
.models strong { display: block; font-size: 1.9rem; font-weight: 700; }
.models button[aria-pressed="true"] { background: var(--chalk); color: #20392f; }

.tower { grid-area: 1 / 2 / span 2; }
.floor { display: flex; align-items: center; gap: 1rem; min-height: 7.2rem; padding: 0.8rem 1.6rem; border: 3px solid var(--chalk); border-radius: 10px 4px 9px 5px / 4px 9px 5px 10px; }
.floor + .floor { margin-top: -3px; }
.floor:first-child { margin-top: 3.4rem; position: relative; }
/* The roof */
.floor:first-child::before { content: ""; position: absolute; inset: auto -1rem 100%; height: 3.2rem; background: var(--chalk); clip-path: polygon(0 100%, 50% 0, 100% 100%, calc(100% - 14px) 100%, 50% 4px, 14px 100%); }
.floor > p { font-size: 2rem; font-weight: 600; }
.floor > p span { color: var(--yellow); }
.floor div { display: flex; gap: 0.6rem; margin-left: auto; }
.floor button { min-width: 5.4rem; min-height: 3rem; border: 2px solid rgb(241 244 236 / 0.7); border-radius: 18px 6px 16px 7px / 7px 16px 6px 18px; font-size: 1.55rem; transition: background-color 160ms ease-out; }
.floor .yes { background: var(--yellow); border-color: var(--yellow); color: #20392f; }
.floor .no { background: var(--pink); border-color: var(--pink); color: #3a1512; }
svg { height: 5rem; fill: none; stroke: var(--yellow); stroke-width: 3; stroke-linecap: round; }
.verdict { min-height: 5.2rem; margin-top: 1.2rem; font-size: 1.85rem; }
.verdict strong { color: var(--yellow); }
.verdict strong.no { color: var(--pink); }

@media (max-width: 60rem) {
    .levels { grid-template: none / minmax(0, 1fr); }
    .tower { grid-area: auto; }
    .floor { flex-wrap: wrap; gap: 0.3rem 0.8rem; padding: 0.8rem 1rem; }
    .floor > p { font-size: 1.7rem; }
    .floor button { min-width: 4.4rem; }
    svg { height: 3.4rem; }
}
@media (prefers-reduced-motion: reduce) { button { transition: none !important; } }
</style>
