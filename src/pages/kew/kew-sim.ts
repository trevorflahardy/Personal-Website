import { agentById, splitRequest, type AgentId, type Tool } from './kew-agents';

// The worker pool, acted out. States use kew's own names. Nothing here calls a
// model: the timings are made up so the queue is easy to follow.

export const WORKERS = 4; // kew's default pool size
export type TaskState = 'pending' | 'assigned' | 'running' | 'done';
export interface Task {
    id: number;
    text: string;
    agent: AgentId | null;
    state: TaskState;
    worker: number; // -1 until claimed
    steps: Tool[];
    step: number;
    since: number; // seconds in this state (or step)
    pace: number;
}

export const WALK = { queue: 0.7, desk: 1.15, cabinet: 1.3, home: 1.5 };

export function createSim(onChange: () => void) {
    let tasks: Task[] = [];
    let runs = 0;
    let homeFor = -1; // seconds since the results started walking back

    return {
        get tasks() { return tasks; },
        get homeFor() { return homeFor; },
        get finished() { return homeFor >= WALK.home; },
        get busy() { return tasks.length > 0 && homeFor < WALK.home; },
        send(request: string) {
            runs++;
            homeFor = -1;
            tasks = splitRequest(request).map((t, i) => ({
                ...t,
                id: runs * 100 + i,
                state: 'pending',
                worker: -1,
                steps: t.agent ? agentById(t.agent).steps : ['read_file'],
                step: 0,
                since: -0.28 * i,
                pace: 1.15 + ((i * 7) % 5) * 0.16,
            }));
            onChange();
        },
        tick(dt: number) {
            if (!tasks.length || homeFor >= WALK.home) return;
            let changed = false;
            for (const t of tasks) {
                t.since += dt;
                if (t.state === 'pending' && t.since > WALK.queue + 0.5) {
                    const free = Array.from({ length: WORKERS }, (_, w) => w).find((w) => !tasks.some((o) => o.worker === w && (o.state === 'assigned' || o.state === 'running')));
                    // One claim at a time, oldest first.
                    if (free === undefined || tasks.find((o) => o.state === 'pending') !== t) continue;
                    t.state = 'assigned'; t.worker = free; t.since = 0; changed = true;
                } else if (t.state === 'assigned' && t.since > WALK.desk) {
                    t.state = 'running'; t.since = 0; changed = true;
                } else if (t.state === 'running' && t.since > t.pace) {
                    t.since = 0; changed = true;
                    if (t.step < t.steps.length - 1) t.step++;
                    else t.state = 'done';
                }
            }
            if (homeFor < 0 && tasks.every((t) => t.state === 'done' && t.since > WALK.cabinet + 0.3)) { homeFor = 0; changed = true; }
            else if (homeFor >= 0) { homeFor += dt; if (homeFor >= WALK.home) changed = true; }
            if (changed) onChange();
        },
    };
}
export type Sim = ReturnType<typeof createSim>;
