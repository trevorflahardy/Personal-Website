/** How long a key has to stay down. Matches the fill of the skip button. */
export const HOLD_MS = 700;

/**
 * Calls `done` once any key has been held down for a moment. Shortcuts such as
 * reload are left alone. Returns a function that stops listening.
 */
export function onAnyKeyHeld(done: () => void, onChange: (holding: boolean) => void = () => {}) {
    let held = "";
    let timer = 0;

    const release = () => {
        if (!held) return;
        held = "";
        window.clearTimeout(timer);
        onChange(false);
    };
    const press = (event: KeyboardEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return release();
        // Buttons keep their own keys.
        const onButton = event.target instanceof Element && event.target.closest("button");
        if (onButton && (event.key === "Enter" || event.key === " ")) return;
        // Tab still has to reach the buttons.
        if (event.key !== "Tab") event.preventDefault();
        // A repeat without a start is a key that was already down before this.
        if (held || event.repeat) return;
        held = event.code || event.key;
        onChange(true);
        timer = window.setTimeout(done, HOLD_MS);
    };
    const lift = (event: KeyboardEvent) => {
        if ((event.code || event.key) === held) release();
    };

    window.addEventListener("keydown", press);
    window.addEventListener("keyup", lift);
    window.addEventListener("blur", release);
    return () => {
        release();
        window.removeEventListener("keydown", press);
        window.removeEventListener("keyup", lift);
        window.removeEventListener("blur", release);
    };
}
