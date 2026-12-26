<script setup lang="ts">
import { computed, ref } from 'vue';
import MockText from './MockText';
import type { MockMessage, MockSelect } from './types';

const props = defineProps<{ message: MockMessage; you: string }>();
const emit = defineEmits<{ command: [name: string]; dismiss: [] }>();

const look = computed(() => props.message.look());
const open = ref(false);
const isSelect = (row: unknown): row is MockSelect => !Array.isArray(row);
const pick = (s: MockSelect, value: string) => {
    s.change(s.values.includes(value) ? s.values.filter((v) => v !== value) : [...s.values, value]);
};
const summary = (s: MockSelect) => s.options.filter((o) => s.values.includes(o.value)).map((o) => o.label).join(', ') || s.placeholder;
</script>

<template>
    <li class="message" :class="{ pinged: look.mentions && !message.thinking, private: look.ephemeral, reply: message.used }">
        <p v-if="message.used" class="used"><i class="you" aria-hidden="true">{{ you[0] }}</i><b>{{ you }}</b> used <span class="mark">/{{ message.used }}</span></p>
        <span class="avatar" aria-hidden="true">
            <img v-if="message.author.icon" :src="message.author.icon" alt="" />
            <i v-else class="you">{{ message.author.name[0] }}</i>
        </span>
        <div class="side">
            <p class="meta">
                <b :style="{ color: message.author.color }">{{ message.author.name }}</b>
                <span v-if="message.author.app" class="app">APP</span>
                <time>{{ message.time }}</time>
            </p>

            <p v-if="message.thinking" class="thinking"><i /><i /><i /> {{ message.author.name }} is thinking…</p>
            <template v-else>
                <p v-if="look.content" class="content"><MockText :text="look.content" @command="emit('command', $event)" /></p>

                <div v-if="look.embed" class="embed">
                    <div class="words">
                        <p v-if="look.embed.author" class="by"><img :src="look.embed.author.icon" alt="" />{{ look.embed.author.name }}</p>
                        <h3 v-if="look.embed.title">{{ look.embed.title }}</h3>
                        <p v-if="look.embed.description"><MockText :text="look.embed.description" @command="emit('command', $event)" /></p>
                        <dl v-if="look.embed.fields">
                            <div v-for="f in look.embed.fields" :key="f.name" :class="{ inline: f.inline }">
                                <dt>{{ f.name }}</dt>
                                <dd><MockText :text="f.value" @command="emit('command', $event)" /></dd>
                            </div>
                        </dl>
                    </div>
                    <img v-if="look.embed.thumbnail" class="thumb" :src="look.embed.thumbnail" alt="" />
                    <img v-if="look.embed.image" class="picture" :src="look.embed.image.src" :width="look.embed.image.width" :height="look.embed.image.height" :alt="look.embed.image.alt" />
                    <p v-if="look.embed.footer" class="footer">{{ look.embed.footer }}</p>
                </div>

                <template v-for="(row, i) in look.rows" :key="i">
                    <div v-if="isSelect(row)" class="select" @keydown.esc="open = false">
                        <button type="button" class="value" :class="{ empty: !row.values.length }" :aria-expanded="open" @click="open = !open">{{ summary(row) }}<span class="pi pi-chevron-down" aria-hidden="true" /></button>
                        <div v-if="open" class="options" role="group" :aria-label="row.placeholder">
                            <button v-for="o in row.options" :key="o.value" type="button" :aria-pressed="row.values.includes(o.value)" @click="pick(row, o.value)">
                                <i v-if="o.swatch" :style="{ background: o.swatch }" />{{ o.label }}<span class="tick pi" :class="row.values.includes(o.value) ? 'pi-check-square' : 'pi-stop'" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                    <div v-else class="row">
                        <template v-for="b in row" :key="b.label">
                            <a v-if="b.href" :href="b.href" target="_blank" rel="noopener">{{ b.label }}<span class="pi pi-external-link" aria-hidden="true" /></a>
                            <button v-else type="button" :class="b.style" :disabled="b.disabled" @click="b.press?.()">{{ b.label }}</button>
                        </template>
                    </div>
                </template>

                <p v-if="look.ephemeral" class="only"><span class="pi pi-eye" aria-hidden="true" /> Only you can see this • <button type="button" @click="emit('dismiss')">Dismiss message</button></p>
            </template>
        </div>
    </li>
</template>

<style scoped>
:where(p, h3, dl, dd) { margin: 0; font-weight: inherit; }
i { font-style: normal; }
.message { position: relative; display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 0 16px; padding: 4px 48px 4px 16px; margin-top: 17px; }
.message:hover { background: var(--d-hover); }
.message.pinged { background: var(--d-ping); box-shadow: inset 2px 0 0 #f0b132; }
.message.private { background: var(--d-private); }

.used { grid-column: 2; display: flex; align-items: center; gap: 4px; margin-bottom: 4px; font-size: 14px; color: var(--d-mute); }
.used::before { content: ''; position: absolute; left: 35px; top: 13px; width: 32px; height: 11px; border: 2px solid var(--d-line); border-width: 2px 0 0 2px; border-radius: 6px 0 0; }
.used .you { width: 16px; height: 16px; font-size: 9px; }
.used b { font-weight: 500; color: #3ba55d; }
.you { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: #3ba55d; color: #fff; font-weight: 600; }
.avatar { grid-column: 1; margin-top: 2px; }
.avatar img { width: 40px; height: 40px; border-radius: 50%; display: block; }
.side { grid-column: 2; min-width: 0; }

.meta { display: flex; align-items: center; gap: 6px; line-height: 1.375; }
.meta b { font-weight: 500; color: var(--d-strong); }
.app { padding: 0 4.5px; border-radius: 4px; background: #5865f2; color: #fff; font-size: 10.5px; font-weight: 600; line-height: 15px; }
time { margin-left: 2px; font-size: 12px; color: var(--d-mute); }
.content { overflow-wrap: anywhere; }

:deep(.mark), .used .mark { padding: 0 2px; border-radius: 3px; background: rgb(88 101 242 / 0.24); color: var(--d-mention); font-weight: 500; }
:deep(.command) { cursor: pointer; transition: background-color 100ms; }
:deep(.command:hover) { background: #5865f2; color: #fff; }
:deep(code) { padding: 0.1em 0.3em; border-radius: 4px; background: var(--d-code); font: 0.85em/1.3 ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
:deep(.when) { padding: 0 2px; border-radius: 3px; background: var(--d-when); }
:deep(strong) { font-weight: 650; }

.embed { display: inline-grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 16px; max-width: min(520px, 100%); margin-top: 4px; padding: 10px 16px 16px 12px; border: 1px solid var(--d-line); border-left: 4px solid var(--d-accent); border-radius: 4px; background: var(--d-embed); font-size: 14px; line-height: 1.3; }
.embed .words > * { margin-top: 8px; }
.by { display: flex; align-items: center; gap: 8px; font-weight: 600; }
.by img { width: 24px; height: 24px; border-radius: 50%; }
h3 { font-size: 16px; font-weight: 600; color: var(--d-strong); }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; }
dl > div { grid-column: 1 / -1; }
dl > .inline { grid-column: auto; }
dt { font-weight: 600; color: var(--d-strong); margin-bottom: 2px; }
.thumb { width: 80px; height: 80px; margin-top: 8px; border-radius: 4px; }
.picture { grid-column: 1 / -1; display: block; width: 100%; height: auto; max-height: 420px; object-fit: contain; object-position: 0 0; margin-top: 16px; border-radius: 4px; }
.footer { grid-column: 1 / -1; margin-top: 8px; font-size: 12px; }

.row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.row a, .row button { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 2px 14px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-button); color: var(--d-strong); font-size: 14px; font-weight: 500; cursor: pointer; transition: filter 100ms, transform 100ms; }
.row .primary { background: #5865f2; border-color: transparent; color: #fff; }
.row .success { background: #248046; border-color: transparent; color: #fff; }
.row .danger { background: #c93b3e; border-color: transparent; color: #fff; }
.row button:disabled { opacity: 0.5; cursor: not-allowed; }
.row button:active:enabled { transform: translateY(1px); }
@media (hover: hover) { .row a:hover, .row button:hover:enabled { filter: brightness(1.12); } }

.select { max-width: 400px; margin-top: 8px; }
.value { display: flex; justify-content: space-between; align-items: center; gap: 1rem; width: 100%; min-height: 40px; padding: 8px 12px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-embed); text-align: left; cursor: pointer; }
.value.empty { color: var(--d-mute); }
.options { margin-top: 4px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-embed); overflow: hidden; }
.options button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 6px 12px; text-align: left; font-size: 14px; cursor: pointer; }
.options button:hover { background: var(--d-hover); }
.options i { width: 12px; height: 12px; border-radius: 3px; }
.tick { margin-left: auto; color: var(--d-mute); }
[aria-pressed='true'] .tick { color: #5865f2; }

.only { margin-top: 6px; font-size: 12px; color: var(--d-mute); }
.only button { color: var(--d-mention); cursor: pointer; }
.only button:hover { text-decoration: underline; }

.thinking { display: flex; align-items: center; gap: 3px; color: var(--d-mute); }
.thinking i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: dot 1.1s infinite; }
.thinking i:nth-child(2) { animation-delay: 0.15s; }
.thinking i:nth-child(3) { animation-delay: 0.3s; margin-right: 6px; }
@keyframes dot { 0%, 60%, 100% { opacity: 0.3; } 30% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .thinking i { animation: none; } }
@media (max-width: 40rem) { .message { padding-inline: 12px; gap: 0 12px; } }
</style>
