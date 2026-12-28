import './index.css';

import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { MotionPlugin } from '@vueuse/motion'
import { vReveal } from './directives/reveal';
import { vMagnetic } from './directives/magnetic';
import { startBoot, trackBootAsset } from './boot/boot';
import { glassSettled, vGlassPane } from './glass/registry';
import { tableSettled } from './worlds/state';
import { firstScreenImages } from './boot/first-screen';
import { loadFilm, wantsFilm } from './intro/film';

createApp(App)
    .use(router)
    .use(MotionPlugin)
    .directive('reveal', vReveal)
    .directive('magnetic', vMagnetic)
    .directive('glass-pane', vGlassPane)
    .mount('#app')

// Fetch the glass renderer behind the boot veil, so it is ready when the room
// appears. Full-bleed pages do not show the room.
router.isReady().then(() => {
    const route = router.currentRoute.value;
    if (!route.meta.fullBleed) trackBootAsset(import('./glass/stage'));
    if (wantsFilm(route)) trackBootAsset(loadFilm, 12);
}, () => {});

/** The town is the last thing to get ready. A slow phone goes on without it. */
const TOWN_CEILING_MS = 25_000;

startBoot(
    router,
    () => firstScreenImages(router.currentRoute.value),
    () => {
        const route = router.currentRoute.value;
        if (route.meta.fullBleed) return [];
        if (route.path !== '/') return [glassSettled];
        return [glassSettled, Promise.race([tableSettled, new Promise((done) => setTimeout(done, TOWN_CEILING_MS))])];
    },
);
