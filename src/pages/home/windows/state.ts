import { shallowRef } from "vue";

/** True while windows hang all around the visitor, so the sidebar makes room. */
export const surrounded = shallowRef(false);

/** Keeps drawing the glass while CSS moves its panes. Returns a way to stop. */
export function keepDrawing(wake: () => void, ms: number) {
    const until = performance.now() + ms;
    let frame = 0;
    const tick = () => {
        wake();
        frame = performance.now() < until ? requestAnimationFrame(tick) : 0;
    };
    tick();
    return () => cancelAnimationFrame(frame);
}
