<script setup lang="ts">
import { computed, ref } from "vue";
import { amountText, shoppingList, week } from "./recipes";

const picked = ref(new Set(["pasta", "pancakes"]));
const ticked = ref(new Set<string>());

const list = computed(() => shoppingList(week.filter((r) => picked.value.has(r.id))));
const items = computed(() => list.value.flatMap((section) => section.items));
const done = computed(() => items.value.filter((item) => ticked.value.has(item.name)).length);
const status = computed(() => {
    if (!items.value.length) return "Pick a recipe to start";
    const left = items.value.length - done.value;
    return left ? `${left} to go` : "Nothing left";
});

function flip(set: Set<string>, id: string) {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    return next;
}
</script>

<template>
    <div class="shopping">
        <div class="recipes" role="group" aria-label="Recipes for the week">
            <button v-for="recipe in week" :key="recipe.id" type="button" :aria-pressed="picked.has(recipe.id)" @click="picked = flip(picked, recipe.id)">
                <img :src="`/basta-app/${recipe.picture}-small.webp`" alt="" width="360" height="360" loading="lazy" />{{ recipe.title }}
                <i class="pi" :class="picked.has(recipe.id) ? 'pi-check' : 'pi-plus'" aria-hidden="true" />
            </button>
        </div>

        <div class="list">
            <div class="header">
                <h3>This week</h3>
                <p aria-live="polite">{{ status }}</p>
                <div class="bar"><span :style="{ transform: `scaleX(${items.length ? done / items.length : 0})` }" /></div>
            </div>
            <TransitionGroup tag="div" name="aisle" class="aisles">
                <section v-for="section in list" :key="section.aisle">
                    <h4>{{ section.aisle }}</h4>
                    <TransitionGroup tag="ul" name="aisle">
                        <li v-for="item in section.items" :key="item.name">
                            <button type="button" role="checkbox" :aria-checked="ticked.has(item.name)" @click="ticked = flip(ticked, item.name)">
                                <span class="tick"><i v-if="ticked.has(item.name)" class="pi pi-check" aria-hidden="true" /></span>
                                <span class="name">{{ item.name }}<small v-if="item.recipes.length > 1">For {{ item.recipes.length }} recipes</small></span>
                                <b>{{ amountText(item) }}</b>
                            </button>
                        </li>
                    </TransitionGroup>
                </section>
            </TransitionGroup>
        </div>
    </div>
</template>

<style scoped>
p, h3, h4, ul { margin: 0; padding: 0; }
.shopping { display: grid; gap: 1.5rem; }
.recipes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.recipes button { display: flex; align-items: center; gap: 0.6rem; min-height: 3.5rem; padding: 0.3rem 1.1rem 0.3rem 0.35rem; border-radius: 99px; background: var(--card); box-shadow: inset 0 0 0 1.5px var(--line); font-weight: 600; cursor: pointer; }
.recipes img { width: 2.9rem; height: 2.9rem; border-radius: 50%; object-fit: cover; }
.recipes i { font-size: 0.75rem; }
.recipes [aria-pressed="true"] { background: var(--ink); color: var(--paper); box-shadow: none; }

.header { padding: 1.3rem 1.5rem 1.4rem; border-radius: 24px; background: var(--butter); }
.header h3 { font-size: 1.5rem; font-weight: 650; letter-spacing: -0.02em; line-height: 1.25; }
.header p { color: var(--butter-text); }
.bar { height: 0.5rem; margin-top: 0.9rem; overflow: hidden; border-radius: 9px; background: var(--butter-deep); }
.bar span { display: block; height: 100%; border-radius: 9px; background: var(--cocoa); transform-origin: 0 0; transition: transform 350ms ease; }

/* Tall enough for a full week, so the page under it stays put. */
.aisles { min-height: 46rem; columns: 2; column-gap: 1.25rem; }
section { break-inside: avoid; padding-top: 1.3rem; }
h4 { margin: 0 0.3rem 0.5rem; font-size: 1.15rem; font-weight: 600; }
ul { overflow: hidden; border-radius: 20px; background: var(--card); box-shadow: var(--shadow); list-style: none; }
li + li { border-top: 1px solid var(--line); }
li button { display: flex; align-items: center; gap: 0.8rem; width: 100%; min-height: 3.3rem; padding: 0.35rem 1.1rem; text-align: left; cursor: pointer; }
.tick { display: grid; flex: none; place-items: center; width: 1.5rem; height: 1.5rem; border: 2px solid var(--ring); border-radius: 50%; font-size: 0.7rem; }
[aria-checked="true"] .tick { border-color: var(--accent); background: var(--accent); color: var(--card); }
[aria-checked="true"] .name { color: var(--soft); text-decoration: line-through; }
.name { flex: 1; line-height: 1.25; }
small { display: block; color: var(--accent); font-size: 0.95rem; }
b { font-weight: 600; white-space: nowrap; }
.aisle-enter-active { transition: opacity 350ms ease; }
.aisle-enter-from { opacity: 0; }

@media (max-width: 620px) { .aisles { min-height: 0; columns: 1; } }
</style>
