import { shallowRef } from "vue";

// The bridge between the home page and the worlds on the coffee table. Nothing
// here imports three.js, so the page can use it before the renderer arrives.

export type WorldKey = "garage" | "gym" | "court";
export const WORLD_KEYS: readonly WorldKey[] = ["garage", "gym", "court"];

/** What the page tells the table. The renderer reads it on every frame. */
export const table = {
    /** Scroll position in stops. 0 is the arrival screen and 1 is the first world. */
    progress: 0,
    /** Set while the visitor holds a world's button. */
    hold: false,
    /** Counts presses of a world's button. */
    presses: 0,
    /** How far the visitor has turned the table, in radians. */
    yaw: 0,
    /** Cursor position from -1 to 1. */
    pointer: { x: 0, y: 0 },
    /** Asks for a new frame. The stage fills this in. */
    wake: () => {},
};

/** True while a world has the visitor's attention, so the page can make room. */
export const atTable = shallowRef(false);

type Listener = (open: boolean) => void;
let open = false;
let listener: Listener | null = null;

/** The stage subscribes here and loads the worlds when the home page opens. */
export function connectTable(next: Listener): () => void {
    listener = next;
    if (open) next(true);
    return () => {
        if (listener === next) listener = null;
    };
}

export function openTable() {
    open = true;
    listener?.(true);
}

export function closeTable() {
    open = false;
    atTable.value = false;
    Object.assign(table, { progress: 0, hold: false, yaw: 0 });
    listener?.(false);
}
