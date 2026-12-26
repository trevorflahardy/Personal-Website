<script setup lang="ts">
import { computed } from 'vue';
import { RADIUS, layoutMachine, tileWidth } from './machine-layout';
import type { Machine } from './regex-engine';

// The same machine without WebGL.
const props = defineProps<{ machine: Machine; active: number[]; upright: boolean }>();
const layout = computed(() => layoutMachine(props.machine, props.upright));
const box = computed(() => {
    const { x0, y0, x1, y1 } = layout.value.box;
    return `${x0 - 0.3} ${y0 - 0.3} ${x1 - x0 + 0.6} ${y1 - y0 + 0.6}`;
});
</script>

<template>
    <svg class="flat" :viewBox="box" aria-hidden="true">
        <defs>
            <marker id="regviz-tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="var(--brass)" /></marker>
        </defs>
        <path v-for="(r, k) in layout.routes" :key="`e${k}`" :d="`M${r.a.x} ${r.a.y}C${r.b.x} ${r.b.y} ${r.c.x} ${r.c.y} ${r.d.x} ${r.d.y}`" class="rod" marker-end="url(#regviz-tip)" />
        <g v-for="(r, k) in layout.routes" :key="`l${k}`">
            <rect :x="r.label.x - tileWidth(machine.edges[k].label) / 2" :y="r.label.y - 0.21" :width="tileWidth(machine.edges[k].label)" height="0.42" rx="0.08" class="tile" />
            <text :x="r.label.x" :y="r.label.y + 0.09" class="print small">{{ machine.edges[k].label }}</text>
        </g>
        <g v-for="(n, s) in layout.nodes" :key="`s${s}`">
            <circle v-if="machine.states[s].accept" :cx="n.x" :cy="n.y" :r="RADIUS + 0.08" class="ring" />
            <circle :cx="n.x" :cy="n.y" :r="RADIUS" class="tile" :class="{ here: active.includes(s) }" />
            <text :x="n.x" :y="n.y + 0.15" class="print">{{ s + 1 }}</text>
        </g>
    </svg>
</template>

<style scoped>
.flat { width: 100%; height: 100%; }
.rod { fill: none; stroke: var(--brass); stroke-width: 0.07; }
.ring { fill: none; stroke: var(--brass); stroke-width: 0.09; }
.tile { fill: var(--ivory); }
.tile.here { fill: #ff8f86; }
.print { fill: #17352a; font-size: 0.45px; font-weight: 500; text-anchor: middle; }
.print.small { font-size: 0.25px; }
</style>
