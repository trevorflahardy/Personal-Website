import { shallowRef, type Directive } from "vue";

// The bridge between the DOM and the WebGL glass. Nothing here imports
// three.js, so the entry bundle stays small and the renderer loads on its own.

export interface GlassPaneOptions {
    /** Corner radius in CSS px. Defaults to the element's own border radius. */
    radius?: number;
    /** Width of the polished edge in CSS px. */
    bevel?: number;
    /** Darker glass, which sets navigation apart from content. */
    sidebar?: boolean;
}

export type GlassMode = "css" | "webgl";

/** How far the lights in the room are turned down, from 0 to 1, so windows stand out. */
export const roomLight = { dim: 0 };

/** Which renderer is painting the glass right now. */
export const glassMode = shallowRef<GlassMode>("css");

type PaneListener = {
    add(el: HTMLElement, options: GlassPaneOptions): void;
    remove(el: HTMLElement): void;
};

const panes = new Map<HTMLElement, GlassPaneOptions>();
let listener: PaneListener | null = null;

/** The stage subscribes here; panes that already exist are replayed to it. */
export function connectPanes(next: PaneListener): () => void {
    listener = next;
    panes.forEach((options, el) => next.add(el, options));
    return () => {
        if (listener === next) listener = null;
    };
}

/** Switches the page between CSS glass and WebGL glass (see index.css). */
export function setGlassMode(mode: GlassMode) {
    glassMode.value = mode;
    document.documentElement.classList.toggle("gl-glass", mode === "webgl");
}

let settle: () => void;

/**
 * Resolves once the glass has painted its first frame, or once the site has
 * decided to stay on CSS glass. A loading screen can wait on this.
 */
export const glassSettled = new Promise<void>((resolve) => {
    settle = resolve;
});
export const markGlassSettled = () => settle();

/** `v-glass-pane` turns an element into a real pane of glass. */
export const vGlassPane: Directive<HTMLElement, GlassPaneOptions | undefined> = {
    mounted(el, { value }) {
        const options = value ?? {};
        el.dataset.glassPane = "";
        panes.set(el, options);
        listener?.add(el, options);
    },
    beforeUnmount(el) {
        panes.delete(el);
        listener?.remove(el);
    },
};
