<script setup lang="ts">
import type { Agent } from './order';

defineProps<{ request: string; jobs: (Agent & { home: boolean })[] }>();
</script>

<template>
    <div class="receipt">
        <p class="name">KEW</p>
        <p class="center">example order</p>
        <hr />
        <p class="request">“{{ request }}”</p>
        <hr />
        <ul>
            <li v-for="job in jobs" :key="job.id"><span>1 {{ job.id }}</span><span>{{ job.home ? 'AT HOME' : 'API' }}</span><small>{{ job.does }}</small></li>
            <li><span>1 Claude</span><span>API</span><small>{{ jobs.length ? 'plans it, checks the results' : 'does this one alone' }}</small></li>
        </ul>
        <hr />
        <p class="total"><span>JOBS AT HOME</span><span>{{ jobs.filter((j) => j.home).length }}</span></p>
        <p class="total"><span>JOBS BILLED</span><span>{{ jobs.filter((j) => !j.home).length + 1 }}</span></p>
        <div class="bars" aria-hidden="true" />
    </div>
</template>

<style scoped>
.receipt {
    --ink: #2a2a2d;
    --tooth: 0.62em;

    width: 21.5em;
    padding: 6em 1.8em 2.6em;
    background: linear-gradient(90deg, rgb(70 74 60 / 0.13), transparent 9% 88%, rgb(70 74 60 / 0.16)), linear-gradient(#f1f0ea, #fbfaf6 30%, #f8f7f2 88%, #e9e8e0);
    color: var(--ink);
    font: 1em/1.45 "Departure Mono", ui-monospace, monospace;
    mask: linear-gradient(#000 0 0) 0 0 / 100% calc(100% - var(--tooth)) no-repeat, conic-gradient(from 135deg at top, #000 90deg, transparent 0) 0 100% / calc(2 * var(--tooth)) var(--tooth) repeat-x;
}
p, ul { margin: 0; padding: 0; }
.name { font-size: 2.1em; line-height: 1.1; text-align: center; }
.center { text-align: center; }
hr { margin: 0.8em 0; border: 0; border-top: 0.12em dashed rgb(42 42 45 / 0.55); }
.request { overflow-wrap: anywhere; }
li { display: grid; grid-template-columns: 1fr auto; list-style: none; }
li + li { margin-top: 0.4em; }
small { grid-column: 1 / -1; padding-left: 1.6em; color: #5b5b5e; font-size: 0.86em; }
.total { display: flex; justify-content: space-between; font-size: 1.5em; line-height: 1.25; }
.bars { height: 2.6em; margin: 1.2em 0.4em 0; background: repeating-linear-gradient(90deg, var(--ink) 0 3px, transparent 0 5px, var(--ink) 0 6px, transparent 0 11px, var(--ink) 0 15px, transparent 0 17px, var(--ink) 0 19px, transparent 0 25px); }
</style>
