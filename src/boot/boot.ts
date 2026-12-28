import { readonly, ref } from 'vue';
import type { Router } from 'vue-router';

// The boot veil is static markup + inline CSS in index.html, so it paints before
// any JS or CSS has arrived. This module drives it: it collects everything the
// first screen needs, feeds the ring, and only then plays the reveal.
//
// Anything heavy that must be ready before the site shows (3D scenes, video)
// can hold the veil open with `trackBootAsset`.

/** Never let a slow decorative asset hold the page hostage. */
const ASSET_CEILING_MS = 60_000;
/** First visit only: long enough for the core to finish blooming awake. */
const MIN_WAKE_MS = 900;
/** Lets the ring visibly close before it bursts. Covers the `.boot-arc` transition. */
const RING_CLOSE_MS = 220;
/** Quiet boots (repeat visit / reduced motion) stay invisible this long.
    Keep in sync with the `.boot--quiet` delay in index.html. */
const QUIET_DELAY_MS = 300;
/** Reveal timings. Keep in sync with the `reveal` rules in index.html. */
const MOUNT_AT_MS = 250;
const REVEAL_MS = 700;
const QUIET_REVEAL_MS = 250;

interface BootTask {
	weight: number;
	progress: number;
}

const booted = ref(false);
/** Flips once the site should mount. It may still be behind the veil then. */
export const isBooted = readonly(booted);
const arrived = ref(false);
/** Flips once the veil starts to clear, so the visitor can see the site. */
export const isArrived = readonly(arrived);

const tasks: BootTask[] = [];
const pending = new Set<Promise<void>>();

/**
 * Hold the veil until `load` settles. Pass a function to report 0..1 progress
 * (e.g. from a three.js LoadingManager). A failed asset counts as finished.
 */
export function trackBootAsset(
	load: Promise<unknown> | ((report: (progress: number) => void) => Promise<unknown>),
	weight = 1,
): Promise<void> {
	const task: BootTask = { weight, progress: 0 };
	tasks.push(task);
	const report = (p: number) => {
		task.progress = Math.max(task.progress, Math.min(p, 1));
	};
	const settled: Promise<void> = Promise.resolve(typeof load === 'function' ? load(report) : load)
		.then(
			() => undefined,
			(error) => console.warn('[boot] asset failed to load', error),
		)
		.then(() => {
			task.progress = 1;
			pending.delete(settled);
		});
	pending.add(settled);
	return settled;
}

/** Download and decode an image, so it paints on the frame it is mounted. */
export function loadImage(src: string): Promise<void> {
	const img = new Image();
	img.src = src;
	return img.decode();
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Assets may register more assets as they load, so drain until empty. */
async function allAssets() {
	while (pending.size) await Promise.all(pending);
}

function animateProgress(veil: HTMLElement) {
	const start = performance.now();
	let shown = 0;
	let raf = 0;
	const frame = (now: number) => {
		const total = tasks.reduce((sum, t) => sum + t.weight, 0);
		const done = total ? tasks.reduce((sum, t) => sum + t.weight * t.progress, 0) / total : 0;
		// Creep into the unfinished part so one large file never looks stalled.
		// It can't reach the end: only finished assets close the ring.
		const creep = (1 - done) * 0.7 * (1 - Math.exp(-(now - start) / 5000));
		shown = Math.max(shown, shown + (done + creep - shown) * 0.12);
		veil.style.setProperty('--boot-p', shown.toFixed(4));
		veil.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
		raf = requestAnimationFrame(frame);
	};
	raf = requestAnimationFrame(frame);
	return () => cancelAnimationFrame(raf);
}

function rememberVisit() {
	try {
		sessionStorage.setItem('site-booted', '1');
	} catch {
		// Storage blocked: the full intro simply plays again next time.
	}
}

/**
 * Run the boot sequence. `screenAssets` is called once the first route has
 * resolved and returns the image URLs that route shows on its first screen.
 *
 * `siteReady` returns what the mounted site still has to get ready, or nothing.
 * If there is any, the site mounts at once and does that behind the veil. Quiet
 * boots skip it, because their veil is not up from the start.
 */
export async function startBoot(router: Router, screenAssets: () => string[], siteReady: () => Promise<unknown>[]) {
	const veil = document.getElementById('boot');
	if (!veil) {
		booted.value = arrived.value = true;
		return;
	}
	const quiet = veil.classList.contains('boot--quiet');
	const stopProgress = animateProgress(veil);

	// The page's own code is the one thing we can't reveal without.
	const route = router.isReady();
	trackBootAsset(route);
	trackBootAsset(document.fonts.load('1em primeicons'), 0.5);
	try {
		await route;
	} catch (error) {
		console.error('[boot] page failed to load', error);
		stopProgress();
		veil.dataset.state = 'failed';
		return;
	}
	for (const src of screenAssets()) trackBootAsset(loadImage(src), 2);
	if (!quiet) {
		for (const ready of siteReady()) {
			trackBootAsset(ready, 2);
			booted.value = true;
		}
	}

	// performance.now() counts from navigation, i.e. roughly when the veil painted.
	const minWake = quiet ? 0 : Math.max(0, MIN_WAKE_MS - performance.now());
	await Promise.all([Promise.race([allAssets(), wait(ASSET_CEILING_MS)]), wait(minWake)]);

	stopProgress();
	veil.style.setProperty('--boot-p', '1');
	veil.setAttribute('aria-valuenow', '100');
	rememberVisit();

	// Fast repeat visit: the veil never became visible, so there is nothing to fade.
	if (quiet && performance.now() < QUIET_DELAY_MS) {
		booted.value = arrived.value = true;
		veil.remove();
		return;
	}

	if (!quiet) await wait(RING_CLOSE_MS);
	veil.dataset.state = 'reveal';
	// Arrive partway through the burst so the already-decoded room comes up through
	// the light, and entrance animations play as the veil clears.
	if (!quiet) await wait(MOUNT_AT_MS);
	booted.value = arrived.value = true;
	await wait(quiet ? QUIET_REVEAL_MS : REVEAL_MS - MOUNT_AT_MS);
	veil.remove();
}
