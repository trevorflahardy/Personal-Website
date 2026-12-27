import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import { compile, PatternError, run, type Machine, type Phase, type StageId } from './regex-engine';

/** Everywhere a machine has been, and where it is now. */
export function trailOf(machine: Machine, seen: Phase[], stuck = false) {
    return {
        here: seen.length ? seen[seen.length - 1].active : [machine.start],
        states: new Set([machine.start, ...seen.flatMap((s) => s.active)]),
        edges: new Set(seen.flatMap((s) => s.moves)),
        stuck,
    };
}

/** Reads `text` against `pattern` one character at a time. */
export function useReading(pattern: Ref<string>, text: Ref<string>) {
    const still = useMediaQuery('(prefers-reduced-motion: reduce)');
    // A pattern that doesn't work yet keeps the last machine that did.
    let last: Record<StageId, Machine>;
    const built = computed(() => {
        try {
            if (!pattern.value) throw new PatternError('Type a pattern first.', 0);
            last = compile(pattern.value);
            return { machines: last, problem: '' };
        } catch (error) {
            return { machines: last, problem: error instanceof PatternError ? error.message : 'I can’t read that pattern.' };
        }
    });
    const machine = computed(() => built.value.machines.min);
    const problem = computed(() => built.value.problem);
    const result = computed(() => run(machine.value, text.value));
    const steps = computed(() => result.value.phases);
    /** The state after each character that was accepted. */
    const visited = computed(() => steps.value.filter((s) => !s.lost).map((s) => s.active[0]));

    const read = ref(0);
    const done = computed(() => read.value >= steps.value.length);
    const trail = computed(() => trailOf(machine.value, steps.value.slice(0, read.value), done.value && !result.value.accepted));

    let timer = 0;
    function play() {
        clearInterval(timer);
        if (still.value) { read.value = steps.value.length; return; }
        read.value = 0;
        timer = window.setInterval(() => { if (done.value) clearInterval(timer); else read.value++; }, 280);
    }
    function show(count: number) {
        clearInterval(timer);
        read.value = Math.min(count, steps.value.length);
    }
    // While someone is typing, keep up with them and don't start over.
    watch([pattern, text], () => show(Infinity), { flush: 'sync' });
    onBeforeUnmount(() => clearInterval(timer));

    return { machine, problem, result, steps, visited, read, done, trail, play, show };
}
