<script setup lang="ts">
import type { Piece } from './read-line';

defineProps<{ pieces: Piece[]; mode: 'boxes' | 'page' }>();

const NAMES = { heading: 'Heading', paragraph: 'Paragraph', bold: 'Bold', italic: 'Italic', text: 'Text' };
const TAGS = { heading: 'h3', paragraph: 'p', bold: 'strong', italic: 'em', text: 'span' };
</script>

<template>
    <template v-for="(piece, i) in pieces" :key="i">
        <template v-if="mode === 'page'">
            <template v-if="piece.kind === 'text'">{{ piece.text }}</template>
            <component :is="TAGS[piece.kind]" v-else :data-level="piece.level"><PieceView :pieces="piece.children!" mode="page" /></component>
        </template>
        <span v-else-if="piece.kind === 'text'" class="text">{{ piece.text }}</span>
        <span v-else class="box" :class="{ open: piece.open }">
            <small>{{ NAMES[piece.kind] }}<template v-if="piece.level && piece.level > 1"> {{ piece.level }}</template></small>
            <PieceView :pieces="piece.children!" mode="boxes" />
        </span>
    </template>
</template>

<style scoped>
.box, .text { display: inline-flex; align-items: center; gap: 0.5rem; }
.box { position: relative; min-width: 5.4rem; min-height: 3.4rem; padding: 1.55rem 0.7rem 0.55rem; border: 2px solid currentColor; border-radius: 0.7rem; }
.box.open { border-style: dashed; color: var(--sun); }
.box:not(.open) { color: #fff; }
.box > small { position: absolute; top: 0.3rem; left: 0.75rem; font: 500 0.85rem "Instrument Sans Variable", sans-serif; }
.text { padding: 0.2rem 0.1rem; color: #fff; font: 500 1rem "Martian Mono Variable", monospace; letter-spacing: -0.04em; white-space: pre; }
strong { font-weight: 750; }
em { font-style: italic; }
h3 { font-size: 1.7em; font-weight: 700; letter-spacing: -0.03em; line-height: 1.1; }
h3[data-level="2"] { font-size: 1.4em; }
h3:not([data-level="1"], [data-level="2"]) { font-size: 1.15em; }
</style>
