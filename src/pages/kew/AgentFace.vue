<script setup lang="ts">
import { agentById, type AgentId } from './kew-agents';

// A flat drawing of a worker wearing an agent's hat. Matches the 3D ones.
withDefaults(defineProps<{ agent?: AgentId | null; asleep?: boolean }>(), { agent: null, asleep: false });
</script>

<template>
    <svg viewBox="0 0 100 100" aria-hidden="true" class="face">
        <g stroke="#1d1433" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
            <rect x="14" y="34" width="72" height="56" rx="20" :fill="agent ? agentById(agent).color : '#ffffff'" />
            <rect x="24" y="46" width="52" height="32" rx="13" fill="#1d1433" />
            <template v-if="agent === 'developer'"><path d="M22 36c0-34 56-34 56 0z" fill="#ffd23d" /><path d="M14 36h72M50 11v14" fill="none" /></template>
            <template v-else-if="agent === 'debugger'"><path d="M30 34c-2-26 42-26 40 0z" fill="#c08a52" /><path d="M14 35c20 8 52 8 72 0" fill="none" stroke-width="9" /></template>
            <template v-else-if="agent === 'tester'"><path d="M42 8h16M45 8v10L34 35h32L55 18V8" fill="#dff7ff" /></template>
            <template v-else-if="agent === 'security'"><path d="M22 33c-2-24 58-24 56 0z" fill="#26346e" /><path d="M20 33h60l6 7H30z" fill="#1d1433" /><circle cx="50" cy="23" r="4" fill="#ffd23d" /></template>
            <template v-else-if="agent === 'docs-writer'"><path d="M24 34c-6-20 60-26 54 0z" fill="#e0455a" /><path d="M50 18v-7" fill="none" /></template>
            <template v-else-if="agent === 'doc-audit'"><path d="M24 24h52l-6 12H30zM50 12 18 24l32 12 32-12z" fill="#2d2550" /></template>
            <template v-else-if="agent === 'error-finder'"><path d="M22 38C12 28 14 16 18 8c2 12 10 16 18 22zM78 38c10-10 8-22 4-30-2 12-10 16-18 22z" fill="#ffd9d0" /></template>
            <template v-else-if="agent === 'watcher'"><path d="M50 34V14" fill="none" /><circle cx="50" cy="13" r="8" fill="#ffffff" /><circle cx="50" cy="13" r="1.5" /></template>
        </g>
        <path v-if="asleep" d="M34 63q5 4 10 0M56 63q5 4 10 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" />
        <g v-else fill="#fff"><ellipse cx="39" cy="62" rx="5.5" ry="8" /><ellipse cx="61" cy="62" rx="5.5" ry="8" /></g>
    </svg>
</template>

<style scoped>
.face { display: block; width: 100%; height: auto; }
</style>
