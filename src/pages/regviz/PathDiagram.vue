<script setup lang="ts">
import { computed } from 'vue';
import type { Machine } from './regex-engine';
import { layoutMachine } from './map-layout';

const props = defineProps<{
    machine: Machine;
    upright?: boolean;
    /** Plain names for the states and arrows, when we have them. Arrows are keyed "from-to". */
    names?: string[];
    labels?: Record<string, string>;
    /** Where the text has been so far. */
    trail?: { here: number[]; states: Set<number>; edges: Set<number>; stuck: boolean };
}>();

const R = 0.3;
const layout = computed(() => layoutMachine(props.machine, props.upright, props.names && !props.upright ? 2.3 : 1.9));
const box = computed(() => {
    const { x, y, w, h } = layout.value.box;
    // Room for the names: under each circle, or to its left on a phone.
    return props.names ? (props.upright ? `${x - 1.4} ${y} ${w + 2.9} ${h}` : `${x} ${y - 0.3} ${w} ${h + 0.75}`) : `${x} ${y} ${w} ${h}`;
});

const arrows = computed(() => props.machine.edges.map((e, k) => {
    const { points: all, d, label } = layout.value.tracks[k];
    const points = all.filter((p, i) => !i || Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) > 0.01);
    const a = layout.value.states[e.from];
    const b = layout.value.states[e.to];
    const text = props.labels?.[`${e.from}-${e.to}`] ?? e.label;
    const point = (from: { x: number; y: number }) => {
        const turn = Math.atan2(b.y - from.y, b.x - from.x);
        return `translate(${b.x - Math.cos(turn) * (R + 0.05)} ${b.y - Math.sin(turn) * (R + 0.05)}) rotate(${(turn * 180) / Math.PI})`;
    };
    if (e.from === e.to) {
        const side = props.upright ? Math.sign(points[2].x - a.x) : Math.sign(points[2].y - a.y);
        const at = (along: number, out: number) => (props.upright ? { x: a.x + side * out, y: a.y + along } : { x: a.x + along, y: a.y + side * out });
        const [p, q, r, s] = [at(-0.15, 0.26), at(-0.5, 0.98), at(0.5, 0.98), at(0.17, 0.31)];
        const far = at(0, 0.94);
        const turn = (Math.atan2(s.y - r.y, s.x - r.x) * 180) / Math.PI;
        return { d: `M${p.x} ${p.y}C${q.x} ${q.y} ${r.x} ${r.y} ${s.x} ${s.y}`, tip: `translate(${s.x} ${s.y}) rotate(${turn})`, text, x: far.x + (props.upright ? side * 0.02 : 0), y: far.y + (props.upright ? 0.05 : side > 0 ? 0.14 : 0), anchor: props.upright ? (side > 0 ? 'start' : 'end') : 'middle' };
    }
    const straight = points.length === 2;
    return {
        d, tip: point(points[points.length - 2]), text,
        x: label.x + (straight && props.upright ? 0.14 : 0), y: label.y + (straight && !props.upright ? -0.12 : 0.05),
        anchor: straight && props.upright ? 'start' : 'middle',
    };
}));
</script>

<template>
    <svg :viewBox="box" :class="{ upright, named: names }" aria-hidden="true">
        <g v-for="(a, k) in arrows" :key="k" class="arrow" :class="{ on: trail?.edges.has(k), free: !machine.edges[k].set }">
            <path :d="a.d" />
            <path d="M-.13 -.09 0 0 -.13 .09" :transform="a.tip" class="tip" />
        </g>
        <g v-for="(p, s) in layout.states" :key="`s${s}`" class="state" :class="{ on: trail?.states.has(s), here: trail?.here.includes(s), stuck: trail?.stuck && trail.here.includes(s) }">
            <circle :cx="p.x" :cy="p.y" :r="R" />
            <circle v-if="machine.states[s].accept" :cx="p.x" :cy="p.y" :r="R - 0.07" class="inner" />
            <text v-if="names" :x="upright ? p.x - 0.5 : p.x" :y="upright ? p.y + 0.06 : p.y + 0.66" :text-anchor="upright ? 'end' : 'middle'">{{ names[s] }}</text>
        </g>
        <text v-for="(a, k) in arrows" :key="`t${k}`" :x="a.x" :y="a.y" :text-anchor="a.anchor" class="label" :class="{ on: trail?.edges.has(k) }">{{ machine.edges[k].set ? a.text : '' }}</text>
    </svg>
</template>

<style scoped>
svg { display: block; overflow: visible; }
path { fill: none; stroke: var(--line); stroke-width: 0.018; stroke-linejoin: round; transition: stroke 0.25s; }
.free path:not(.tip) { stroke-dasharray: 0.07 0.06; }
.on path { stroke: var(--blue); stroke-width: 0.028; }
circle { fill: var(--ground); stroke: var(--line); stroke-width: 0.018; transition: fill 0.25s, stroke 0.25s; }
.on circle { stroke: var(--blue); stroke-width: 0.028; }
.here circle { fill: var(--blue); }
.here .inner { stroke: var(--ground); }
.stuck circle { fill: var(--red); stroke: var(--red); }
.stuck .inner { stroke: var(--ground); }
text { fill: var(--ink); font-size: 0.19px; }
.label { fill: var(--quiet); font-size: 0.23px; paint-order: stroke; stroke: var(--ground); stroke-width: 0.09; stroke-linejoin: round; }
.named .label { font-size: 0.165px; }
.upright text { font-size: 0.29px; }
.upright .label { font-size: 0.26px; }
.label.on { fill: var(--blue); }
</style>
