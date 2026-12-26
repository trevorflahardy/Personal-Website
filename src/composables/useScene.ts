import { onBeforeUnmount, onMounted, ref, shallowRef, type Ref } from 'vue';
import type { RunnableScene } from '@/lib/three-stage';

// Loads a page's 3D scene on demand, pauses it while hidden or off screen, and
// frees it on leave. If WebGL is missing, `failed` turns true so the page can
// show a flat version. `create` should import the scene module dynamically.
export function useScene<T extends RunnableScene>(
    canvas: Readonly<Ref<HTMLCanvasElement | null>>,
    create: (canvas: HTMLCanvasElement, reducedMotion: boolean) => Promise<T | null>,
) {
    const scene = shallowRef<T | null>(null);
    const failed = ref(false);
    let inView = true;
    let gone = false;
    let visibility: IntersectionObserver | null = null;

    const run = () => scene.value?.setRunning(inView && !document.hidden);

    onMounted(async () => {
        document.addEventListener('visibilitychange', run);
        try {
            if (!canvas.value) return;
            const made = await create(canvas.value, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            if (gone) { made?.dispose(); return; }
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
