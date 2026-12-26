<script setup lang="ts">
import '@fontsource-variable/noto-sans';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, reactive, useTemplateRef, watch } from 'vue';
import DiscordMessage from './DiscordMessage.vue';
import MockText from './MockText';
import type { Look, MockAuthor, MockBot, MockCommand, MockMessage } from './types';

const props = defineProps<{ bot: MockBot; servers: { name: string; icon: string; to: string }[] }>();

const YOU = 'You';
const input = useTemplateRef<HTMLInputElement>('input');
const log = useTemplateRef<HTMLElement>('log');
const list = useTemplateRef<HTMLElement>('list');
const messages = shallowReactive<MockMessage[]>([]);
const draft = ref('');
const chosen = ref<MockCommand | null>(null); // set once a command that takes an option is picked
const at = ref(0);
const listOpen = ref(false);
const timers = new Set<number>();
let nextId = 1;

const time = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
};
onBeforeUnmount(() => timers.forEach(clearTimeout));

// Editing a message can make it taller. Stay at the end if that's where we were.
let grow: ResizeObserver | null = null;
let atEnd = true;
const onScroll = () => { const el = log.value!; atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 60; };
onMounted(() => {
    grow = new ResizeObserver(() => { if (atEnd && log.value) log.value.scrollTop = log.value.scrollHeight; });
    if (list.value) grow.observe(list.value);
});
onBeforeUnmount(() => grow?.disconnect());

const botAuthor = computed<MockAuthor>(() => ({ name: props.bot.name, icon: props.bot.icon, app: true }));

const toEnd = async () => {
    await nextTick();
    const el = log.value;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};
const post = (author: MockAuthor, look: () => Look, extra: Partial<MockMessage> = {}) => {
    const m = reactive({ id: nextId++, author, time: time(), thinking: false, look, ...extra }) as MockMessage;
    messages.push(m);
    toEnd();
    return m;
};
const say = (look: () => Look, delay = 900) => later(delay, () => post(botAuthor.value, look));

const run = (command: MockCommand, value = '') => {
    draft.value = '';
    chosen.value = null;
    listOpen.value = false;
    const look = command.run(value, { say });
    const m = post(botAuthor.value, look, { used: command.name, thinking: true });
    later(command.wait ?? 450, () => { m.thinking = false; toEnd(); });
};

const start = (command: MockCommand) => {
    if (!command.option) return run(command);
    chosen.value = command;
    draft.value = '';
    at.value = 0;
    listOpen.value = true;
    input.value?.focus();
};
const startByName = (name: string) => {
    const command = props.bot.commands.find((c) => c.name === name);
    if (command) start(command);
};

interface Row { key: string; title: string; note: string; pick: () => void }
const rows = computed<Row[]>(() => {
    const word = draft.value.trim().toLowerCase();
    if (chosen.value) {
        const command = chosen.value;
        return (command.option?.choices ?? [])
            .filter((c) => c.toLowerCase().includes(word))
            .map((c) => ({ key: c, title: c, note: '', pick: () => run(command, c) }));
    }
    if (!draft.value.startsWith('/')) return [];
    return props.bot.commands
        .filter((c) => `/${c.name}`.includes(word))
        .map((c) => ({ key: c.name, title: `/${c.name}`, note: c.description, pick: () => start(c) }));
});
const showRows = computed(() => listOpen.value && (rows.value.length > 0 || Boolean(chosen.value)));
watch(rows, () => { at.value = 0; });

const send = () => {
    if (showRows.value && rows.value[at.value]) return rows.value[at.value].pick();
    const text = draft.value.trim();
    if (chosen.value) {
        if (!text && chosen.value.option?.required) return;
        return run(chosen.value, text);
    }
    if (!text) return;
    draft.value = '';
    if (text.startsWith('/')) {
        const command = props.bot.commands.find((c) => c.name === text.slice(1).toLowerCase());
        if (command) return start(command);
    }
    post({ name: YOU, color: '#3ba55d' }, () => ({ content: text }));
    if (messages.filter((m) => m.author.name === YOU).length === 1) {
        say(() => ({ content: `I only answer slash commands. Try </${props.bot.commands[0].name}>.` }));
    }
};

const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { listOpen.value = false; chosen.value = null; return; }
    if (e.key === 'Backspace' && !draft.value && chosen.value) { chosen.value = null; draft.value = '/'; listOpen.value = true; e.preventDefault(); return; }
    if (!showRows.value || !rows.value.length) return;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) {
        e.preventDefault();
        at.value = (at.value + step + rows.value.length) % rows.value.length;
        nextTick(() => document.getElementById(`mock-row-${at.value}`)?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Tab') {
        e.preventDefault();
        rows.value[at.value].pick();
    }
};
const browse = () => { chosen.value = null; draft.value = '/'; listOpen.value = true; input.value?.focus(); };
const toNotes = () => document.getElementById('bot-notes')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
const dismiss = (id: number) => { messages.splice(messages.findIndex((m) => m.id === id), 1); input.value?.focus(); };
</script>

<template>
    <section class="discord" :style="{ '--d-accent': bot.accent }" :aria-label="`A pretend Discord server with ${bot.name}`">
        <div class="titlebar"><img :src="bot.icon" alt="" /><b>{{ bot.server }}</b></div>

        <nav class="rail" aria-label="Discord bots">
            <RouterLink v-for="s in servers" :key="s.to" :to="s.to" :aria-label="s.name" :title="s.name"><img :src="s.icon" alt="" /></RouterLink>
        </nav>

        <div class="channels" aria-hidden="true">
            <p class="server">{{ bot.server }}</p>
            <template v-for="g in bot.channels" :key="g.group">
                <p class="group">{{ g.group }}</p>
                <template v-for="c in g.items" :key="c.name">
                    <p class="channel" :class="{ here: c.name === bot.channel }"><span v-if="c.voice" class="pi pi-volume-up" /><span v-else class="hash">#</span>{{ c.name }}</p>
                    <p v-for="v in c.voice" :key="v" class="speaker"><i>{{ v[0] }}</i>{{ v }}</p>
                </template>
            </template>
            <p class="me"><i>Y</i><span><b>{{ YOU }}</b>Visiting</span></p>
        </div>

        <div class="chat">
            <p class="top"><span class="hash" aria-hidden="true">#</span><b>{{ bot.channel }}</b><span class="topic">{{ bot.topic }}</span><a class="why" href="#bot-notes" @click.prevent="toNotes">{{ bot.notes }} <span class="pi pi-arrow-down" aria-hidden="true" /></a></p>

            <div ref="log" class="log" @scroll.passive="onScroll" data-lenis-prevent tabindex="0" role="log" :aria-label="`Messages in ${bot.channel}`">
                <div class="welcome">
                    <img :src="bot.icon" alt="" width="68" height="68" />
                    <h1>{{ bot.welcome.title }}</h1>
                    <p><MockText :text="bot.welcome.text" @command="startByName" /></p>
                </div>
                <ol ref="list"><DiscordMessage v-for="m in messages" :key="m.id" :message="m" :you="YOU" @command="startByName" @dismiss="dismiss(m.id)" /></ol>
            </div>

            <form class="composer" @submit.prevent="send">
                <div v-if="showRows" id="mock-rows" class="popup" role="listbox" :aria-label="chosen ? chosen.option?.name : 'Commands'">
                    <p class="head"><img :src="bot.icon" alt="" />{{ chosen ? `/${chosen.name}: ${chosen.option?.description}` : bot.name }}</p>
                    <div v-for="(r, i) in rows" :id="`mock-row-${i}`" :key="r.key" class="item" role="option" :aria-selected="i === at" @mousemove="at = i" @mousedown.prevent @click="r.pick()">
                        <b>{{ r.title }}</b><span>{{ r.note }}</span>
                    </div>
                </div>
                <button type="button" class="plus" aria-label="Show commands" @mousedown.prevent @click="browse"><span class="pi pi-plus" aria-hidden="true" /></button>
                <span v-if="chosen" class="chip"><b>/{{ chosen.name }}</b><span>{{ chosen.option?.name }}</span></span>
                <input ref="input" v-model="draft" type="text" autocomplete="off" spellcheck="false" maxlength="200" role="combobox" aria-autocomplete="list" aria-controls="mock-rows" :aria-expanded="showRows" :aria-activedescendant="showRows && rows.length ? `mock-row-${at}` : undefined" :aria-label="chosen ? chosen.option?.description : `Message ${bot.channel}`" :placeholder="chosen ? (chosen.option?.choices ? 'Pick one' : 'Type here, then press Enter') : `Message #${bot.channel}, or type / for commands`" @input="listOpen = true" @focus="listOpen = true" @blur="listOpen = false" @keydown="onKey" />
                <button type="submit" class="send" aria-label="Send" @mousedown.prevent><span class="pi pi-send" aria-hidden="true" /></button>
            </form>
        </div>

        <div class="members" aria-hidden="true">
            <template v-for="g in bot.members" :key="g.group">
                <p class="group">{{ g.group }}, {{ g.people.length }}</p>
                <p v-for="p in g.people" :key="p.name" class="member"><img v-if="p.icon" :src="p.icon" alt="" /><i v-else :style="{ background: p.color }">{{ p.name[0] }}</i><b>{{ p.name }}</b><span v-if="p.app" class="app">APP</span></p>
            </template>
        </div>
    </section>
</template>

<style scoped>
.discord {
    --d-rail: #e3e5e8; --d-side: #f2f3f5; --d-chat: #fff; --d-embed: #f7f7f9; --d-line: #dcdee3; --d-hover: rgb(0 0 0 / 0.035);
    --d-active: rgb(0 0 0 / 0.08); --d-text: #2e3338; --d-strong: #060607; --d-mute: #5c5e66; --d-button: #ebecef; --d-field: #ebedef;
    --d-code: #e8e9ec; --d-when: rgb(0 0 0 / 0.07); --d-mention: #4752c4; --d-ping: #fdf6e4; --d-private: #f0f1fe;

    display: grid;
    grid-template: 60px minmax(0, 1fr) / 72px 240px minmax(0, 1fr) 232px;
    height: 100vh;
    height: 100dvh;
    background: var(--d-rail);
    color: var(--d-text);
    font: 400 16px/1.375 "gg sans", "Noto Sans Variable", "Noto Sans", "Helvetica Neue", sans-serif;
}
:global(html.dark .discord) {
    --d-rail: #121214; --d-side: #19191c; --d-chat: #1c1d22; --d-embed: #25262c; --d-line: #303138; --d-hover: rgb(255 255 255 / 0.03);
    --d-active: rgb(255 255 255 / 0.09); --d-text: #dfe0e2; --d-strong: #fbfbfb; --d-mute: #a0a2ab; --d-button: #2b2c33; --d-field: #25262c;
    --d-code: #121214; --d-when: rgb(255 255 255 / 0.08); --d-mention: #a9bbff; --d-ping: #2b2721; --d-private: #21212f;
}
:where(.discord) :where(p, h1, ol) { margin: 0; padding: 0; list-style: none; font-weight: inherit; }
i { font-style: normal; }
/* The box around the field shows focus instead. */
.discord .composer input:focus-visible { outline: 0; }
.discord :focus-visible { outline: 2px solid #5865f2; outline-offset: 2px; }

.titlebar { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 13px; }
.titlebar b { font-weight: 500; }
.titlebar img { width: 18px; height: 18px; border-radius: 5px; }

.rail { display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 14px; }
.rail a { position: relative; display: block; width: 44px; height: 44px; opacity: 0.75; transition: opacity 120ms; }
.rail a:hover, .rail .router-link-active { opacity: 1; }
.rail img { width: 100%; height: 100%; border-radius: 13px; }
.rail .router-link-active::before { content: ''; position: absolute; left: -14px; top: 4px; width: 4px; height: 36px; border-radius: 0 4px 4px 0; background: var(--d-strong); }

.channels { position: relative; background: var(--d-side); border: 1px solid var(--d-line); border-width: 1px 0 0 1px; border-radius: 10px 0 0; overflow: hidden; }
.server { padding: 12px 16px; border-bottom: 1px solid var(--d-line); font-weight: 600; color: var(--d-strong); }
.group { padding: 18px 16px 4px; font-size: 13px; font-weight: 500; color: var(--d-mute); }
.channel { display: flex; align-items: center; gap: 8px; margin: 1px 8px; padding: 5px 8px; border-radius: 6px; color: var(--d-mute); font-weight: 500; }
.channel.here { background: var(--d-active); color: var(--d-strong); }
.hash { font-size: 20px; line-height: 1; opacity: 0.7; }
.speaker { display: flex; align-items: center; gap: 8px; padding: 3px 16px 3px 44px; font-size: 14px; color: var(--d-mute); }
.speaker i, .member i, .me i { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #7b7f8c; color: #fff; font-size: 11px; font-weight: 600; }
.me { position: absolute; inset: auto 8px 8px; display: flex; align-items: center; gap: 8px; padding: 8px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-embed); font-size: 12px; color: var(--d-mute); }
.me i { width: 32px; height: 32px; font-size: 14px; background: #3ba55d; }
.me b { display: block; font-size: 14px; font-weight: 500; color: var(--d-strong); }

.chat { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--d-chat); border: 1px solid var(--d-line); border-width: 1px 1px 0; }
.top { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 16px; border-bottom: 1px solid var(--d-line); white-space: nowrap; }
.top b { font-weight: 600; color: var(--d-strong); }
.topic { overflow: hidden; text-overflow: ellipsis; margin-left: 8px; padding-left: 16px; border-left: 1px solid var(--d-line); font-size: 14px; color: var(--d-mute); }
.why { display: flex; align-items: center; gap: 6px; min-height: 36px; margin-left: auto; padding: 0 12px; border-radius: 8px; background: #4752c4; color: #fff; font-size: 14px; font-weight: 500; }
.why:hover { background: #5865f2; }
.why .pi { font-size: 11px; }
.log { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 24px; scrollbar-width: thin; scrollbar-color: var(--d-line) transparent; }
.log:focus-visible { outline-offset: -2px; }
.welcome { max-width: 44rem; padding: clamp(24px, 9vh, 88px) 16px 8px; }
.welcome img { border-radius: 50%; }
.welcome h1 { margin: 14px 0 8px; font-size: 32px; font-weight: 700; line-height: 1.2; letter-spacing: -0.01em; color: var(--d-strong); }
.welcome :deep(.command) { padding: 0 4px; border-radius: 4px; background: rgb(88 101 242 / 0.2); color: var(--d-mention); font-weight: 500; cursor: pointer; }
.welcome :deep(.command:hover) { background: #5865f2; color: #fff; }

.composer { position: relative; display: flex; align-items: center; gap: 10px; min-height: 56px; margin: 0 16px 20px; padding: 0 10px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-field); }
.composer input { flex: 1; min-width: 0; height: 54px; background: none; border: 0; outline: 0; font-size: 16px; color: var(--d-text); }
.composer input::placeholder { color: var(--d-mute); }
.composer:focus-within { border-color: color-mix(in srgb, #5865f2 60%, var(--d-line)); }
.plus, .send { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 8px; color: var(--d-mute); cursor: pointer; }
.plus:hover, .send:hover { background: var(--d-active); color: var(--d-strong); }
.chip { display: flex; align-items: center; gap: 6px; font-size: 15px; white-space: nowrap; }
.chip b { font-weight: 500; }
.chip span { padding: 2px 8px; border-radius: 4px; background: var(--d-active); font-size: 14px; }

.popup { position: absolute; inset: auto 0 calc(100% + 8px); max-height: min(46vh, 26rem); overflow-y: auto; padding: 8px; border: 1px solid var(--d-line); border-radius: 8px; background: var(--d-embed); box-shadow: 0 8px 24px rgb(0 0 0 / 0.24); }
.head { display: flex; align-items: center; gap: 8px; padding: 4px 8px 8px; font-size: 13px; font-weight: 500; color: var(--d-mute); }
.head img { width: 18px; height: 18px; border-radius: 50%; }
.item { display: flex; flex-wrap: wrap; gap: 0 12px; padding: 8px; border-radius: 6px; cursor: pointer; }
.item[aria-selected='true'] { background: var(--d-active); }
.item b { font-weight: 500; color: var(--d-strong); }
.item span { font-size: 14px; line-height: 22px; color: var(--d-mute); }

.members { background: var(--d-side); border-top: 1px solid var(--d-line); overflow: hidden; }
.member { display: flex; align-items: center; gap: 12px; padding: 5px 16px; }
.member i, .member img { width: 32px; height: 32px; border-radius: 50%; font-size: 14px; }
.member b { font-weight: 500; }
.app { padding: 0 4.5px; border-radius: 4px; background: #5865f2; color: #fff; font-size: 10.5px; font-weight: 600; line-height: 15px; }

@media (max-width: 75rem) { .discord { grid-template-columns: 72px 220px minmax(0, 1fr); } .members { display: none; } }
@media (max-width: 56rem) {
    .discord { grid-template: 56px minmax(0, 1fr) / minmax(0, 1fr); }
    .channels, .titlebar { display: none; }
    .rail { flex-direction: row; justify-content: flex-end; padding: 0 12px; }
    .rail a { width: 34px; height: 34px; }
    .rail .router-link-active::before { left: 8px; top: auto; bottom: -7px; width: 18px; height: 3px; border-radius: 3px 3px 0 0; }
    .topic { display: none; }
    .composer { margin: 0 8px 10px; }
    .welcome { padding-inline: 12px; }
    .welcome h1 { font-size: 27px; }
}
</style>
