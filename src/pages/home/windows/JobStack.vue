<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { glassMode } from "@/glass/registry";
import { table } from "@/worlds/state";
import { jobs } from "../work-data";
import { keepDrawing } from "./state";

/** How many earlier jobs show behind the one in front. */
const BEHIND = 2;

const chosen = ref(0);

// Later jobs have moved past the visitor. Earlier ones wait further back.
const place = (i: number) => {
    const d = i - chosen.value;
    if (d < 0) return { transform: "translateY(22%) scale(1.16)", opacity: 0, zIndex: 20 };
    return {
        transform: `translateY(calc(${-d} * var(--strip))) scale(${1 - Math.min(d, BEHIND + 1) * 0.075})`,
        opacity: d > BEHIND ? 0 : 1,
        zIndex: 10 - d,
    };
};
/** A job on its way out gives up its glass to the next one, so the two panes never cut through each other. */
const depth = (i: number) => (i < chosen.value ? BEHIND + 2 : i - chosen.value);
const hidden = (i: number) => i < chosen.value || i > chosen.value + BEHIND;

let stopDrawing = () => {};
const settle = () => {
    stopDrawing();
    stopDrawing = keepDrawing(() => table.wake(), 900);
};
const choose = (i: number) => {
    const next = Math.min(jobs.length - 1, Math.max(0, i));
    if (next === chosen.value) return;
    chosen.value = next;
    settle();
};

const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") choose(chosen.value + 1);
    else if (event.key === "ArrowLeft") choose(chosen.value - 1);
};

// Fingers can also swipe through the years.
let start: PointerEvent | null = null;
const onDown = (event: PointerEvent) => {
    start = event.pointerType === "touch" ? event : null;
};
const onUp = (event: PointerEvent) => {
    if (!start) return;
    const dx = event.clientX - start.clientX;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(event.clientY - start.clientY)) choose(chosen.value - Math.sign(dx));
    start = null;
};

const links = [
    { name: "Email", href: "mailto:trevorflahardy@gmail.com", icon: "pi-envelope" },
    { name: "GitHub", href: "https://github.com/trevorflahardy", icon: "pi-github" },
    { name: "LinkedIn", href: "https://www.linkedin.com/in/trevorflahardy/", icon: "pi-linkedin" },
];

onMounted(() => {
    window.addEventListener("keydown", onKey);
    settle();
});
onBeforeUnmount(() => {
    window.removeEventListener("keydown", onKey);
    stopDrawing();
});
</script>

<template>
    <section class="past" aria-labelledby="worked">
        <h2 id="worked">Where I’ve worked</h2>
        <div class="stack" @pointerdown="onDown" @pointerup="onUp">
            <article v-for="(job, i) in jobs" :key="job.company" v-glass-pane="{ radius: 34 }" class="job" :class="{ 'job--front': i === chosen, 'glass-thick': glassMode === 'css' }"
                :style="place(i)" :data-glass-off="hidden(i) ? '' : undefined" :data-glass-back="depth(i)" :inert="i !== chosen">
                <h3>{{ job.company }}</h3>
                <div class="rest">
                    <p class="role">{{ job.role }}</p>
                    <p class="period">{{ job.period }}</p>
                    <p class="summary">{{ job.summary }}</p>
                    <p class="figure"><strong>{{ job.figure }}</strong> {{ job.caption }}</p>
                    <a v-if="job.url" :href="job.url" target="_blank" rel="noopener" class="site">Visit site<i class="pi pi-arrow-up-right" aria-hidden="true" /></a>
                </div>
            </article>
            <!-- The strips of earlier jobs, which bring them forward. -->
            <button v-for="d in Math.min(BEHIND, jobs.length - 1 - chosen)" :key="d" type="button" class="strip" tabindex="-1" aria-hidden="true"
                :style="{ top: `calc(${-d} * var(--strip))` }" @click="choose(chosen + d)" />
        </div>
        <ol class="dates" aria-label="Go back in time">
            <li v-for="(job, i) in jobs" :key="job.company">
                <button type="button" :aria-current="i === chosen ? 'true' : undefined" :aria-label="`${job.company}, from ${job.since}`" @click="choose(i)"><span class="long">{{ job.since }}</span><span class="short">{{ job.since.replace(" 20", " ’") }}</span></button>
            </li>
        </ol>
        <nav v-glass-pane="{ radius: 28 }" class="hello" :class="{ 'glass-thick': glassMode === 'css' }" aria-label="Say hello">
            <span>Say hello</span>
            <a v-for="link in links" :key="link.name" :href="link.href"><i class="pi" :class="link.icon" aria-hidden="true" />{{ link.name }}</a>
        </nav>
    </section>
</template>

<style scoped>
.past {
    --strip: 3.6rem;
    /* Inner margin, and how much bigger the front job's name is. */
    --pad: 3.2rem;
    --grow: 2;
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: auto minmax(0, 30rem) auto / minmax(0, 54rem) auto;
    column-gap: 3rem;
    align-content: center;
    justify-content: center;
    /* Clear of the stop menu and its names. */
    padding: 0 calc(var(--bleed) + 6rem) 0.75rem calc(var(--bleed) + 1rem);
    color: #fff;
}

h2 {
    grid-column: 1;
    margin-bottom: calc(var(--strip) * 2 + 1rem);
    text-align: center;
    font-size: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    text-shadow: 0 1px 14px rgb(0 0 0 / 0.45);
}

.stack {
    position: relative;
    grid-area: 2 / 1;
}

.job {
    position: absolute;
    inset: 0;
    border-radius: 34px;
    overflow: hidden;
    transform-origin: 50% 0;
    transition: transform 760ms cubic-bezier(0.32, 0.72, 0, 1), opacity 420ms ease;
}

h3 {
    padding: 0.95rem var(--pad) 0;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.025em;
    transform-origin: 0 0;
    white-space: nowrap;
    transition: transform 760ms cubic-bezier(0.32, 0.72, 0, 1);
}

.job--front h3 {
    transform: translate(calc(var(--pad) * (1 - var(--grow))), 0.3rem) scale(var(--grow));
}

.rest {
    position: absolute;
    inset: 6.6rem 3.4rem 2.4rem var(--pad);
    display: flex;
    flex-direction: column;
    opacity: 0;
    transition: opacity 220ms ease;
}

.job--front .rest {
    opacity: 1;
    transition: opacity 420ms ease 260ms;
}

.role {
    font-size: 1.5rem;
    line-height: 1.3;
}

.period {
    margin-top: 0.2rem;
    font-size: 1.0625rem;
    color: rgb(255 255 255 / 0.78);
}

.summary {
    margin-top: 1.4rem;
    max-width: 44rem;
    font-size: 1.3125rem;
    line-height: 1.5;
    text-wrap: pretty;
}

.figure {
    margin-top: auto;
    font-size: 1.1875rem;
}

.figure strong {
    margin-right: 0.6rem;
    font-size: 3rem;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.035em;
}

.site {
    position: absolute;
    right: 0;
    bottom: 0.2rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 1.1rem;
    border-radius: 99px;
    font-size: 0.9375rem;
    background: rgb(255 255 255 / 0.14);
    transition: background 180ms ease;
}

.site:hover {
    background: rgb(255 255 255 / 0.26);
}

.site .pi {
    font-size: 0.7rem;
}

.strip {
    position: absolute;
    left: 8%;
    right: 8%;
    height: var(--strip);
    z-index: 30;
    cursor: pointer;
}

.dates {
    grid-column: 2;
    grid-row: 2;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-end;
    padding: 0.5rem 0;
    /* Keeps the stack still while the chosen date grows. */
    width: 8.5rem;
}

.dates button {
    padding: 0.5rem 0;
    font-size: 1.0625rem;
    white-space: nowrap;
    color: rgb(255 255 255 / 0.8);
    text-shadow: 0 1px 8px rgb(0 0 0 / 0.75);
    transform-origin: 100% 50%;
    cursor: pointer;
    transition: transform 420ms cubic-bezier(0.32, 0.72, 0, 1), color 200ms ease;
}

.dates button:hover,
.dates button[aria-current] {
    color: #fff;
}

.dates button[aria-current] {
    font-weight: 600;
    transform: scale(1.55);
}

.short {
    display: none;
}

.hello {
    grid-column: 1;
    justify-self: center;
    display: flex;
    align-items: center;
    gap: 1.5rem;
    margin-top: 1.1rem;
    padding: 0.8rem 1.6rem;
    border-radius: 28px;
    font-size: 0.9375rem;
}

.hello span {
    font-weight: 600;
}

.hello a {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: rgb(255 255 255 / 0.88);
}

.hello a:hover {
    color: #fff;
}

@container (max-width: 60rem) {
    .past {
        --strip: 2.6rem;
        --pad: 1.6rem;
        --grow: 1.5;
        grid-template: auto minmax(0, 29rem) auto auto / minmax(0, 1fr);
        padding: 0 var(--bleed) 0.75rem;
    }

    h2 {
        margin-bottom: calc(var(--strip) * 2 + 0.7rem);
        font-size: 1.5rem;
    }

    h3 {
        padding-top: 0.7rem;
        font-size: 1.0625rem;
    }

    .rest {
        /* Leaves room for the stop menu on the right. */
        inset: 4.2rem 2.3rem 1.3rem var(--pad);
    }

    .role {
        font-size: 1.125rem;
    }

    .period {
        font-size: 0.9375rem;
    }

    .summary {
        margin-top: 0.9rem;
        font-size: 1rem;
    }

    .figure {
        font-size: 0.9375rem;
    }

    .figure strong {
        font-size: 2.25rem;
    }

    .dates {
        grid-area: 3 / 1;
        flex-direction: row;
        width: auto;
        padding: 0.6rem 0 0;
    }

    .dates button {
        min-height: 2.75rem;
        padding: 0 0.3rem;
        font-size: 0.8125rem;
        transform-origin: 50% 50%;
    }

    .dates button[aria-current] {
        transform: scale(1.15);
    }

    .long {
        display: none;
    }

    .short {
        display: inline;
    }

    .hello {
        gap: 1rem;
        margin-top: 0.35rem;
        padding: 0.7rem 1.1rem;
        font-size: 0.875rem;
    }

    .hello span {
        display: none;
    }
}

@container (max-width: 34rem) {
    .figure {
        /* Beside the link. */
        max-width: calc(100% - 7.5rem);
        line-height: 1.3;
    }

    .figure strong {
        display: block;
    }
}

/* Short screens, such as a phone on its side. */
@container (max-height: 40rem) {
    .past {
        --strip: 2.2rem;
        --grow: 1.5;
    }

    h2 {
        margin-bottom: calc(var(--strip) * 2 + 0.4rem);
        font-size: 1.25rem;
    }

    h3 {
        padding-top: 0.5rem;
    }

    .rest {
        inset-block: 4rem 0.9rem;
    }

    .role {
        font-size: 1.0625rem;
    }

    .period {
        font-size: 0.875rem;
    }

    .summary {
        margin-top: 0.4rem;
        font-size: 0.9375rem;
        line-height: 1.4;
    }

    .figure strong {
        font-size: 1.75rem;
    }

    .dates button {
        padding-block: 0.2rem;
    }

    .hello {
        margin-top: 0.4rem;
        padding-block: 0.5rem;
    }
}

/* A phone on its side has room for the panes and the dates. */
@container (max-height: 25rem) {
    .past {
        --strip: 1.6rem;
        padding-right: 5rem;
    }

    h2,
    .hello {
        position: absolute;
        clip-path: inset(50%);
        width: 1px;
        height: 1px;
        overflow: hidden;
    }

    .stack {
        margin-top: calc(var(--strip) * 2);
    }

    h3 {
        padding-top: 0.2rem;
    }

    .rest {
        inset-block: 2.6rem 0.6rem;
    }

    .period {
        margin: 0;
    }

    .summary {
        margin-top: 0.2rem;
    }

    .figure {
        display: none;
    }

    .site {
        top: -2.2rem;
        bottom: auto;
    }
}

@media (prefers-reduced-motion: reduce) {
    .job,
    h3,
    .rest,
    .job--front .rest,
    .dates button {
        transition: none;
    }
}
</style>
