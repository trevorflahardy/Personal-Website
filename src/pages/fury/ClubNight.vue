<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import { catsUrl, rounds, verdicts, type Command, type Team, type Verdict } from './club-night';
import type { RoomState } from './fury-scene';

const { isDark } = useTheme();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const next = useTemplateRef<HTMLButtonElement>('next');
const actions = useTemplateRef<HTMLElement>('actions');

const step = ref(0);
const reply = ref('');
const wrong = ref<string[]>([]);
const room = reactive<RoomState>({
    round: 'team', solved: false, finished: false,
    votes: { RL1: [false, false], RL2: [false, false] }, verdict: null, away: 0,
});

const round = computed(() => rounds[Math.min(step.value, rounds.length - 1)]);
const over = computed(() => room.round === 'done');
const line = computed(() => (over.value
    ? 'That’s club night. One new team, one scrim, one photo, one infraction check and a practice. Not bad for five commands.'
    : reply.value || round.value.problem));
// RL2 asked for the match, so RL2 confirms first, as in the real bot.
const voting = computed<Team>(() => (room.votes.RL2.every(Boolean) ? 'RL1' : 'RL2'));
const votesLeft = computed(() => room.votes[voting.value].filter((v) => !v).length);

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const { createFuryScene } = await import('./fury-scene');
    return createFuryScene(el, { reducedMotion, catsUrl, onPlayer: (team, i) => vote(team, i) });
});

const finish = async (text: string) => {
    reply.value = text;
    room.finished = true;
    scene.value?.react(true);
    await nextTick();
    next.value?.focus({ preventScroll: true });
};

const run = async (c: Command) => {
    if (!c.right) {
        if (!wrong.value.includes(c.text)) wrong.value.push(c.text);
        reply.value = c.reply;
        scene.value?.react(false);
        return;
    }
    room.solved = true;
    if (!c.reply) return finish(round.value.ends);
    reply.value = c.reply;
    scene.value?.react(true);
    await nextTick();
    actions.value?.querySelector('button')?.focus({ preventScroll: true });
};

const vote = (team: Team, i?: number) => {
    if (room.round !== 'scrim' || !room.solved || room.finished || team !== voting.value) return;
    const at = i ?? room.votes[team].indexOf(false);
    if (at < 0 || room.votes[team][at]) return;
    room.votes[team][at] = true;
    if (room.votes.RL1.every(Boolean)) finish(round.value.ends);
    else if (team === 'RL2' && room.votes.RL2.every(Boolean)) {
        reply.value = 'RL2 is in. Now RL1 gets the same question.';
        scene.value?.speak();
    }
};

const judge = (v: Verdict) => {
    room.verdict = v;
    finish(verdicts.find((x) => x.id === v)!.reply);
};

const leave = () => {
    room.away++;
    finish(round.value.ends);
};

const go = async (to: number) => {
    step.value = to;
    wrong.value = [];
    reply.value = '';
    Object.assign(room, {
        round: rounds[to]?.id ?? 'done', solved: false, finished: false,
        votes: { RL1: [false, false], RL2: [false, false] }, verdict: null, away: 0,
    } satisfies RoomState);
    scene.value?.speak();
    await nextTick();
    actions.value?.querySelector('button')?.focus({ preventScroll: true });
};

watch([scene, room], () => scene.value?.setRoom(room));
watch([scene, isDark], () => scene.value?.setNight(isDark.value));
</script>

<template>
    <section class="game" aria-label="Run a club night with Fury">
        <header>
            <h1>Fury</h1>
            <p>The Discord bot I built to run my school’s esports club. Have a go at club night. The club is made up, the commands are real.</p>
        </header>

        <div class="room">
            <canvas v-show="!failed" ref="canvas" :class="{ ready: scene }" aria-hidden="true" />
            <div v-if="failed" class="flat">
                <img src="/fury-logo.svg" alt="" />
                <img v-if="room.round === 'photo' && room.solved" class="cats" :class="{ denied: room.verdict === 'deny' }" :src="catsUrl" alt="Two orange cats asleep on a cat tree" />
            </div>
        </div>

        <div class="dock">
            <div class="bubble">
                <p aria-live="polite">{{ line }}</p>
                <p class="count">{{ over ? 'All five done' : `Problem ${step + 1} of ${rounds.length}` }}</p>
            </div>

            <div ref="actions" class="actions">
                <template v-if="over">
                    <button type="button" class="go" @click="go(0)">Play again</button>
                </template>
                <button v-else-if="room.finished" ref="next" type="button" class="go" @click="go(step + 1)">
                    {{ step + 1 < rounds.length ? 'Next problem' : 'Finish the night' }}
                </button>
                <template v-else-if="!room.solved">
                    <button v-for="c in round.commands" :key="c.text" type="button" class="command" :class="{ tried: wrong.includes(c.text) }" @click="run(c)">{{ c.text }}</button>
                </template>
                <template v-else-if="round.id === 'scrim'">
                    <button type="button" class="go" @click="vote(voting)">Confirm for {{ voting }}</button>
                    <p class="hint">{{ votesLeft }} vote{{ votesLeft === 1 ? '' : 's' }} needed.<span v-if="!failed"> Or click the players.</span></p>
                </template>
                <template v-else-if="round.id === 'photo'">
                    <button v-for="v in verdicts" :key="v.id" type="button" :class="v.id" @click="judge(v.id)">{{ v.label }}</button>
                </template>
                <button v-else type="button" class="go" @click="leave">Someone has to go to dinner</button>
            </div>
        </div>
    </section>
</template>

<style scoped>
.game {
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 100vh;
    height: 100dvh;
    min-height: 40rem;
    color: var(--ink);
    background-color: var(--sky);
    background-image: radial-gradient(circle, var(--dot) 28%, transparent 30%);
    background-size: 1.1rem 1.1rem;
}
/* Fade the print dots out behind the title. */
.game::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(var(--sky) 12%, transparent 85%);
}

header { position: absolute; z-index: 2; top: 5.2rem; left: clamp(1.5rem, 4vw, 4rem); width: min(19rem, 20vw); pointer-events: none; }
h1 { font-size: clamp(4.5rem, 9vw, 9rem); line-height: 0.8; }
header p { margin-top: 1rem; font-size: 1.15rem; line-height: 1.35; font-weight: 400; }

.room, .dock { margin-left: min(21vw, 22rem); }
.room { position: relative; min-height: 0; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 400ms ease; }
canvas.ready { opacity: 1; }
.flat { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 2rem; }
.flat img { height: min(60%, 18rem); border: 5px solid var(--line); border-radius: 50%; }
.flat .cats { border-radius: 1.4rem; }
.flat .denied { opacity: 0.35; }

.dock { position: relative; z-index: 2; width: min(58rem, 100% - min(21vw, 22rem) - 2rem); justify-self: center; padding-bottom: 1.75rem; }
.bubble {
    position: relative;
    display: grid;
    align-content: center;
    min-height: 7rem;
    padding: 1.1rem 1.6rem 1rem;
    border: 4px solid var(--line);
    border-radius: 2rem;
    background: var(--bubble);
}
.bubble::before {
    content: "";
    position: absolute;
    top: -1.72rem;
    left: 50%;
    width: 2.6rem;
    height: 1.75rem;
    translate: -50% 0;
    background: var(--line);
    clip-path: polygon(0 100%, 100% 100%, 42% 0);
}
.bubble::after {
    content: "";
    position: absolute;
    top: -1.1rem;
    left: 50%;
    width: 1.9rem;
    height: 1.3rem;
    translate: -50% 0;
    background: var(--bubble);
    clip-path: polygon(0 100%, 100% 100%, 42% 0);
}
.bubble p:first-child { font-size: clamp(1.2rem, 1.7vw, 1.5rem); font-weight: 500; line-height: 1.3; text-wrap: balance; }
.count { margin-top: 0.4rem; font-size: 1rem; opacity: 0.75; }

.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; min-height: 3.5rem; margin-top: 0.9rem; }
.actions button {
    min-height: 3.25rem;
    padding: 0.2rem 1.35rem 0;
    border: 4px solid var(--line);
    border-radius: 1.1rem;
    background: var(--chip);
    color: var(--on-chip);
    font-size: 1.15rem;
    font-weight: 500;
    cursor: pointer;
    transition: transform 120ms ease-out, background-color 140ms ease-out;
}
.actions button:active { transform: scale(0.95); }
.actions .command { flex: 1 1 0; white-space: nowrap; }
.actions .tried { opacity: 0.55; text-decoration: line-through; }
.actions .go { background: #4edbfc; color: #1a1426; }
.actions .approve { background: #1d7f47; color: #fff; }
.actions .deny { background: #c9303a; color: #fff; }
@media (hover: hover) {
    .actions button:hover { transform: translateY(-3px); }
    .actions button:active { transform: scale(0.95); }
}
.hint { font-size: 1.1rem; font-weight: 500; }

@media (max-aspect-ratio: 115/100) {
    .game { grid-template-rows: auto minmax(0, 1fr) auto; min-height: 42rem; }
    header { position: relative; top: 0; left: 0; width: auto; padding: 4.4rem 1.25rem 0; display: flex; align-items: end; gap: 1rem; }
    h1 { font-size: 4rem; }
    header p { margin: 0; font-size: 1rem; line-height: 1.25; }
    .room, .dock { margin-left: 0; }
    .dock { width: calc(100% - 2rem); padding-bottom: 1rem; }
    .bubble { min-height: 9.8rem; padding: 0.9rem 1.1rem; border-radius: 1.5rem; }
    .actions { gap: 0.5rem; min-height: 10.6rem; align-content: start; }
    .actions button { flex: 1 1 100%; min-height: 3rem; font-size: 1.05rem; }
}
@media (prefers-reduced-motion: reduce) {
    canvas, .actions button { transition: none; }
}
</style>
