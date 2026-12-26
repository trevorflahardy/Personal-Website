<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue';
import { loadBenchy, type Toolpath } from './toolpath';

// Shown when WebGL is missing: the same toolpath seen from the side.
const props = defineProps<{ share: number }>();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let path: Toolpath | null = null;

const draw = () => {
    const ctx = canvas.value?.getContext('2d');
    if (!ctx || !path) return;
    ctx.clearRect(0, 0, 720, 600);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;
    const last = Math.max(1, Math.ceil(props.share * path.layers));
    for (let l = 0; l < last; l++) {
        const y = 597 - l * 2.2;
        ctx.strokeStyle = l % 2 ? '#ffe07a' : '#f3c84f';
        ctx.beginPath();
        for (let i = path.starts[l]; i < path.starts[l + 1]; i++) {
            ctx.moveTo(360 + path.lines[i * 4] * 11, y);
            ctx.lineTo(360 + path.lines[i * 4 + 2] * 11, y);
        }
        ctx.stroke();
    }
};
onMounted(async () => { path = await loadBenchy(); draw(); });
watch(() => props.share, draw);
</script>

<template>
    <div class="flat"><canvas ref="canvas" width="720" height="600" /></div>
</template>

<style scoped>
.flat { position: absolute; left: 6vw; bottom: 18%; width: min(42vw, 70vh); border-bottom: 1rem solid #7b5cff; }
canvas { display: block; width: 100%; }
@media (max-aspect-ratio: 95/100) { .flat { left: 15vw; width: 70vw; bottom: 60%; } }
</style>
