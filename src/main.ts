import './index.css';

import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { MotionPlugin } from '@vueuse/motion'
import { vReveal } from './directives/reveal';
import { vMagnetic } from './directives/magnetic';
import { vGlassPane } from './glass/registry';
import { startBoot, trackBootAsset } from './boot/boot';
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
    if (wantsFilm(route)) trackBootAsset(loadFilm, 4);
}, () => {});

startBoot(router, () => firstScreenImages(router.currentRoute.value));
