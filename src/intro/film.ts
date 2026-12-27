import { shallowRef } from "vue";
import type { RouteLocationNormalizedLoaded } from "vue-router";
import { useTheme } from "@/composables/useTheme";

// The intro film: sitting down in the room and putting the headset on. It plays
// over the site on the first visit and ends on the same picture as the live
// page, so the page can take over without a cut.
//
// Add `?intro` to the address to watch it again, or `?intro=off` to leave it out.

const SEEN_KEY = "intro-seen";
/** A slow connection gets the site instead of a longer wait. */
const LOAD_CEILING_MS = 9_000;
/** The film's last frame holds the site's window only where that window floats. */
const FITS = "(min-width: 1024px) and (min-aspect-ratio: 5/4)";

/** The film, ready to play, or null once it is over or was never wanted. */
export const film = shallowRef<HTMLVideoElement | null>(null);

function alreadySeen() {
    try {
        return localStorage.getItem(SEEN_KEY) === "1";
    } catch {
        // Storage is blocked, so the film would replay on every visit.
        return true;
    }
}

export function wantsFilm(route: RouteLocationNormalizedLoaded): boolean {
    const asked = new URLSearchParams(window.location.search).get("intro");
    if (route.path !== "/" || asked === "off") return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (!window.matchMedia(FITS).matches) return false;
    if (asked !== null) return true;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    return !connection?.saveData && !alreadySeen();
}

/** Loads the film for the visitor's theme. Meant for `trackBootAsset`. */
export async function loadFilm(report: (progress: number) => void): Promise<void> {
    const video = document.createElement("video");
    const name = useTheme().isDark.value ? "night" : "day";
    // AV1 is about half the size. Safari only plays it on newer chips.
    const av1 = video.canPlayType(`video/webm; codecs="av01.0.09M.10"`) === "probably";
    video.src = `/intro/${name}.${av1 ? "webm" : "mp4"}`;
    video.preload = "auto";
    video.playsInline = true;

    const ready = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), LOAD_CEILING_MS);
        const finish = (ok: boolean) => {
            clearTimeout(timer);
            resolve(ok);
        };
        video.addEventListener("canplaythrough", () => finish(true), { once: true });
        video.addEventListener("error", () => finish(false), { once: true });
        video.addEventListener("progress", () => {
            if (video.duration && video.buffered.length) {
                report(video.buffered.end(video.buffered.length - 1) / video.duration);
            }
        });
    });

    if (ready) film.value = video;
    else video.removeAttribute("src");
}

export function endFilm() {
    film.value?.pause();
    film.value = null;
    try {
        localStorage.setItem(SEEN_KEY, "1");
    } catch {
        // Nothing to remember it with.
    }
}
