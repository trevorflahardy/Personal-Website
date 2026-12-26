<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { table } from "@/worlds/state";
import type { WorldCopy } from "./stops";

const props = defineProps<{ copy: WorldCopy }>();

const press = () => {
    table.presses++;
    if (props.copy.holds) table.hold = true;
    table.wake();
};
const release = () => {
    table.hold = false;
    table.wake();
};
const onKey = (event: KeyboardEvent) => {
    if (!event.repeat) press();
};
onBeforeUnmount(release);
</script>

<template>
    <div class="flex h-full flex-col items-start p-6">
        <h2 class="text-2xl font-semibold tracking-tight text-white">{{ copy.title }}</h2>
        <p class="mt-2 text-[0.9375rem] leading-relaxed text-white/80">{{ copy.body }}</p>
        <button type="button" class="action mt-auto" @pointerdown="press" @pointerup="release" @pointerleave="release"
            @pointercancel="release" @contextmenu.prevent @keydown.space.prevent="onKey" @keydown.enter.prevent="onKey" @keyup="release">
            {{ copy.action }}
        </button>
    </div>
</template>

<style scoped>
.action {
    padding: 0.6rem 1.1rem;
    border-radius: 99px;
    font-size: 0.9375rem;
    font-weight: 500;
    color: #1c1c1e;
    background: rgb(255 255 255 / 0.92);
    cursor: pointer;
    user-select: none;
    touch-action: none;
    transition: transform 160ms ease-out, background 160ms ease-out;
}

.action:hover {
    background: #fff;
}

.action:active {
    transform: scale(0.96);
}

html:not(.dark) .action {
    color: #fff;
    background: rgb(28 28 30 / 0.88);
}
</style>
