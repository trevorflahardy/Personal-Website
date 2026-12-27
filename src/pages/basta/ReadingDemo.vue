<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { prefersStillness } from "./noodle";
import { sources, type Source } from "./sources";

const root = useTemplateRef<HTMLElement>("root");
const source = ref<Source>(sources[0]!);
/** How many pieces have been read. */
const read = ref(0);

const kept = computed(() => source.value.pieces.slice(0, read.value).flatMap((piece) => piece.keep ?? []));
const title = computed(() => kept.value.find((k) => k.kind === "title")?.text);
const ingredients = computed(() => kept.value.filter((k) => k.kind === "ingredient"));
const steps = computed(() => kept.value.filter((k) => k.kind === "step"));
const isDone = computed(() => read.value >= source.value.pieces.length);

let timer = 0;
function start() {
    clearTimeout(timer);
    if (prefersStillness()) {
        read.value = source.value.pieces.length;
        return;
    }
    read.value = 0;
    const next = () => {
        read.value += 1;
        if (!isDone.value) timer = window.setTimeout(next, 420);
    };
    timer = window.setTimeout(next, 700);
}
function pick(next: Source) {
    source.value = next;
    start();
}

let observer: IntersectionObserver | null = null;
onMounted(() => {
    observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        observer?.disconnect();
        start();
    }, { threshold: 0.35 });
    observer.observe(root.value!);
});
onBeforeUnmount(() => {
    clearTimeout(timer);
    observer?.disconnect();
});
</script>

<template>
    <div ref="root" class="reading">
        <div class="pick" role="group" aria-label="Where the recipe is">
            <button v-for="s in sources" :key="s.id" type="button" :aria-pressed="s.id === source.id" @click="pick(s)">{{ s.tab }}</button>
        </div>

        <div class="pair">
            <div class="source" :class="source.id">
                <p class="heading">{{ source.heading }}</p>
                <p class="words">
                    <template v-for="(piece, i) in source.pieces" :key="`${source.id}${i}`">
                        <span :class="{ read: i < read, kept: piece.keep, [`is-${piece.keep?.kind ?? 'rest'}`]: true }">{{ piece.text }}</span>{{ " " }}
                    </template>
                </p>
            </div>

            <div class="card">
                <h3>{{ title ?? "Reading…" }}</h3>
                <TransitionGroup tag="ul" name="line">
                    <li v-for="line in ingredients" :key="source.id + line.text"><span>{{ line.text }}</span><b>{{ line.amount }}</b></li>
                </TransitionGroup>
                <TransitionGroup tag="ol" name="line">
                    <li v-for="line in steps" :key="source.id + line.text">{{ line.text }}</li>
                </TransitionGroup>
            </div>
        </div>

        <p class="how">{{ source.how }}</p>
    </div>
</template>

<style scoped>
p, h3, ul, ol { margin: 0; padding: 0; }
.pick { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1.5rem; }
.pick button { min-height: 2.75rem; padding: 0 1.2rem; border-radius: 99px; background: var(--card); box-shadow: inset 0 0 0 1.5px var(--line); font-weight: 600; cursor: pointer; }
.pick button[aria-pressed="true"] { background: var(--ink); color: var(--paper); box-shadow: none; }
.pair { display: grid; grid-template-columns: 1.15fr 1fr; align-items: start; gap: 1.5rem; }
.source, .card { min-height: 33rem; border-radius: 24px; box-shadow: var(--shadow); }

.source { padding: 1.8rem; background: #fff; color: #1b1b1b; font-size: 1.1rem; line-height: 1.75; }
.heading { margin-bottom: 0.9rem; font-weight: 600; }
.words span { border-radius: 5px; -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: color 400ms ease, background-color 400ms ease, box-shadow 400ms ease; }
.words .read.is-rest { color: #767676; }
.words .read.kept { background: #ffe3ae; box-shadow: 0 0 0 0.2em #ffe3ae; }
.page { font-family: Georgia, "Times New Roman", serif; }
.page .heading { font-size: 1.5rem; font-weight: 400; }
.page .is-title, .book .is-title { display: block; width: fit-content; margin: 0.5rem 0; font-size: 1.5rem; line-height: 1.3; }
.page .is-ingredient, .book .is-ingredient { display: block; width: fit-content; margin: 0.35rem 0; }
.book { background: #f6efdf; font-family: "Iowan Old Style", Palatino, Georgia, serif; }
.book .heading { display: none; }
.book .is-step { display: block; margin: 0.6rem 0; }

.card { padding: 1.7rem 1.8rem; background: var(--card); }
h3 { padding-bottom: 0.9rem; font-size: 1.5rem; font-weight: 650; letter-spacing: -0.02em; line-height: 1.25; }
ul, ol { list-style: none; }
ul li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.68rem 0; border-top: 1px solid var(--line); }
b { font-weight: 600; white-space: nowrap; }
ol { counter-reset: step; border-top: 1px solid var(--line); }
ol li { display: grid; grid-template-columns: 1.6rem 1fr; padding-top: 0.9rem; line-height: 1.4; counter-increment: step; }
ol li::before { content: counter(step); color: var(--cocoa); font-weight: 650; }
.how { max-width: 40rem; min-height: 7.5rem; margin-top: 2rem; }

.line-enter-active { transition: opacity 350ms ease, transform 450ms cubic-bezier(0.2, 1.3, 0.4, 1); }
.line-enter-from { opacity: 0; transform: translateX(-1.5rem); }

@media (max-width: 760px) {
    .pair { grid-template-columns: 1fr; }
    .source { min-height: 0; padding: 1.3rem; font-size: 1rem; }
    .card { min-height: 29rem; padding: 1.4rem 1.3rem; }
    .pick button { padding: 0 0.95rem; }
}
@media (prefers-reduced-motion: reduce) { .line-enter-active, .words span { transition: none; } }
</style>
