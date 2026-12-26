<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import AgentFace from './AgentFace.vue';
import { agents } from './kew-agents';

const emit = defineEmits<{ try: [text: string] }>();

const repo = 'https://github.com/trevorflahardy/kew';
const install = 'brew tap trevorflahardy/kew https://github.com/trevorflahardy/kew\nbrew install kew\nollama pull gemma4:26b\nkew init';
const copied = ref('');
let timer = 0;
async function copy() {
    try {
        await navigator.clipboard.writeText(install);
        copied.value = 'Copied';
    } catch { copied.value = 'Your browser blocked that. Select the text instead.'; }
    clearTimeout(timer);
    timer = window.setTimeout(() => { copied.value = ''; }, 2500);
}
onBeforeUnmount(() => clearTimeout(timer));

const order = ['developer', 'debugger', 'tester', 'security', 'docs-writer', 'doc-audit', 'error-finder', 'watcher'];
const crew = order.map((id) => agents.find((a) => a.id === id)!);
const samples: Record<string, string> = {
    developer: 'Refactor the config loader', debugger: 'Diagnose why the build hangs', tester: 'Write tests for the parser', security: 'Check for SQL injection',
    'docs-writer': 'Write docs for the CLI', 'doc-audit': 'Look for missing docs', 'error-finder': 'What could go wrong with this migration?', watcher: 'Give me a status report',
};
</script>

<template>
    <div class="notes">
        <section class="crew">
            <div class="lead">
                <h2>Eight hats, one crew</h2>
                <p>Kew listens for certain words in a task and hands it to the agent that knows the job. Pick one to send it a task.</p>
            </div>
            <ul>
                <li v-for="a in crew" :key="a.id">
                    <button type="button" @click="emit('try', samples[a.id])">
                        <AgentFace :agent="a.id" />
                        <span><strong>{{ a.id }}</strong>{{ a.job }}</span>
                        <em>Try “{{ a.triggers[0] === 'vulnerabilit' ? 'vulnerability' : a.triggers[0] }}” or “{{ a.triggers[a.triggers.length - 1] }}”</em>
                    </button>
                </li>
            </ul>
        </section>

        <section class="how">
            <h2>What’s really going on</h2>
            <div class="facts">
                <p><strong>The papers are rows in a database.</strong> Every task sits in one SQLite file, and a worker claims it in a single step so two can’t grab the same one.</p>
                <p><strong>The robots are tokio tasks.</strong> Four run at once unless you change it. Each talks to a local model through Ollama, or to the Claude API if you’d rather.</p>
                <p><strong>The bubbles are real tools.</strong> Agents can read a file, list a folder, search and write. A task gets 25 rounds at most, and nothing outside the project folder.</p>
                <p><strong>Claude only reads the answers.</strong> It never sees the back-and-forth, so you spend fewer API tokens.</p>
            </div>
            <p class="aside">The hats and trigger words match kew’s source code. The timing is made up, and so is the splitting: here it breaks at commas and “and”, while in real use Claude decides.</p>
        </section>

        <section class="install">
            <h2>Put it to work</h2>
            <div>
                <p>I wrote kew in Rust. It’s one program, and <code>kew init</code> sets up a project so Claude Code finds it.</p>
                <pre tabindex="0"><code>{{ install }}</code></pre>
                <div class="actions">
                    <button type="button" @click="copy">Copy the commands</button>
                    <a :href="repo">Read the source on GitHub</a>
                    <span aria-live="polite">{{ copied }}</span>
                </div>
            </div>
        </section>
    </div>
</template>

<style scoped>
.notes { display: grid; grid-template-columns: minmax(0, 1fr); }
section { padding: clamp(4rem, 8vw, 7rem) clamp(1.25rem, 4vw, 3.5rem); }
.crew { background: var(--wall); color: var(--on-wall); border-top: 4px solid var(--ink); }
.lead { display: flex; flex-wrap: wrap; align-items: end; gap: 1rem 3rem; }
.lead p { max-width: 27rem; }
.crew ul { list-style: none; margin: 2.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr)); gap: 0 3rem; }
.crew button { width: 100%; display: grid; grid-template-columns: 5rem 1fr; column-gap: 1.1rem; align-items: center; padding: 0.7rem 0; text-align: left; cursor: pointer; }
.crew button :deep(.face) { grid-row: span 2; transform-origin: 50% 90%; transition: transform 220ms cubic-bezier(0.34, 1.8, 0.64, 1); }
@media (hover: hover) { .crew button:hover :deep(.face) { transform: rotate(-7deg) scale(1.1); } }
.crew button:active :deep(.face) { transform: scale(0.94, 0.86); }
.crew span { align-self: end; line-height: 1.25; }
.crew strong { display: block; font-size: 1.5rem; font-weight: 500; line-height: 1.1; }
.crew em { align-self: start; font-style: normal; font-size: 1rem; opacity: 0.85; }

.how { background: var(--floor); color: #fff; border-top: 4px solid var(--ink); }
.facts { margin-top: 2.25rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 2rem 4rem; }
.facts strong { display: block; font-size: 1.45rem; font-weight: 500; line-height: 1.15; margin-bottom: 0.4rem; }
.aside { margin-top: 2.75rem; max-width: 44rem; }

.install { background: #fff3d6; color: var(--ink); border-top: 4px solid var(--ink); display: grid; grid-template-columns: 1fr minmax(0, 1.5fr); gap: 2rem 4rem; }
pre { margin: 1.5rem 0; padding: 1.1rem 1.25rem; overflow-x: auto; background: #fff; border: 4px solid var(--ink); border-radius: 1.25rem; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 1rem; line-height: 1.7; }
p code { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 0.9em; font-weight: 500; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem 1.5rem; }
.actions button { min-height: 3.25rem; padding: 0 1.25rem; background: #17b890; border: 4px solid var(--ink); border-radius: 1.1rem; font-weight: 500; box-shadow: 0 5px 0 var(--ink); cursor: pointer; transition: transform 90ms ease-out, box-shadow 90ms ease-out; }
.actions button:active { transform: translateY(5px); box-shadow: 0 0 0 var(--ink); }
a { display: inline-flex; align-items: center; min-height: 2.75rem; color: inherit; font-weight: 500; text-decoration: underline; text-decoration-thickness: 3px; text-decoration-color: #ff4f58; text-underline-offset: 0.25em; }
@media (max-width: 47rem) { .install { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) { .crew button :deep(.face), .actions button { transition: none; } }
</style>
