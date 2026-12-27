<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { createNoodle, prefersStillness, type Noodle } from "./noodle";
import { amountText, pasta } from "./recipes";

/** True once the visitor has had enough. */
const isEnough = defineModel<boolean>({ required: true });

const stage = useTemplateRef<HTMLElement>("stage");
const host = useTemplateRef<SVGGElement>("host");

/** What the noodle has swept away so far. */
const swept = ref(new Set<string>());
const hasPopup = ref(false);
const isClean = ref(false);
const closes = ref(0);
const excuses = ["Wait! Before you cook", "Are you sure?", "But the newsletter!", "One more thing"];

let noodle: Noodle | null = null;
let frame = 0;
let popup = 0;

/** In from the top right, down and round over the page, and off to the left. */
const way = (w: number, h: number) =>
    `M ${w * 0.78} -60 C ${w * 0.78} ${h * 0.1}, ${w * 1.04} ${h * 0.12}, ${w * 0.96} ${h * 0.3}`
    + ` S ${w * 0.1} ${h * 0.22}, ${w * 0.1} ${h * 0.46} S ${w * 0.96} ${h * 0.42}, ${w * 0.94} ${h * 0.66}`
    + ` S ${w * 0.3} ${h * 0.82}, ${-w * 0.35} ${h * 0.8}`;
const SHARE = 0.42;
/** How far along the head is when each thing goes. */
const SWEEPS: [string, number][] = [["story", 0.3], ["popup", 0.5], ["video", 0.68], ["cookies", 0.84]];

function sweep() {
    if (isEnough.value) return;
    isEnough.value = true;
    cancelAnimationFrame(frame);
    if (!noodle || !stage.value || prefersStillness()) {
        isClean.value = true;
        return;
    }
    const { clientWidth: w, clientHeight: h } = stage.value;
    noodle.setPath(way(w, h), Math.max(34, w * 0.085));
    const start = performance.now();
    const tick = (now: number) => {
        const head = Math.min((now - start) / 1900, 1) * (1 + SHARE);
        noodle?.show(head - SHARE, head);
        const gone = SWEEPS.filter(([, at]) => head > at).map(([name]) => name);
        if (gone.length > swept.value.size) swept.value = new Set(gone);
        if (head > 0.88) isClean.value = true;
        if (head < 1 + SHARE) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
}

function reset() {
    cancelAnimationFrame(frame);
    noodle?.show(0, 0);
    isEnough.value = false;
    isClean.value = false;
    swept.value = new Set();
    closes.value = 0;
}

/** Closed, it comes straight back. They always do. */
function closePopup() {
    hasPopup.value = false;
    closes.value += 1;
    popup = window.setTimeout(() => { hasPopup.value = true; }, 700);
}

defineExpose({ sweep, reset });

onMounted(() => {
    noodle = createNoodle(host.value!);
    noodle.show(0, 0);
    popup = window.setTimeout(() => { hasPopup.value = true; }, 1600);
});
onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    clearTimeout(popup);
});
</script>

<template>
    <div ref="stage" class="stage">
        <div class="messy" :class="{ out: isClean }" :inert="isClean" :aria-hidden="isClean">
            <div class="story" :class="{ gone: swept.has('story') }">
                <p class="site"><span>My Cosy Kitchen Diary</span><span>Page 1 of 9</span></p>
                <p class="headline">The garlic butter pasta that saved my marriage</p>
                <p class="prose">It was the autumn of 2009, and the leaves in Vermont were turning. I remember my grandmother’s hands. She never wrote anything down, which is why this post is nine pages long.</p>
                <p class="prose">But first, let me tell you about butter. Butter, to me, has always been about people. People like Gerald, who we’ll get to on page four.</p>
                <p class="prose">I should explain about the marriage. We had bought a wok.</p>
            </div>
            <div class="video" :class="{ gone: swept.has('video') }"><i class="pi pi-play" aria-hidden="true" />Ad ends in 29</div>
            <div v-show="hasPopup" class="popup" :class="{ gone: swept.has('popup') }">
                <button type="button" class="close" aria-label="Close the pop-up" @click="closePopup"><i class="pi pi-times" aria-hidden="true" /></button>
                <strong>{{ excuses[closes % excuses.length] }}</strong>
                <p>Join 90,000 readers for my weekly musings.</p>
                <span class="muse">Yes, muse at me</span>
            </div>
            <p class="cookies" :class="{ gone: swept.has('cookies') }">We and our 847 partners value your privacy.</p>
        </div>

        <div class="clean" :class="{ in: isClean }" :inert="!isClean" :aria-hidden="!isClean">
            <img src="/basta-app/pasta.webp" alt="" width="900" height="900" />
            <div class="recipe">
                <div class="top">
                    <h2>{{ pasta.title }}</h2>
                    <p>{{ pasta.minutes }} min, serves {{ pasta.serves }}</p>
                </div>
                <ul>
                    <li v-for="line in pasta.ingredients.slice(0, 4)" :key="line.name">
                        <span>{{ line.name }}</span><b>{{ amountText(line) }}</b>
                    </li>
                </ul>
            </div>
        </div>

        <svg class="sweeper" aria-hidden="true"><g ref="host" /></svg>
    </div>
</template>

<style scoped>
.stage { position: relative; width: 100%; max-width: 30rem; aspect-ratio: 30 / 35; }
.messy, .clean { position: absolute; inset: 0; overflow: hidden; border-radius: 24px; box-shadow: var(--shadow); }
p, h2, ul { margin: 0; padding: 0; }

/* The page. It has its own look on purpose, the same by day and by night. */
.messy { background: #fff; color: #111; font: 0.95rem / 1.5 Georgia, "Times New Roman", serif; transition: opacity 300ms ease, visibility 0s 300ms; }
.messy.out { opacity: 0; visibility: hidden; }
.story { padding: 1.4rem 1.6rem; }
.site { display: flex; justify-content: space-between; color: #555; font: 0.85rem / 1.4 system-ui, sans-serif; }
.headline { margin: 0.9rem 0 0.8rem; font-size: 1.75rem; line-height: 1.15; text-wrap: balance; }
.prose { margin-bottom: 0.8rem; color: #404040; }
.video, .popup, .cookies { position: absolute; font-family: system-ui, sans-serif; }
.video { right: 1rem; bottom: 22%; display: grid; place-content: center; justify-items: center; gap: 0.5rem; width: 11rem; aspect-ratio: 16 / 10; background: #2b3342; color: #fff; font-size: 0.85rem; }
.popup { left: 1.6rem; bottom: 12%; width: 15.5rem; padding: 1.1rem; background: #fff; box-shadow: 0 8px 34px rgb(0 0 0 / 0.28); font-size: 0.9rem; line-height: 1.4; animation: pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1); }
.popup strong { display: block; padding-right: 2rem; font-size: 1.05rem; }
.popup p { margin: 0.3rem 0 0.8rem; color: #4a4a4a; }
.muse { display: grid; place-items: center; min-height: 2.5rem; background: #456385; color: #fff; font-weight: 600; }
.close { position: absolute; top: 0; right: 0; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; color: #555; font-size: 0.8rem; cursor: pointer; }
.cookies { right: 0; bottom: 0; left: 0; padding: 0.8rem 1.6rem; background: #e8e8e8; color: #333; font-size: 0.85rem; }
@keyframes pop { from { opacity: 0; transform: scale(0.8); } }

.story, .video, .popup, .cookies { transition: transform 650ms cubic-bezier(0.4, 0, 0.9, 0.5), opacity 650ms ease-in; }
.gone { opacity: 0; }
.story.gone { transform: translateY(-14%) rotate(-3deg); }
.video.gone { transform: translate(70%, 60%) rotate(24deg); }
.popup.gone { transform: translate(-90%, 50%) rotate(-22deg); }
.cookies.gone { transform: translateY(110%); }

.clean { display: flex; flex-direction: column; background: var(--card); color: var(--ink); opacity: 0; visibility: hidden; transform: scale(0.97); transition: opacity 400ms ease, transform 600ms cubic-bezier(0.2, 1.2, 0.4, 1), visibility 0s; }
.clean.in { opacity: 1; visibility: visible; transform: none; }
.clean img { flex: 1; width: 100%; min-height: 0; object-fit: cover; object-position: 50% 42%; }
.recipe { padding: 1.3rem 1.6rem 0.6rem; }
.top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 1rem; margin-bottom: 0.8rem; }
h2 { font-size: 1.45rem; font-weight: 650; letter-spacing: -0.02em; line-height: 1.25; }
.top p { color: var(--soft); }
ul { list-style: none; }
li { display: flex; justify-content: space-between; padding: 0.7rem 0; border-top: 1px solid var(--line); }
b { font-weight: 600; }
.sweeper { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 10px 10px rgb(0 0 0 / 0.3)); pointer-events: none; }

@media (max-width: 480px) {
    .stage { aspect-ratio: 30 / 37; }
    .headline { font-size: 1.45rem; }
    .video { width: 9rem; bottom: 26%; }
    .popup { left: 1rem; width: 14rem; }
}
@media (prefers-reduced-motion: reduce) {
    .popup { animation: none; }
    .messy, .clean, .story, .video, .popup, .cookies { transition: none; }
}
</style>
