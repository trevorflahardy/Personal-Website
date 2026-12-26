<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { byId } from './family';
import { layoutFamily, threadLine } from './family-layout';
import { findPath } from './relationship';

// Shown when WebGL is missing: the same tree, drawn flat.
const props = defineProps<{ from: string; to: string | null; members: Set<string>; thread: boolean }>();
const emit = defineEmits<{ place: [id: string, x: number, y: number, radius: number, shown: number] }>();

const box = useTemplateRef<SVGSVGElement>('box');
const size = ref({ w: 1000, h: 700 });
const tall = computed(() => size.value.w / size.value.h < 0.95);
const family = computed(() => layoutFamily(tall.value));
const fit = computed(() => {
    const { w, h } = size.value;
    const top = h * (tall.value ? 0.155 : 0.075);
    const base = h * (tall.value ? 0.565 : 0.7);
    const scale = Math.min((base - top) / (family.value.top + 1.85), (w * 0.88) / (family.value.width + 0.7));
    return { scale, x: w / 2, y: base - 1.55 * scale };
});
const X = (x: number) => fit.value.x + x * fit.value.scale;
const Y = (y: number) => fit.value.y - y * fit.value.scale;
const limbs = computed(() => [...family.value.branches]
    .filter(([id]) => props.members.has(id))
    .map(([id, [a, b, c, d]]) => ({
        id, width: [0, 0.2, 0.13, 0.085, 0.06][family.value.spots.get(id)!.generation] * fit.value.scale,
        d: `M${X(a.x)} ${Y(a.y)}C${X(b.x)} ${Y(b.y)} ${X(c.x)} ${Y(c.y)} ${X(d.x)} ${Y(d.y)}`,
    })));
const line = computed(() => (props.to && props.thread
    ? threadLine(findPath(props.from, props.to), family.value).line.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')
    : ''));

const place = () => {
    for (const [id, s] of family.value.spots) emit('place', id, X(s.x), Y(s.y), 0.265 * fit.value.scale, props.members.has(id) ? 1 : 0);
};
let observer: ResizeObserver | null = null;
onMounted(() => {
    observer = new ResizeObserver(([e]) => { size.value = { w: e.contentRect.width, h: e.contentRect.height }; });
    observer.observe(box.value!);
});
onBeforeUnmount(() => observer?.disconnect());
watch([size, () => props.members], place, { flush: 'post', immediate: true });
</script>

<template>
    <svg ref="box" class="flat" aria-hidden="true">
        <ellipse :cx="fit.x" :cy="size.h * 1.18" :rx="size.w * 0.9" :ry="size.h * (tall ? 0.67 : 0.49)" class="hill" />
        <path class="limb" :d="`M${X(0)} ${Y(-1.6)}V${Y(0)}`" :stroke-width="0.3 * fit.scale" />
        <path v-for="l in limbs" :key="l.id" class="limb" :d="l.d" :stroke-width="l.width" />
        <polyline v-if="line" class="thread" :points="line" />
        <g v-for="[id, s] in family.spots" :key="id">
            <circle v-if="members.has(id)" :cx="X(s.x)" :cy="Y(s.y)" :r="0.265 * fit.scale" :fill="byId.get(id)!.shirt" class="disc" />
        </g>
    </svg>
</template>

<style scoped>
.flat { position: absolute; inset: 0; width: 100%; height: 100%; background: var(--sky); }
.hill { fill: var(--hill); }
.limb { fill: none; stroke: #6b4354; stroke-linecap: round; }
.thread { fill: none; stroke: #e8344e; stroke-width: 5; stroke-linejoin: round; stroke-linecap: round; }
.disc { stroke: #fffaf0; stroke-width: 4; }
</style>
