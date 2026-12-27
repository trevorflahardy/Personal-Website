<script setup lang="ts">
import '@fontsource-variable/archivo/wdth.css';
import { ref, useTemplateRef } from 'vue';
import { useLenis } from '@/composables/useLenis';
import DinnerDemo from './DinnerDemo.vue';
import MessyPage from './MessyPage.vue';
import NoodleTrail from './NoodleTrail.vue';
import ReadingDemo from './ReadingDemo.vue';
import SearchDemo from './SearchDemo.vue';
import ServingsDemo from './ServingsDemo.vue';
import ShoppingDemo from './ShoppingDemo.vue';

useLenis();

const isEnough = ref(false);
const messy = useTemplateRef<InstanceType<typeof MessyPage>>('messy');
</script>

<template>
    <article class="basta">
        <NoodleTrail />

        <header class="hero">
            <div class="copy">
                <p class="brand"><img src="/basta-icon.svg" alt="" width="64" height="64" />Basta</p>
                <h1>{{ isEnough ? 'Enough nonsense.' : 'You wanted a pasta recipe.' }}</h1>
                <p class="lead">Basta is an iPhone app I’m building to keep your recipes. Share a post, a web page or a photo of a cookbook to it, and it saves just the recipe. The name is Italian for “enough”. It isn’t out yet.</p>
                <button v-if="!isEnough" type="button" class="press" @click="messy?.sweep()">Basta!</button>
                <button v-else type="button" class="again" @click="messy?.reset()">Bring the nonsense back</button>
            </div>
            <MessyPage ref="messy" v-model="isEnough" class="page" />
        </header>

        <section class="reading">
            <i data-noodle="left" class="a" /><i data-noodle="down" class="b" /><i data-noodle="down" class="c" />
            <div class="words">
                <h2>Share a recipe to Basta, lose the life story<em>,</em></h2>
                <p>You find a recipe the way you always do, tap Share, and pick Basta. It reads the whole thing so you don’t have to. Pick a place to see what it keeps.</p>
            </div>
            <ReadingDemo />
        </section>

        <section class="cooking side">
            <i data-noodle="left" class="a" /><i data-noodle="down" class="b" /><i data-noodle="down" class="c" />
            <ServingsDemo class="demo" />
            <div class="words">
                <h2>cook it for two or for twelve<em>,</em></h2>
                <p>Change how many people are eating and every amount follows. Tick things off as they go in the pan.</p>
                <p>When you start cooking, the screen stays on, and the step you’re at shows on the Lock Screen too.</p>
            </div>
        </section>

        <section class="finding">
            <i data-noodle="right" class="a" /><i data-noodle="down" class="b" /><i data-noodle="down" class="c" />
            <div class="words">
                <h2>find it again any time<em>,</em></h2>
                <p>Search the way you’d say it. Basta shows what it understood, and you can take a part out if you were being too picky.</p>
            </div>
            <SearchDemo />
        </section>

        <section class="shop side">
            <i data-noodle="left" class="a" /><i data-noodle="down" class="b" /><i data-noodle="down" class="c" />
            <div class="words">
                <h2>shop once for the week<em>,</em></h2>
                <p>Pick a few recipes and they turn into one list, in the order you’d walk the store. If two of them need butter, it’s added up for you.</p>
                <p>You can send the list to Reminders, or to whoever is at the store.</p>
            </div>
            <ShoppingDemo class="demo" />
        </section>

        <section class="dinner">
            <i data-noodle="left" class="a" /><i data-noodle="down" class="b" /><i data-noodle="down" class="c" />
            <div class="words">
                <h2>and dinner is decided<em>.</em></h2>
                <p>Open Basta and it suggests something to cook right now, from the recipes you’ve saved, and tells you why. Try a few moments.</p>
            </div>
            <DinnerDemo />
        </section>

        <footer class="why">
            <div class="icon">
                <i data-noodle="left" class="a" /><i data-noodle="down" class="b" /><i data-noodle="right" class="c" /><i data-noodle="up" class="d" /><i data-noodle="left" class="e" />
                <img src="/basta-icon.svg" alt="" width="160" height="160" />
            </div>
            <div class="story">
                <h2>Why I’m building it</h2>
                <p>Saving a recipe shouldn’t need an account, a subscription or a pop-up. So Basta has none of them, and no ads or tracking either. In my notes the name also stands for Banishing Annoying Subscriptions, Tracking, and Ads.</p>
                <p>Your recipes are read on your iPhone and kept on your iPhone. I can’t see them, and I don’t want to.</p>
            </div>
            <div class="story">
                <h2>Where it is now</h2>
                <p>It runs on my own iPhone. A small group of testers comes next, then the App Store.</p>
                <p>I’m writing it in Swift and SwiftUI. It also has widgets, works with Siri, and fills the whole screen when you open an iPhone Duo.</p>
                <p class="links"><a href="/basta/">Get help with Basta</a><a href="/basta/privacy/">Read the privacy policy</a></p>
            </div>
        </footer>
    </article>
</template>

<style scoped>
.basta {
    /* The app's own colors, light then dark. */
    --paper: #f9f6f3;
    --card: #fff;
    --ink: #241613;
    --soft: #655a54;
    --line: #e6ddd6;
    --ring: #8a7f78;
    --butter: #ffefd0;
    --butter-deep: #f3d8a4;
    --butter-text: #64533f;
    --cocoa: #6b4a2e;
    --press: #f5793b;
    --accent: #ae3d05;
    --noodle-edge: #e3a64a;
    --noodle-body: #ffd98f;
    --noodle-rib: #edb55c;
    --noodle-shine: #ffedc4;
    --noodle-mouth: #6b3a12;
    --shadow: 0 7px 22px rgb(150 79 31 / 0.13);
    --side: clamp(1.25rem, 6vw, 6.5rem);

    position: relative;
    isolation: isolate;
    overflow-x: clip;
    background: var(--paper);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "Archivo Variable", system-ui, sans-serif;
    font-size: 1.2rem;
    line-height: 1.5;
}
:global(.dark .basta) {
    --paper: #141110;
    --card: #231f1c;
    --ink: #faf4ef;
    --soft: #bdb2ab;
    --line: #38302b;
    --ring: #978c85;
    --butter: #3d2c18;
    --butter-deep: #6a4c27;
    --butter-text: #d9c6a8;
    --cocoa: #e3be82;
    --press: #ff8a4c;
    --accent: #ffa06b;
    --noodle-edge: #a9732c;
    --noodle-body: #e2b062;
    --noodle-rib: #b98338;
    --noodle-shine: #f6d79a;
    --noodle-mouth: #2b1512;
    --shadow: 0 0 0 1px rgb(255 235 219 / 0.07);
}
.basta :deep(:focus-visible) { outline: 3px solid var(--accent); outline-offset: 3px; }
p, h1, h2 { margin: 0; }
header, section, footer { position: relative; z-index: 1; padding-inline: var(--side); }

/* Wide lettering is the brand's, for the page's one sentence. */
h1, h2 { font-family: "Archivo Variable", system-ui, sans-serif; font-stretch: 125%; letter-spacing: -0.035em; text-wrap: balance; }
h1 { font-size: clamp(2.7rem, 5.4vw, 5.9rem); font-weight: 800; line-height: 0.98; }
h2 { font-size: clamp(2.05rem, 3.9vw, 4.2rem); font-weight: 650; line-height: 1.02; }
em { color: var(--press); font-style: normal; }

.hero { display: grid; grid-template-columns: 1.15fr 1fr; align-items: center; gap: 3rem clamp(2rem, 5vw, 6rem); min-height: 100vh; min-height: 100dvh; padding-block: 5.5rem 3rem; background: var(--butter); }
.hero .page { justify-self: center; z-index: 1; }
.brand { display: flex; align-items: center; gap: 0.9rem; margin-bottom: 1.6rem; font-size: 1.5rem; font-weight: 600; }
.brand img { width: 3.6rem; height: 3.6rem; }
.lead { max-width: 33rem; margin: 1.6rem 0 2rem; font-size: 1.3rem; }
.press, .again { min-height: 3.6rem; padding: 0 2.4rem; border-radius: 99px; font-size: 1.3rem; font-weight: 600; cursor: pointer; transition: transform 200ms ease; }
.press { background: var(--press); color: #1a120f; }
.again { background: var(--card); }
.press:active, .again:active { transform: scale(0.96); }

section { padding-block: clamp(11rem, 26vh, 17rem) 0; }
.words p { max-width: 34rem; margin-top: 1.4rem; }
.words h2 { max-width: 13em; }
.words { margin-bottom: 2.8rem; }
.side { display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 3rem clamp(2rem, 6vw, 7rem); }
.shop { grid-template-columns: 1fr 1.35fr; }
.side .words { position: sticky; top: 22vh; margin-bottom: 0; }

/* The noodle's way: over the gap above each section, then down behind what's in it. */
i[data-noodle] { position: absolute; width: 0; height: 0; }
.a { top: clamp(4.5rem, 11vh, 7rem); }
.b { top: 60%; }
.reading .a { left: 78%; }
.reading .b { left: 70%; }
.cooking .a { left: 60%; }
.cooking .b { left: 25%; }
.finding .a { left: 40%; }
.finding .b { top: 34%; left: 97%; }
.shop .a { --go: down; left: 95.5%; }
.shop .b { left: 97%; }
.dinner .a { left: 72%; }
.dinner .b { left: 57%; }
section .c { display: none; }

.why { display: grid; grid-template-columns: auto 1fr 1fr; align-items: start; gap: 3rem clamp(2rem, 5vw, 5rem); padding-block: clamp(14rem, 32vh, 20rem) 8rem; }
.why h2 { font-size: clamp(1.6rem, 2.2vw, 2.3rem); line-height: 1.1; }
.why p { max-width: 30rem; margin-top: 1.1rem; }
.icon { position: relative; width: 10rem; margin: 1.5rem 3.5rem 0 3rem; }
.icon img { position: relative; width: 100%; height: auto; }
.icon .a { top: -4.2rem; left: 50%; }
.icon .b { top: 50%; left: -4.2rem; }
.icon .c { top: calc(100% + 4.2rem); left: 50%; }
.icon .d { top: 50%; left: calc(100% + 4.2rem); }
.icon .e { top: -1.6rem; left: 62%; }
.links { display: flex; flex-wrap: wrap; gap: 0.6rem 2rem; }
.links a { color: var(--accent); font-weight: 600; text-decoration: underline; text-underline-offset: 0.25em; }

@media (max-width: 980px) {
    .hero, .side, .shop { grid-template-columns: 1fr; }
    .hero { align-content: center; }
    .side .words { position: static; }
    .cooking .words { order: -1; }
    .why { grid-template-columns: 1fr; }
    .why .icon { justify-self: center; margin-block: 0 3.5rem; }
    /* No room beside the words, so it crosses between sections and goes past them off the edge. */
    .basta section .a { left: 50%; }
    .basta section .b, .basta section .c { left: 112%; }
    .basta section .b { top: 9rem; }
    .basta section .c { top: 100%; display: block; }
    .basta .cooking.side .b, .basta .cooking.side .c, .basta .shop.side .b, .basta .shop.side .c { left: -12%; }
    .basta section.reading .a { left: 12%; }
    .reading .a, .dinner .a { --go: right; }
    .shop .a { --go: left; }
}
@media (max-width: 760px) {
    .basta { font-size: 1.1rem; }
    .lead { font-size: 1.15rem; }
    section { padding-top: 10rem; }
    .a { top: 5rem; }
}
</style>
