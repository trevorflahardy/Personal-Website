import { shallowRef } from "vue";
import type { RouteLocationNormalizedLoaded } from "vue-router";
import { useTheme } from "@/composables/useTheme";
import { onAnyKeyHeld } from "./hold";

// The intro film: sitting down in the room and putting the headset on. It plays
// over the site on the first visit and ends on the same picture as the live
// page, so the page can take over without a cut.
//
// Add `?intro` to the address to watch it again, or `?intro=off` to leave it out.

const SEEN_KEY = "intro-seen";
/** A download that has stopped for this long is given up. */
const STALL_MS = 10_000;
/** How long the browser gets to open the downloaded film. */
const OPEN_MS = 4_000;
/** The loading screen offers to skip the film once it has taken this long. */
const OFFER_SKIP_MS = 5_000;
/** The film's last frame holds the site's window only where that window floats. */
export const FITS = "(min-width: 1024px) and (min-aspect-ratio: 5/4)";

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

/** The last film that was downloaded, so that a replay starts at once. */
let kept: { name: string; file: Blob } | null = null;
/** WebKit sometimes never opens a downloaded copy. */
let opensCopies = true;

/** Downloads all of it. Browsers left to buffer by themselves start too early. */
async function download(name: string, report: (progress: number) => void, signal: AbortSignal) {
    if (kept?.name === name) return kept.file;
    const stalled = new AbortController();
    let timer = 0;
    const alive = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => stalled.abort(), STALL_MS);
    };
    const stop = () => stalled.abort();
    signal.addEventListener("abort", stop);
    alive();
    try {
        const response = await fetch(`/intro/${name}`, { signal: stalled.signal });
        if (!response.ok || !response.body) throw new Error(`The film answered with ${response.status}`);
        const size = Number(response.headers.get("content-length"));
        const parts: Uint8Array<ArrayBuffer>[] = [];
        let received = 0;
        const reader = response.body.getReader();
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
            alive();
            parts.push(part.value);
            received += part.value.length;
            if (size) report(received / size);
        }
        kept = { name, file: new Blob(parts, { type: "video/mp4" }) };
        return kept.file;
    } finally {
        window.clearTimeout(timer);
        signal.removeEventListener("abort", stop);
    }
}

/** Opens the film. Gives up if the browser doesn't, so nobody waits for nothing. */
async function canPlay(video: HTMLVideoElement, url: string, signal: AbortSignal) {
    const done = new AbortController();
    let timer = 0;
    try {
        await new Promise<void>((resolve, reject) => {
            const once = { once: true, signal: done.signal };
            video.addEventListener("canplaythrough", () => resolve(), once);
            video.addEventListener("error", () => reject(video.error), once);
            signal.addEventListener("abort", () => reject(signal.reason), once);
            timer = window.setTimeout(() => reject(new Error("The film did not open")), OPEN_MS);
            video.src = url;
        });
    } finally {
        window.clearTimeout(timer);
        done.abort();
    }
}

async function prepare(report: (progress: number) => void, signal: AbortSignal) {
    const video = document.createElement("video");
    const theme = useTheme().isDark.value ? "night" : "day";
    // AV1 is about half the size. Safari only plays it on newer chips. It has to
    // be an MP4: WebKit freezes on a WebM that was downloaded first.
    const av1 = video.canPlayType(`video/mp4; codecs="av01.0.09M.10, mp4a.40.2"`) === "probably";
    const name = `${theme}${av1 ? "-av1" : ""}.mp4`;
    const file = await download(name, report, signal);
    signal.throwIfAborted();
    video.preload = "auto";
    video.playsInline = true;
    if (opensCopies) {
        const url = URL.createObjectURL(file);
        try {
            await canPlay(video, url, signal);
        } catch {
            URL.revokeObjectURL(url);
            signal.throwIfAborted();
            opensCopies = false;
        }
    }
    // The browser has the file in its cache by now, so the plain address is quick.
    if (!opensCopies) await canPlay(video, `/intro/${name}`, signal);
    film.value = video;
}

/**
 * Loads the film for the visitor's theme behind the loading screen. Meant for
 * `trackBootAsset`. The visitor can already skip it there.
 */
export async function loadFilm(report: (progress: number) => void): Promise<void> {
    const skip = new AbortController();
    const button = document.querySelector<HTMLButtonElement>("#boot .boot-skip");
    const leave = () => {
        rememberFilm();
        skip.abort();
    };
    const stopKeys = onAnyKeyHeld(leave);
    const offer = window.setTimeout(() => button && (button.hidden = false), OFFER_SKIP_MS);
    button?.addEventListener("click", leave);
    try {
        await prepare(report, skip.signal);
    } catch (error) {
        if (!skip.signal.aborted) throw error;
    } finally {
        stopKeys();
        window.clearTimeout(offer);
        if (button) button.hidden = true;
    }
}

/** True while a replay is on its way. */
export const fetching = shallowRef(false);

export async function replayFilm() {
    if (fetching.value || film.value) return;
    fetching.value = true;
    try {
        await prepare(() => {}, new AbortController().signal);
    } catch (error) {
        console.warn("The intro film could not load.", error);
    } finally {
        fetching.value = false;
    }
}

function rememberFilm() {
    try {
        localStorage.setItem(SEEN_KEY, "1");
    } catch {
        // Nothing to remember it with.
    }
}

export function endFilm() {
    const video = film.value;
    film.value = null;
    video?.pause();
    if (video?.src.startsWith("blob:")) URL.revokeObjectURL(video.src);
    rememberFilm();
}
