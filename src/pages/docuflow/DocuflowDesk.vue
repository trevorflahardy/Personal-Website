<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useScene } from '@/composables/useScene';
import { useTheme } from '@/composables/useTheme';
import MarkdownView from './MarkdownView';
import { accents, files } from './docuflow-data';
import { MAX_PAGES, inkOn, typeset, type Paint } from './press';

const accent = defineModel<string>('accent', { required: true });

const { isDark } = useTheme();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const editor = useTemplateRef<HTMLTextAreaElement>('editor');

const texts = ref(Object.fromEntries(files.map((f) => [f.id, f.text])));
const open = ref(files[0].id);
const flat = ref(false);
const page = ref(0);

const { scene, failed } = useScene(canvas, async (el, reducedMotion) => {
    const [{ createPaperScene }] = await Promise.all([
        import('./paper-scene'),
        ...['700 40px', '420 21px', 'italic 420 21px'].map((f) => document.fonts.load(`${f} "Literata Variable"`)),
        ...['420 18px', '700 18px'].map((f) => document.fonts.load(`${f} "Spline Sans Mono Variable"`)),
    ]);
    fontsReady.value = true;
    return createPaperScene(el, { reducedMotion, onPick: select });
});

const source = computed({ get: () => texts.value[open.value], set: (v: string) => { texts.value[open.value] = v; } });
const fontsReady = ref(false); // line breaks depend on the real letter widths
const set = computed(() => { void fontsReady.value; return typeset(source.value); });
const changed = computed(() => source.value !== files.find((f) => f.id === open.value)!.text);

const paint = computed<Paint>(() => ({
    paper: isDark.value ? '#221c1a' : '#ffffff',
    text: isDark.value ? '#f6eee8' : '#1c0f0a',
    soft: isDark.value ? '#94877f' : '#85776f',
    accent: accent.value,
    onAccent: inkOn(accent.value),
}));

function select(start: number, end: number) {
    const el = editor.value;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(start, end);
    // Bring the line to the middle of the editor.
    const row = el.scrollHeight * (start / Math.max(1, source.value.length));
    el.scrollTo({ top: row - el.clientHeight / 2 });
    onCaret();
}
function onCaret() {
    const el = editor.value;
    if (!el) return;
    scene.value?.setCaret(el.selectionStart);
    const b = set.value.blocks.find((x) => el.selectionStart >= x.start && el.selectionStart <= x.end + 1);
    if (b) page.value = b.page;
}
const turn = (by: number) => {
    page.value = Math.min(set.value.pages - 1, Math.max(0, page.value + by));
    scene.value?.turnTo(page.value);
};

watch(source, async () => {
    if (swapping) return;
    scene.value?.setDoc(set.value.blocks, set.value.pages, 'edit');
    page.value = Math.min(page.value, set.value.pages - 1);
    await nextTick();
    if (document.activeElement === editor.value) onCaret();
});
let swapping = false;
async function openFile(id: string) {
    if (id === open.value) return;
    swapping = true;
    open.value = id;
    page.value = 0;
    scene.value?.setCaret(-1);
    scene.value?.setDoc(set.value.blocks, set.value.pages, 'swap');
    await nextTick();
    swapping = false;
    editor.value?.scrollTo({ top: 0 });
}
const reset = () => { source.value = files.find((f) => f.id === open.value)!.text; };

watch(paint, (p) => scene.value?.setPaint(p, isDark.value));
watch(scene, (s) => {
    if (!s) return;
    s.setPaint(paint.value, isDark.value);
    s.setDoc(set.value.blocks, set.value.pages, 'swap');
});
</script>

<template>
    <section class="desk">
        <h1 class="hidden-title">Docuflow</h1>
        <canvas v-show="!failed && !flat" ref="canvas" class="paper" :class="{ ready: scene }" aria-hidden="true" />

        <div class="write">
            <div class="files" role="group" aria-label="Open a file">
                <button v-for="f in files" :key="f.id" type="button" :aria-pressed="open === f.id" @click="openFile(f.id)">{{ f.name }}</button>
            </div>
            <label class="hidden-title" for="docuflow-editor">Markdown for {{ files.find((f) => f.id === open)!.name }}</label>
            <textarea
                id="docuflow-editor" ref="editor" v-model="source" spellcheck="false" autocapitalize="off" maxlength="12000" data-lenis-prevent
                @keyup="onCaret" @click="onCaret" @focus="onCaret" @blur="scene?.setCaret(-1)"
            />
            <div class="tools">
                <div class="colors" role="group" aria-label="Accent colour">
                    <button v-for="a in accents" :key="a.value" type="button" :style="{ '--dot': a.value }" :aria-label="a.name" :aria-pressed="accent === a.value" @click="accent = a.value" />
                    <label class="any">Any colour<input v-model="accent" type="color"></label>
                </div>
                <button v-if="changed" type="button" class="link" @click="reset">Start this file over</button>
            </div>
        </div>

        <div v-if="flat || failed" class="flat" tabindex="0" role="region" aria-label="The finished page" data-lenis-prevent>
            <MarkdownView :source="source" />
        </div>

        <div class="view">
            <template v-if="!flat && !failed && set.pages > 1">
                <button type="button" class="link" :disabled="page === 0" @click="turn(-1)">Back</button>
                <span aria-live="polite">Page {{ page + 1 }} of {{ set.pages }}</span>
                <button type="button" class="link" :disabled="page === set.pages - 1" @click="turn(1)">Next</button>
            </template>
            <span v-if="set.cut && !flat && !failed">Only the first {{ MAX_PAGES }} pages are set here.</span>
            <button v-if="!failed" type="button" class="link" @click="flat = !flat">{{ flat ? 'Back to paper' : 'Read it as plain text' }}</button>
        </div>
    </section>
</template>

<style scoped>
.desk { position: relative; height: 100vh; height: 100dvh; min-height: 38rem; overflow: hidden; }
.paper { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 400ms ease; }
.paper.ready { opacity: 1; }
.hidden-title { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.write { position: absolute; inset: 4.5rem auto 1.25rem clamp(1.25rem, 4vw, 3.5rem); width: min(41vw, 42rem); display: flex; flex-direction: column; }
.files { display: flex; flex-wrap: wrap; gap: 0 1.5rem; }
.files button, .link, .any { min-height: 2.75rem; font-family: var(--mono); font-size: 0.98rem; cursor: pointer; }
.files button[aria-pressed="true"] { font-weight: 500; text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 0.4em; }

textarea {
    flex: 1;
    min-height: 0;
    width: 100%;
    margin: 0.5rem 0;
    padding: 0.5rem 1rem 3rem 0;
    resize: none;
    border: 0;
    outline: none;
    background: transparent;
    color: inherit;
    caret-color: currentColor;
    font-family: var(--mono);
    font-size: clamp(1rem, 1.25vw, 1.2rem);
    font-weight: 500;
    line-height: 1.6;
    mask-image: linear-gradient(#000 calc(100% - 2.5rem), transparent);
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, currentColor 45%, transparent) transparent;
}
textarea:focus-visible { outline: none; }
textarea::selection { background: var(--ink); color: var(--wall); }
.write:focus-within textarea { box-shadow: inset 0 3px 0 -1px currentColor; }

.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.5rem; }
.colors { display: flex; align-items: center; }
.colors button { position: relative; width: 2.75rem; height: 2.75rem; cursor: pointer; }
.colors button::before { content: ""; position: absolute; inset: 0.55rem; border-radius: 50%; background: var(--dot); border: 2px solid var(--ink); transition: inset 140ms ease-out; }
.colors button[aria-pressed="true"]::before { inset: 0.25rem; border-width: 4px; }
.any { position: relative; display: inline-flex; align-items: center; margin-left: 0.6rem; }
.any, .link { text-decoration: underline; text-underline-offset: 0.3em; }
.any input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.any:focus-within { outline: 3px solid currentColor; outline-offset: 2px; }

.view { position: absolute; right: clamp(1.25rem, 4vw, 3.5rem); bottom: 1.25rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.25rem; font-family: var(--mono); font-size: 0.98rem; }
.link:disabled { opacity: 0.45; text-decoration: none; cursor: default; }
@media (hover: hover) { .link:not(:disabled):hover, .any:hover, .files button:hover { text-decoration: underline; text-decoration-thickness: 3px; opacity: 1; } }

.flat { position: absolute; top: 4.5rem; bottom: 4.75rem; right: clamp(1.25rem, 4vw, 3.5rem); width: min(44vw, 44rem); overflow-y: auto; padding: 2.5rem clamp(1.5rem, 3vw, 3rem); background: var(--sheet); color: var(--sheet-ink); }
.flat :deep(.printed > * + *) { margin-top: 1rem; }
.flat :deep(:is(h2, h3, h4, h5, h6)) { font-size: 1.3rem; }
.flat :deep(.level-1) { font-size: 2.9rem; }
.flat :deep(.level-2) { font-size: 1.8rem; margin-top: 2rem; }
.flat :deep(ul) { list-style: disc; padding-left: 1.4rem; }
.flat :deep(ol) { list-style: decimal; padding-left: 1.4rem; }
.flat :deep(li.task) { list-style: none; margin-left: -1.4rem; }
.flat :deep(li input) { margin-right: 0.6rem; accent-color: var(--accent); }
.flat :deep(blockquote), .flat :deep(.part) { display: block; padding: 0.8rem 1.1rem; background: var(--accent); color: var(--on-accent); font-weight: 500; }
.flat :deep(code) { font-family: var(--mono); font-size: 0.88em; overflow-wrap: anywhere; }
.flat :deep(pre) { padding: 1rem 1.1rem; background: #201a18; color: #f4efe9; overflow-x: auto; }
.flat :deep(hr) { border: 0; height: 4px; background: var(--accent); }
.flat :deep(a) { text-decoration: underline; text-decoration-color: var(--accent); }
.flat :deep(:is(th, td)) { padding: 0.4rem 1.5rem 0.4rem 0; text-align: left; border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); }

@media (max-width: 56rem), (max-aspect-ratio: 105/100) {
    .desk { height: auto; min-height: 0; display: flex; flex-direction: column; padding: 3.75rem 1.25rem 1rem; }
    .paper { position: relative; inset: auto; order: 1; margin-inline: -1.25rem; width: calc(100% + 2.5rem); height: 62vh; flex: none; mask-image: linear-gradient(#000 93%, transparent); }
    .view { position: static; order: 2; justify-content: center; }
    .write { position: static; order: 3; width: 100%; margin-top: 0.75rem; }
    textarea { flex: none; height: 46vh; border-block: 3px solid currentColor; font-size: 1rem; }
    .flat { position: static; order: 1; width: 100%; height: 62vh; flex: none; }
}
@media (prefers-reduced-motion: reduce) { .paper, .colors button::before { transition: none; } }
</style>
