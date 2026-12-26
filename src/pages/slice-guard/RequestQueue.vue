<script setup lang="ts">
import { computed, ref } from 'vue';
import { tickets, type Ticket } from './queue';
import type { Job } from './printer-scene';

const emit = defineEmits<{ print: [job: Job] }>();

const decisions = ref<{ ticket: Ticket; approved: boolean }[]>([]);
const current = computed<Ticket | undefined>(() => tickets[decisions.value.length]);
const last = computed(() => decisions.value[decisions.value.length - 1]);
const result = computed(() => {
    if (!last.value) return 'Somebody wants this printed. What do you say?';
    return `${last.value.ticket.title}: ${last.value.approved ? last.value.ticket.approved : last.value.ticket.denied}`;
});

const decide = (approved: boolean) => {
    const ticket = current.value;
    if (!ticket) return;
    decisions.value.push({ ticket, approved });
    if (approved && ticket.job) emit('print', ticket.job);
};
const restart = () => { decisions.value = []; emit('print', 'benchy'); };
</script>

<template>
    <div class="queue">
        <div class="pile">
            <Transition :name="last?.approved ? 'approve' : 'deny'">
                <article v-if="current" :key="current.id" class="ticket">
                    <h3>{{ current.title }}</h3>
                    <p>{{ current.note }}</p>
                    <dl>
                        <div class="file"><dt>File</dt><dd>{{ current.file }}</dd></div>
                        <div><dt>Print time</dt><dd>{{ current.time }}</dd></div>
                        <div><dt>Plastic</dt><dd>{{ current.plastic }}</dd></div>
                    </dl>
                </article>
                <article v-else key="end" class="ticket end">
                    <h3>The queue is empty</h3>
                    <ul>
                        <li v-for="d in decisions" :key="d.ticket.id"><span>{{ d.ticket.title }}</span> <b :class="{ yes: d.approved }">{{ d.approved ? 'Approved' : 'Denied' }}</b></li>
                    </ul>
                </article>
            </Transition>
        </div>
        <div class="actions">
            <template v-if="current">
                <button type="button" class="yes" @click="decide(true)">Approve</button>
                <button type="button" class="no" @click="decide(false)">Deny</button>
            </template>
            <button v-else type="button" class="yes" @click="restart">Start again</button>
        </div>
        <p class="result" aria-live="polite">{{ result }}</p>
    </div>
</template>

<style scoped>
.queue > * + * { margin-top: 1.1rem; }
.pile { display: grid; }

.ticket {
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    min-height: 15.5rem;
    padding: 1.4rem 1.5rem 1.2rem;
    background: var(--card);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 0.75rem;
    box-shadow: 0 1.2rem 2.4rem -1.2rem rgb(0 0 0 / 0.35);
}
h3 { margin: 0; font-size: 1.4rem; font-weight: 600; line-height: 1.15; letter-spacing: -0.015em; }
.ticket p { margin: 0.35rem 0 0.9rem; }
dl { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem 1rem; margin: auto 0 0; padding-top: 0.9rem; border-top: 1px solid var(--line); }
dl .file { grid-column: 1 / -1; }
dt { font-size: 0.95rem; line-height: 1.2; color: var(--mute); }
dd { margin: 0; font-weight: 500; font-size: 1.1rem; line-height: 1.35; overflow-wrap: anywhere; }

.end ul { list-style: none; margin: auto 0; padding: 0; }
.end li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.3rem 0; }
.end b { color: var(--mute); font-weight: 500; }
.end b.yes { color: color-mix(in srgb, var(--go) 70%, var(--text)); }

.actions { display: flex; gap: 0.7rem; }
.actions button {
    flex: 1;
    min-height: 3rem;
    border: 1px solid var(--line);
    border-radius: 0.6rem;
    font-size: 1.05rem;
    font-weight: 500;
    cursor: pointer;
    transition: transform 120ms ease-out, filter 160ms ease-out;
}
.actions .yes { background: var(--go); border-color: transparent; color: #fff; }
.actions .no { background: var(--card); color: var(--text); }
.actions button:active { transform: scale(0.98); }
@media (hover: hover) { .actions button:hover { filter: brightness(1.08); } }

.result { min-height: 3em; }

.approve-leave-active, .deny-leave-active { transition: transform 420ms cubic-bezier(0.5, 0, 0.8, 0.4), opacity 420ms ease-in; z-index: 1; }
.approve-enter-active, .deny-enter-active { transition: transform 320ms cubic-bezier(0.2, 0.8, 0.3, 1); }
.approve-enter-from, .deny-enter-from { transform: scale(0.93); }
.approve-leave-to { transform: translateX(-45%) scale(0.92); opacity: 0; }
.deny-leave-to { transform: translateY(30%) scale(0.96); opacity: 0; }

@media (max-aspect-ratio: 95/100) {
    .ticket { min-height: 13rem; padding: 1rem 1.15rem; }
    .queue > * + * { margin-top: 0.8rem; }
    h3 { font-size: 1.45rem; }
}
@media (prefers-reduced-motion: reduce) {
    .approve-leave-active, .deny-leave-active, .approve-enter-active, .deny-enter-active, .actions button { transition: none; }
}
</style>
