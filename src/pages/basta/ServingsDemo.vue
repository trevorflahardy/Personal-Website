<script setup lang="ts">
import { computed, ref } from "vue";
import { amountText, pasta } from "./recipes";

const serves = ref(pasta.serves);
const ticked = ref(new Set<string>());
const lines = computed(() => pasta.ingredients.map((line) => ({
    ...line,
    text: amountText({ unit: line.unit, amount: line.amount && (line.amount * serves.value) / pasta.serves }),
})));

function toggle(name: string) {
    const next = new Set(ticked.value);
    if (!next.delete(name)) next.add(name);
    ticked.value = next;
}
</script>

<template>
    <div class="recipe">
        <div class="serves">
            <p aria-live="polite">Serves <b>{{ serves }}</b></p>
            <div class="stepper">
                <button type="button" aria-label="Two fewer servings" :disabled="serves <= 2" @click="serves -= 2"><i class="pi pi-minus" aria-hidden="true" /></button>
                <button type="button" aria-label="Two more servings" :disabled="serves >= 12" @click="serves += 2"><i class="pi pi-plus" aria-hidden="true" /></button>
            </div>
        </div>
        <ul>
            <li v-for="line in lines" :key="line.name">
                <button type="button" class="line" role="checkbox" :aria-checked="ticked.has(line.name)" @click="toggle(line.name)">
                    <span class="tick"><i v-if="ticked.has(line.name)" class="pi pi-check" aria-hidden="true" /></span>
                    <span class="name">{{ line.name }}<small v-if="line.note">{{ line.note }}</small></span>
                    <b :key="line.text">{{ line.text }}</b>
                </button>
            </li>
        </ul>
    </div>
</template>

<style scoped>
p, ul { margin: 0; padding: 0; }
.recipe { overflow: hidden; border-radius: 24px; background: var(--card); box-shadow: var(--shadow); }
.serves { display: flex; align-items: center; justify-content: space-between; padding: 1.1rem 1.2rem 1.1rem 1.5rem; background: var(--butter); }
.serves p { font-size: 1.35rem; }
.serves b { display: inline-block; min-width: 1.4em; font-variant-numeric: tabular-nums; }
.stepper { display: flex; gap: 0.5rem; }
.stepper button { display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; background: var(--press); color: #1a120f; cursor: pointer; transition: transform 200ms ease; }
.stepper button:active { transform: scale(0.93); }
.stepper button:disabled { opacity: 0.35; cursor: default; }
ul { padding: 0.3rem 0; list-style: none; }
li + li { border-top: 1px solid var(--line); }
.line { display: flex; align-items: center; gap: 1rem; width: 100%; min-height: 3.7rem; padding: 0.4rem 1.5rem; text-align: left; cursor: pointer; }
.tick { display: grid; flex: none; place-items: center; width: 1.6rem; height: 1.6rem; border: 2px solid var(--ring); border-radius: 50%; font-size: 0.75rem; }
[aria-checked="true"] .tick { border-color: var(--accent); background: var(--accent); color: var(--card); }
[aria-checked="true"] .name { color: var(--soft); text-decoration: line-through; }
.name { flex: 1; line-height: 1.25; }
small { display: block; color: var(--soft); font-size: 0.95rem; }
b { font-weight: 600; font-variant-numeric: tabular-nums; }
.line > b { animation: tip 350ms cubic-bezier(0.2, 1.3, 0.4, 1); }
@keyframes tip { from { opacity: 0; transform: translateY(0.5rem); } }
@media (prefers-reduced-motion: reduce) { .line > b { animation: none; } }
</style>
