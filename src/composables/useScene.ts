import { onBeforeUnmount, onMounted, ref, shallowRef, type Ref } from 'vue';
import type { RunnableScene } from '@/lib/three-stage';

// Loads a page's 3D scene on demand, pauses it while hidden or off screen, and
// frees it on leave. If WebGL is missing or far too slow, `failed` turns true so
// the page can show a flat version. `create` should import the scene module dynamically.
export function useScene<T extends RunnableScene>(
    canvas: Readonly<Ref<HTMLCanvasElement | null>>,
    create: (canvas: HTMLCanvasElement, reducedMotion: boolean) => Promise<T | null>,
) {
    const scene = shallowRef<T | null>(null);
    const failed = ref(false);
    let inView = true;
    let gone = false;
    let visibility: IntersectionObserver | null = null;

    // Building a scene blocks the page, so let the route's entrance finish first.
    const entrance = (el: HTMLElement) => {
        const page = el.closest('.page-swap__content');
        return Promise.allSettled(page?.getAnimations().map((a) => a.finished) ?? []);
    };

    const run = () => scene.value?.setRunning(inView && !document.hidden);

    onMounted(async () => {
        document.addEventListener('visibilitychange', run);
        try {
            if (!canvas.value) return;
            await entrance(canvas.value);
            if (gone) return;
            const made = await create(canvas.value, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            if (gone) { made?.dispose(); return; }
            await made?.ready;
            if (gone) { made?.dispose(); return; }
            made?.onTooSlow(() => {
                console.info('3D scene is too slow here, showing the flat version.');
                visibility?.disconnect();
                scene.value = null;
                made.dispose();
                failed.value = true;
            });
            scene.value = made;
        } catch (error) {
            console.warn('3D scene unavailable, showing the flat version.', error);
            failed.value = !gone;
            return;
        }
        visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; run(); });
        visibility.observe(canvas.value);
        run();
    });

    onBeforeUnmount(() => {
        gone = true;
        document.removeEventListener('visibilitychange', run);
        visibility?.disconnect();
        scene.value?.dispose();
        scene.value = null;
    });

    return { scene, failed };
}
