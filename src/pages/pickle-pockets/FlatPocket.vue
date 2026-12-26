<script setup lang="ts">
// Shown when WebGL is missing. Same three slots, drawn flat.
defineProps<{ loaded: number; clipped: boolean; colour: string }>();

const slots = [{ x: 120, y: 200 }, { x: 200, y: 200 }, { x: 160, y: 269 }];
const outward = [150, 30, 270];
const holes = [[0, 0], [15, 6], [-14, 8], [4, 17], [-4, -17], [14, -12], [-17, -9]];
const cradle = (i: number) => {
    const { x, y } = slots[i];
    const at = (deg: number) => {
        const a = (deg * Math.PI) / 180;
        return `${x + Math.cos(a) * 39} ${y - Math.sin(a) * 39}`;
    };
    return `M${at(outward[i] + 58)}A39 39 0 1 0 ${at(outward[i] - 58)}`;
};
</script>

<template>
    <svg class="flat" viewBox="60 0 200 330" aria-hidden="true">
        <rect x="145" y="0" width="30" height="66" fill="#1f2933" />
        <g :transform="clipped ? '' : 'translate(0 14)'">
            <rect x="138" y="54" width="44" height="98" rx="21" fill="none" stroke="#c4cad0" stroke-width="8" />
            <path d="M152 172V150a8 8 0 0 1 16 0v22" fill="none" :stroke="colour" stroke-width="7" />
            <g v-for="(s, i) in slots" :key="i">
                <g v-if="i < loaded" :transform="`translate(${s.x} ${s.y})`">
                    <circle r="36" fill="#d3ec15" />
                    <circle v-for="[x, y] in holes" :key="`${x}${y}`" :cx="x * 1.4" :cy="y * 1.4" r="3.6" fill="#7f8f0a" />
                </g>
                <path :d="cradle(i)" fill="none" :stroke="colour" stroke-width="7" stroke-linecap="round" />
            </g>
        </g>
    </svg>
</template>

<style scoped>
.flat { position: absolute; top: 0; left: 50%; height: 74%; translate: -50%; }
</style>
