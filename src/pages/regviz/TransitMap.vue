<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Machine } from './regex-engine';
import { layoutMap } from './map-layout';

const props = defineProps<{
    machine: Machine;
    upright?: boolean;
    /** The track the train is on and how far along it is, or the station it's stopped at. */
    train?: { track: number; at: number; station: number; letter: string; lost: boolean };
}>();

const map = computed(() => layoutMap(props.machine, props.upright));
const tracks = ref<SVGPathElement[]>([]);
const box = computed(() => { const { x, y, w, h } = map.value.box; return `${x} ${y} ${w} ${h}`; });

const spot = computed(() => {
    if (!props.train) return null;
    const { track, at, station } = props.train;
    const path = track >= 0 ? tracks.value[track] : null;
    if (path) { const p = path.getPointAtLength(path.getTotalLength() * at); return { x: p.x, y: p.y }; }
    return map.value.stations[station] ?? null;
});

// Small arrows either side of the letter show which way the track runs.
const arrows = computed(() => map.value.tracks.map(({ points }) => {
    const legs = points.slice(1).map((p, i) => ({ a: points[i], b: p, len: Math.hypot(p.x - points[i].x, p.y - points[i].y) }));
    const total = legs.reduce((sum, l) => sum + l.len, 0);
    let left = total * 0.5 + Math.min(0.55, total * 0.27);
    const leg = legs.find((l) => { if (left <= l.len) return true; left -= l.len; return false; }) ?? legs[legs.length - 1];
    const t = Math.min(1, left / leg.len);
    return `translate(${leg.a.x + (leg.b.x - leg.a.x) * t} ${leg.a.y + (leg.b.y - leg.a.y) * t}) rotate(${(Math.atan2(leg.b.y - leg.a.y, leg.b.x - leg.a.x) * 180) / Math.PI})`;
}));
const wide = (label: string) => Math.max(0.5, 0.26 + [...label].length * 0.17);
</script>

<template>
    <svg :viewBox="box" aria-hidden="true">
        <template v-for="(t, k) in map.tracks" :key="k">
            <path :d="t.d" class="casing" :class="{ thin: !machine.edges[k].set }" />
            <path ref="tracks" :d="t.d" class="track" :class="machine.edges[k].set ? `line-${t.color % 5}` : 'free'" />
        </template>
        <path v-for="(a, k) in arrows" :key="`a${k}`" d="M-.07 -.09 .05 0 -.07 .09" :transform="a" class="arrow" :class="{ dark: !machine.edges[k].set }" />
        <template v-for="(t, k) in map.tracks" :key="`l${k}`">
            <g v-if="machine.edges[k].set" :class="`line-${t.color % 5}`">
                <rect :x="t.label.x - wide(machine.edges[k].label) / 2" :y="t.label.y - 0.25" :width="wide(machine.edges[k].label)" height="0.5" rx="0.25" class="bullet" />
                <text :x="t.label.x" :y="t.label.y + 0.115">{{ machine.edges[k].label }}</text>
            </g>
        </template>
        <g v-for="(p, s) in map.stations" :key="`s${s}`">
            <circle :cx="p.x" :cy="p.y" :r="machine.states[s].accept ? 0.36 : 0.2" class="stop" />
            <circle v-if="machine.states[s].accept" :cx="p.x" :cy="p.y" r="0.19" class="end" />
        </g>
        <g v-if="spot && train" class="train" :class="{ lost: train.lost }">
            <circle :cx="spot.x" :cy="spot.y" r="0.34" />
            <text :x="spot.x" :y="spot.y + 0.13">{{ train.letter }}</text>
        </g>
    </svg>
</template>

<style scoped>
svg { display: block; overflow: visible; }
path { fill: none; stroke-linejoin: round; }
.casing { stroke: var(--ground); stroke-width: 0.32; }
.casing.thin { stroke-width: 0.12; }
.track { stroke: var(--line); stroke-width: 0.2; }
.track.free { stroke: var(--ink); stroke-width: 0.07; stroke-dasharray: 0.13 0.09; }
.arrow { stroke: #fff; stroke-width: 0.045; }
.arrow.dark { stroke: var(--ink); }
.bullet { fill: var(--line); stroke: var(--ground); stroke-width: 0.07; }
text { fill: #fff; font-size: 0.34px; font-weight: 600; text-anchor: middle; }
.stop { fill: var(--ground); stroke: var(--ink); stroke-width: 0.09; }
.end { fill: var(--ink); }
.train circle { fill: #111; stroke: #fff; stroke-width: 0.07; }
.train.lost circle { fill: #d3222a; }
.train text { font-size: 0.38px; }
.line-0 { --line: #0b5cb8; }
.line-1 { --line: #d3222a; }
.line-2 { --line: #00813c; }
.line-3 { --line: #b44a00; }
.line-4 { --line: #7d3a96; }
</style>
