import { shallowRef } from "vue";
import type { Router } from "vue-router";
import { routerLinkName as home } from "../info";
import { projects, type Project } from "../projects";

// Opening a project: its window comes toward the visitor until it fills the
// view, and the real page takes over behind it. Going back plays it in reverse.
// `WindowPortal.vue` does the moving, because it has to outlive both pages.

export interface Frame {
    left: number;
    top: number;
    width: number;
    height: number;
    radius: number;
}

export interface Flight {
    project: Project;
    direction: "open" | "close";
    /** Finds where the window hangs in the room. A closing flight learns it late. */
    frame: (() => Frame) | null;
    /** Hidden behind the full picture, the pages can change places. */
    covered: () => void;
}

export const flight = shallowRef<Flight | null>(null);

/** The project the visitor opened from the ring, so that going back finds it. */
let opened: Project | null = null;

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Which window to hang in front when the home page is on its way back. */
export const comingBackTo = () => (opened ? projects.indexOf(opened) : -1);
export const cameBack = () => {
    opened = null;
};

export async function openProject(router: Router, project: Project, frame: () => Frame) {
    if (flight.value) return;
    opened = project;
    if (still()) return void router.push({ name: project.to });
    // The page loads while its window is on the way.
    const page = router.resolve({ name: project.to }).matched[0]?.components?.default;
    if (typeof page === "function") (page as () => Promise<unknown>)().catch(() => {});
    await new Promise<void>((covered) => {
        flight.value = { project, direction: "open", frame, covered };
    });
    await router.push({ name: project.to }).catch(() => {});
    // One breath for the page to paint.
    window.setTimeout(() => (flight.value = null), 420);
}

/** Tells a closing window where it hangs. */
export function land(frame: () => Frame) {
    const now = flight.value;
    if (now?.direction === "close" && !now.frame) flight.value = { ...now, frame };
}

export function watchForReturn(router: Router) {
    return router.beforeEach(async (to, from) => {
        if (!opened) return;
        // Any other way out of the project forgets where it came from.
        if (to.name !== home || from.name !== opened.to) {
            if (from.name === opened.to) opened = null;
            return;
        }
        if (still()) return;
        const project = opened;
        await new Promise<void>((covered) => {
            flight.value = { project, direction: "close", frame: null, covered };
        });
    });
}
