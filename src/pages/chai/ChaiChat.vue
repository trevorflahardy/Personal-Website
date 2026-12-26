<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import { accountReplies, commands, countFor, rarities, type CommandId, type RarityId } from './chai-content';
import type { Act } from './chai-scene';
import { icon } from './info';

interface Message { id: number; from: 'you' | 'chai'; text?: string; panel?: CommandId; closed?: boolean }

const { isDark } = useTheme();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const show = useTemplateRef<HTMLElement>('show');
const log = useTemplateRef<HTMLElement>('log');

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createChaiScene } = await import('./chai-scene');
    return createChaiScene(el, { reducedMotion });
});

let nextId = 1;
const messages = ref<Message[]>([
    { id: 0, from: 'chai', text: 'Hi, I’m Chai. I live in Discord and look after Fortnite lockers. Pick a command, or type one yourself.' },
]);
const draft = ref('');
const act = ref<Act>('idle');
const picked = ref<RarityId[]>([]);
const total = computed(() => countFor(picked.value));
const shown = computed(() => rarities.filter((r) => !picked.value.length || picked.value.includes(r.id)));

const say = async (m: Omit<Message, 'id'>) => {
    messages.value.push({ id: nextId++, ...m });
    await nextTick();
    log.value?.scrollTo({ top: log.value.scrollHeight, behavior: 'smooth' });
};

const run = (id: CommandId) => {
    messages.value.forEach((m) => { if (m.panel) m.closed = true; });
    say({ from: 'you', text: `/${id}` });
    picked.value = [];
    act.value = id;
    say({ from: 'chai', panel: id });
    // On a phone the chat sits under Chai, so bring both into view.
    if (window.matchMedia('(max-aspect-ratio: 105/100)').matches) {
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        show.value?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    }
};

const send = () => {
    const text = draft.value.trim();
    if (!text) return;
    draft.value = '';
    const word = text.replace(/^\//, '').split(/\s/)[0].toLowerCase();
    const hit = commands.find((c) => c.id === word);
    if (hit) return run(hit.id);
    say({ from: 'you', text });
    say({ from: 'chai', text: text.startsWith('/') ? 'I don’t know that one here. This demo has /locker and /accounts.' : 'I only answer commands. Try /locker.' });
};

const close = (m: Message) => {
    m.closed = true;
    act.value = 'idle';
    say({ from: 'chai', text: accountReplies.Stop });
};
const press = (m: Message, label: keyof typeof accountReplies) => (label === 'Stop' ? close(m) : say({ from: 'chai', text: accountReplies[label] }));

const toggle = (id: RarityId) => {
    picked.value = picked.value.includes(id) ? picked.value.filter((r) => r !== id) : [...picked.value, id];
};

const suggestions = computed(() => {
    const word = draft.value.replace(/^\//, '').toLowerCase();
    return commands.filter((c) => c.id.startsWith(word));
});
const complete = () => {
    if (suggestions.value.length && draft.value) draft.value = `/${suggestions.value[0].id}`;
};

watch([scene, act, picked], () => scene.value?.show(act.value, picked.value));
watch([scene, isDark], () => scene.value?.setNight(isDark.value));
</script>

<template>
    <section class="desk">
        <header>
            <h1>Chai</h1>
            <p>The Discord bot I’ve worked on for years. Ask for your Fortnite locker and it draws everything you own as one picture.</p>
        </header>

        <div ref="show" class="show">
            <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
            <div v-if="failed" class="flat" aria-hidden="true">
                <div v-if="act === 'locker'" class="mosaic">
                    <template v-for="r in shown" :key="r.id"><i v-for="n in r.count" :key="n" :style="{ background: r.color }" /></template>
                </div>
                <img :src="icon" alt="" :class="{ small: act === 'locker' }" />
            </div>
        </div>

        <div class="chat" :class="{ busy: messages.length > 1 }">
            <div class="bar">
                <img :src="icon" alt="" width="40" height="40" />
                <p><strong>Chai</strong> This is a demo. The replies are scripted and the locker is made up.</p>
            </div>

            <div ref="log" class="log" role="log" aria-label="Chat with Chai" tabindex="0" data-lenis-prevent>
                <div v-for="m in messages" :key="m.id" class="message" :class="m.from">
                    <span class="sr-only">{{ m.from === 'you' ? 'You' : 'Chai' }}:</span>
                    <p v-if="m.text">{{ m.text }}</p>

                    <div v-if="m.panel === 'accounts'" class="embed">
                        <h2>Accounts for you</h2>
                        <p>You have <strong>1 account</strong> total.</p>
                        <p><strong>chai (Primary Account)</strong><br />Platform: Epic</p>
                        <div v-if="!m.closed" class="row">
                            <button v-for="(_, label) in accountReplies" :key="label" type="button" :class="{ stop: label === 'Stop' }" @click="press(m, label)">{{ label }}</button>
                        </div>
                    </div>

                    <div v-if="m.panel === 'locker'" class="embed">
                        <h2>Locker for chai</h2>
                        <p v-if="m.closed">I’ve put these away.</p>
                        <template v-else>
                            <p>{{ picked.length ? 'Showing' : 'Everything is here,' }} <strong>{{ total }} cosmetics</strong>. Pick rarities to filter by.</p>
                            <div class="row" role="group" aria-label="Rarity filters">
                                <button v-for="r in rarities" :key="r.id" type="button" class="rarity" :aria-pressed="picked.includes(r.id)" @click="toggle(r.id)"><i :style="{ background: r.color }" />{{ r.label }}</button>
                                <button type="button" class="stop" @click="close(m)">Stop</button>
                            </div>
                        </template>
                    </div>
                </div>
            </div>

            <div class="hints">
                <button v-for="c in suggestions" :key="c.id" type="button" @click="draft = ''; run(c.id)"><strong>/{{ c.id }}</strong> <span>{{ c.note }}</span></button>
            </div>
            <form @submit.prevent="send">
                <label class="sr-only" for="chai-box">Message Chai</label>
                <input id="chai-box" v-model="draft" type="text" placeholder="Type / for commands" autocomplete="off" autocapitalize="off" spellcheck="false" @keydown.right="complete" />
                <button type="submit">Send</button>
            </form>
        </div>
    </section>
</template>

<style scoped>
.desk {
    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) min(27rem, 38vw);
    column-gap: 1.5rem;
    height: 100vh;
    height: 100dvh;
    min-height: 40rem;
    padding: 1.25rem;
}

header { grid-area: 1 / 1; display: flex; align-items: center; gap: 1.75rem; padding: 3.4rem 1rem 0; }
h1 { font-size: clamp(5rem, 10vw, 10rem); line-height: 0.85; }
header p { max-width: 25rem; font-size: 1.2rem; line-height: 1.4; }

.show { position: relative; grid-area: 2 / 1; min-height: 0; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }
.flat { position: absolute; inset: 1rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.5rem; }
.flat img { height: min(70%, 22rem); }
.flat img.small { height: 6rem; }
.mosaic { display: grid; grid-template-columns: repeat(24, 1fr); width: min(100%, 44rem); }
.mosaic i { aspect-ratio: 1; border-radius: 25%; }

.chat { grid-area: 1 / 2 / 3; display: flex; flex-direction: column; min-height: 0; padding: 1.1rem; border-radius: 1.75rem; background: var(--panel); }
.bar { display: flex; align-items: center; gap: 0.8rem; padding-bottom: 0.9rem; font-size: 0.95rem; line-height: 1.35; }
.bar img { width: 2.75rem; height: 2.75rem; }
.bar strong { display: block; font-size: 1.15rem; }

.log { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 0.7rem; padding: 0.25rem; }
.log > :first-child { margin-top: auto; }
.message { max-width: 94%; align-self: flex-start; animation: arrive 260ms cubic-bezier(0.23, 1, 0.32, 1); }
.message > p, .embed { padding: 0.75rem 1rem; border-radius: 1.2rem; background: var(--bubble); }
.message.chai > :last-child { border-bottom-left-radius: 0.35rem; }
.message.you { align-self: flex-end; }
.message.you > p { background: var(--violet); color: #fff; font-weight: 500; border-bottom-right-radius: 0.35rem; }
@keyframes arrive { from { opacity: 0; transform: translateY(0.75rem) scale(0.97); } }

.embed h2 { font-size: 1.5rem; margin-bottom: 0.35rem; }
.embed p + p { margin-top: 0.6rem; }
.row { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.8rem; }
button { cursor: pointer; }
.row button { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; padding: 0 0.9rem; border-radius: 0.9rem; background: var(--key); font-weight: 500; font-size: 1rem; transition: transform 120ms ease-out, background-color 140ms ease-out; }
.row button:active, form button:active { transform: scale(0.95); }
.row .stop { background: #c22f4a; color: #fff; }
.rarity i { width: 1rem; height: 1rem; border-radius: 0.3rem; }
.rarity[aria-pressed="true"] { background: var(--ink); color: var(--panel); }

.hints { display: grid; gap: 0.35rem; min-height: 6.1rem; align-content: end; margin-top: 0.75rem; }
.hints button { min-height: 2.75rem; padding: 0 0.9rem; border-radius: 0.9rem; text-align: left; font-size: 1rem; background: var(--soft); transition: background-color 140ms ease-out; }
.hints strong { margin-right: 0.35rem; }
@media (hover: hover) { .hints button:hover, .row button:not(.stop, [aria-pressed="true"]):hover { background: var(--bubble-hover); } }

form { display: flex; gap: 0.5rem; margin-top: 0.6rem; }
input { flex: 1; min-width: 0; min-height: 3rem; padding: 0 1rem; border-radius: 1rem; border: 2px solid var(--edge); background: transparent; color: inherit; font: inherit; }
input::placeholder { color: inherit; opacity: 0.7; }
form button { min-height: 3rem; padding: 0 1.2rem; border-radius: 1rem; background: var(--violet); color: #fff; font-weight: 500; transition: transform 120ms ease-out; }

@media (max-aspect-ratio: 105/100) {
    .desk { grid-template: auto 38vh minmax(0, 1fr) / minmax(0, 1fr); height: auto; min-height: 0; padding: 0.75rem; }
    header { padding: 3.6rem 0.5rem 0; gap: 1rem; }
    h1 { font-size: 4.5rem; }
    header p { font-size: 1rem; line-height: 1.3; }
    .show { grid-area: 2 / 1; }
    .chat { grid-area: 3 / 1; }
    .chat.busy { height: 28.5rem; }
    .hints { display: flex; min-height: 2.75rem; }
    .hints button { flex: 1; text-align: center; }
    .hints span { display: none; }
}
@media (prefers-reduced-motion: reduce) {
    canvas, .row button, form button, .hints button { transition: none; }
    .message { animation: none; }
}
</style>
