/** How far a finger moves, in pixels, before it counts as a swipe. */
const ENOUGH = 28;

/** The nearest panel around `node` that has something left to scroll. */
function panelAt(node: EventTarget | null, until: HTMLElement) {
    for (let at = node as HTMLElement | null; at && at !== until; at = at.parentElement) {
        if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
    }
    return null;
}

/**
 * One swipe, one step: calls `step` with 1 for up and -1 for down as soon as the
 * finger has moved enough, and not again until it lifts. A long panel under the
 * finger scrolls first, and only a swipe that starts at its end turns the page.
 */
export function onSwipe(surface: HTMLElement, step: (direction: 1 | -1) => void) {
    let start: { x: number; y: number } | null = null;
    let room = { up: 0, down: 0 };
    let turned = false;

    const down = (event: TouchEvent) => {
        turned = false;
        // A second finger is not a swipe, nor is one on a held button or the menu.
        const busy = (event.target as HTMLElement).closest("[data-hold], .shell-menu");
        start = event.touches.length > 1 || busy ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
        const panel = panelAt(event.target, surface);
        room = panel ? { up: panel.scrollTop, down: panel.scrollHeight - panel.clientHeight - panel.scrollTop } : { up: 0, down: 0 };
    };
    const move = (event: TouchEvent) => {
        if (!start) {
            if (turned && event.cancelable) event.preventDefault();
            return;
        }
        const x = event.touches[0].clientX - start.x;
        const y = start.y - event.touches[0].clientY;
        if ((y > 0 ? room.down : room.up) > 1) return;
        // The browser must not scroll as well. Tiny moves are still taps.
        if (Math.abs(y) > 4 && event.cancelable) event.preventDefault();
        if (Math.abs(y) < ENOUGH || Math.abs(y) < Math.abs(x)) return;
        start = null;
        turned = true;
        step(y > 0 ? 1 : -1);
    };
    const up = () => {
        start = null;
    };

    // A busy phone does not wait for `move` before it scrolls by itself, so tell
    // it beforehand. Panels inside are scrollers of their own and still move.
    const before = surface.style.touchAction;
    surface.style.touchAction = "pinch-zoom";
    surface.addEventListener("touchstart", down, { passive: true });
    surface.addEventListener("touchmove", move, { passive: false });
    surface.addEventListener("touchend", up, { passive: true });
    surface.addEventListener("touchcancel", up, { passive: true });
    return () => {
        surface.style.touchAction = before;
        surface.removeEventListener("touchstart", down);
        surface.removeEventListener("touchmove", move);
        surface.removeEventListener("touchend", up);
        surface.removeEventListener("touchcancel", up);
    };
}
