<script setup lang="ts">
import { computed, useTemplateRef, watch, onBeforeUnmount, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import Sidebar from "./sidebar/Sidebar.vue";
import { useSidebar } from "@/composables/useSidebar";
import { useScrollProgress } from "@/composables/useScrollProgress";
import { glassMode } from "@/glass/registry";
import { onSlide, onTour } from "@/pages/home/windows/slide";

interface VanillaTiltElement extends HTMLElement {
	vanillaTilt?: { destroy(): void };
}

declare global {
	interface Window {
		VanillaTilt?: { init(els: HTMLElement[], opts: object): void };
	}
}

const { isCollapsed, toggle } = useSidebar();
const route = useRoute();
const router = useRouter();

const isFullBleed = computed(() => Boolean(route.meta?.fullBleed));
// Open pages keep the room, sidebar and footer but bring their own panels.
const isOpen = computed(() => Boolean(route.meta?.open));
const isBare = computed(() => isFullBleed.value || isOpen.value);
const hidesSidebar = computed(() => isCollapsed.value || isFullBleed.value);

// The home page needs the whole room for the worlds and the windows all around,
// so there the sidebar goes off to the left when the visitor leaves the first window.
const sidebar = useTemplateRef<HTMLElement>("sidebar");
let stopSliding = () => {};
const slideSidebar = (out: number, stop: number) => {
	const style = sidebar.value!.style;
	const gone = stop > 0 ? 1 : out;
	// A page that fills the screen has no sidebar to bring back.
	if (gone === 0 && isFullBleed.value) return;
	style.transform = gone > 0 ? `translateX(calc(${-gone} * (100% + var(--window-x) + 2rem)))` : "";
	style.visibility = gone === 1 ? "hidden" : "";
};
onMounted(() => (stopSliding = onSlide(slideSidebar)));
onBeforeUnmount(() => stopSliding());
watch(isFullBleed, (bleed) => {
	if (!bleed && !onTour.value) slideSidebar(0, 0);
});

// Hairline read-progress indicator across the top of the glass shell.
const { progress, recompute } = useScrollProgress();
watch(() => route.fullPath, async () => {
	await nextTick();
	recompute();
});

const mainContent = useTemplateRef<VanillaTiltElement>('mainContent');

// Disable the VanillaTilt card-mouse effect on full-bleed pages — those pages
// paint their own worlds and the perspective distortion fights their layout.
watch(isBare, async (bleed) => {
	await nextTick();
	const el = mainContent.value;
	if (!el) return;
	// WebGL glass leans by itself, and an untilted page keeps its text sharp.
	if (bleed || glassMode.value === "webgl") {
		el.vanillaTilt?.destroy();
		el.style.transform = "";
	} else {
		window.VanillaTilt?.init([el], { max: 0.5 });
	}
});

onMounted(() => {
	if (isBare.value) {
		mainContent.value?.vanillaTilt?.destroy();
		if (mainContent.value) mainContent.value.style.transform = "";
	} else if (mainContent.value) {
		// The shell mounts after vanilla-tint's own page scan has already run.
		window.VanillaTilt?.init([mainContent.value], { max: 0.5 });
	}
});

const exitFullBleed = () => {
	if (window.history.length > 1) {
		router.back();
	} else {
		router.push("/");
	}
};
</script>

<template>
	<!-- Shell container.  In full-bleed mode the sidebar track collapses to zero
	     and the gap vanishes so the page can claim the entire Hero area. -->
	<div
		class="shell relative flex items-center justify-center rounded-3xl h-full w-full no-scrollbar transition-all duration-500 ease-in-out"
		:class="[
			hidesSidebar ? 'gap-0' : 'gap-4 lg:gap-5',
			isOpen ? 'shell--open' : !isFullBleed ? 'shell--window' : '',
			isCollapsed ? '' : 'shell--sidebar',
		]">

		<!-- Desktop sidebar — hidden entirely in full-bleed mode. -->
		<div ref="sidebar" class="shell-sidebar hidden xl:flex h-full shrink-0 transition-[width,opacity] duration-500 ease-in-out overflow-hidden"
			:class="hidesSidebar ? 'w-0 opacity-0' : 'w-(--sidebar-w) opacity-100'">
			<Sidebar />
		</div>

		<!-- Main content card.  The `page-shell` class carries the default
		     glass chrome; `page-shell--bleed` strips it so the page within
		     can paint its own universe. -->
		<div id="main-content"
			ref="mainContent"
			v-glass-pane="{ radius: 24 }"
			class="page-shell w-full h-full relative overflow-y-scroll no-scrollbar transform-gpu"
			:class="[isBare ? 'page-shell--bleed' : '', isOpen ? 'page-shell--open' : '']"
			:data-glass-off="isOpen ? '' : undefined"
			data-tilt data-tilt-max="0.5" style="transform-style: preserve-3d; transform: perspective(1000px)">

			<!-- Read-progress hairline — sticks to the top edge of the scroll
			     container and fills left-to-right as the page is read. -->
			<div v-if="!isBare" class="sticky top-0 z-40 h-0 pointer-events-none" aria-hidden="true">
				<div class="scroll-progress h-[2px] origin-left rounded-r-full transition-opacity duration-300"
					:style="{ transform: `scaleX(${progress})`, opacity: progress > 0.02 ? 1 : 0 }" />
			</div>

			<!-- Sidebar collapse toggle — pinned top-right so it never collides
			     with page-level headers that start at top-left. -->
			<button type="button" @click="toggle()"
				v-show="!isFullBleed && !onTour"
				class="shell-toggle hidden xl:flex absolute z-30 top-4 right-4 h-8 w-8 items-center justify-center rounded-xl
				       glass-thin bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20
				       transition-all duration-300 ease-in-out cursor-pointer group"
				:title="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'">
				<i class="pi text-white/50 group-hover:text-white/80 text-xs transition-all duration-300"
					:class="isCollapsed ? 'pi-chevron-right' : 'pi-chevron-left'" />
			</button>

			<!-- Mobile sidebar (hamburger-driven overlay). -->
			<Sidebar v-if="!isFullBleed" class="shell-menu xl:hidden absolute h-full" />

			<!-- Full-bleed "return to site" pill.  Pinned top-left on every
			     takeover page so the user always has an escape hatch back to
			     the glass-themed main site.  The styling is deliberately
			     neutral (dark chip + white text + subtle border) so it reads
			     on any page background — parchment, graphite, cyanotype. -->
			<button v-show="isFullBleed" type="button" @click="exitFullBleed()"
				class="return-pill"
				title="Return to site"
				aria-label="Return to main site">
				<i class="pi pi-arrow-left text-[11px]" />
				<span>return to site</span>
			</button>

			<!-- Router view.
			     - Normal routes get the glass-thick wrapper.
			     - Full-bleed routes render bare so the page's own background fills.
			     The `page-swap` transition zooms the new page out of the old frame. -->
			<router-view v-slot="{ Component, route: viewRoute }">
				<div class="page-swap__content page-swap__content--anim"
					:class="isFullBleed ? 'page-swap__content--bleed' : isOpen ? 'page-swap__content--open' : 'glass-thick'"
					:key="viewRoute.fullPath">
					<component :is="Component" />
				</div>
			</router-view>
		</div>
	</div>
</template>

<style scoped>
/* Read-progress hairline — soft white light in dark mode, slate in light. */
.scroll-progress {
	background: linear-gradient(to right,
			rgba(255, 255, 255, 0.55),
			rgba(255, 255, 255, 0.28) 70%,
			rgba(255, 255, 255, 0.12));
}

.shell {
	--sidebar-w: 256px;
	/* What the sidebar takes from the window's left side. */
	--window-inset: 0px;
	/* The space beside the shell. */
	--bleed: 1rem;
}

.shell--open .shell-menu {
	padding-inline: var(--bleed);
}

@media (min-width: 640px) {
	.shell {
		--bleed: var(--shell-x);
	}
}

@media (min-width: 1280px) {
	.shell--sidebar {
		--window-inset: calc(var(--sidebar-w) + 1.25rem);
	}
}

@media (min-width: 1024px) {
	/* The window floats in the room. */
	.shell--window {
		flex: none;
		width: var(--window-w);
		height: var(--window-h);
		margin-left: calc(var(--window-x) - var(--shell-x));
		margin-top: calc(var(--window-y) - var(--shell-y));
	}

	/* An open page has the whole room and places its own window in it, so only
	   the sidebar goes where the window is. */
	.shell--open .shell-sidebar {
		position: absolute;
		z-index: 10;
		left: calc(var(--window-x) - var(--shell-x));
		top: calc(var(--window-y) - var(--shell-y));
		height: var(--window-h);
	}
	.shell--open .shell-menu {
		left: var(--window-x);
		top: calc(var(--window-y) - var(--shell-y));
		padding-inline: 0;
		width: auto;
		height: var(--window-h);
	}
	.shell--open .shell-toggle {
		right: calc(var(--window-x) + 1rem);
		top: calc(var(--window-y) - var(--shell-y) + 1rem);
	}
	.shell--open {
		gap: 0;
	}
}

/* Default card chrome — rounded corners + subtle outline.  Transitions so the
   shell dissolves cleanly when switching to full-bleed routes. */
.page-shell {
	border-radius: 1.5rem;
	outline: 1px solid rgba(255, 255, 255, 0.10);
	transition: border-radius 500ms ease, outline-color 500ms ease;
}
.page-shell--bleed {
	border-radius: 0;
	outline-color: transparent;
}

/* An open page reaches the sides of the screen. Its content stays inside the
   shell, and anything that hangs over the edge is not cut off. */
.page-shell--open {
	flex: none;
	width: calc(100% + 2 * var(--bleed));
	margin-inline: calc(-1 * var(--bleed));
}

/* Return-to-site pill.  Fixed-position on the shell (which is 100vw/vh in
   full-bleed mode), top-left, above any page content.  Neutral palette so it
   reads on light parchment and dark graphite alike. */
.return-pill {
	position: fixed;
	top: 1.25rem;
	left: 1.25rem;
	z-index: 100;
	display: inline-flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.5rem 0.9rem 0.5rem 0.75rem;
	font-family: "SF Mono", ui-monospace, monospace;
	font-size: 0.72rem;
	letter-spacing: 0.1em;
	text-transform: uppercase;
	color: rgba(255, 255, 255, 0.82);
	background: rgba(15, 17, 21, 0.86);
	border: 1px solid rgba(255, 255, 255, 0.14);
	border-radius: 9999px;
	box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
	cursor: pointer;
	transition: transform 200ms ease, background 200ms ease, border-color 200ms ease, color 200ms ease;
}
.return-pill:hover {
	background: rgba(15, 17, 21, 0.96);
	border-color: rgba(255, 255, 255, 0.28);
	color: rgba(255, 255, 255, 1);
	transform: translateX(-2px);
}
.return-pill:hover .pi { transform: translateX(-2px); }
.return-pill .pi { transition: transform 200ms ease; }

/* On light-mode full-bleed pages (Rootline parchment) the neutral dark chip
   still works, but we tweak contrast just slightly for a cleaner read. */
html:not(.dark) .return-pill {
	background: rgba(35, 28, 20, 0.82);
	border-color: rgba(255, 255, 255, 0.18);
}

/* Page-swap: zooms the incoming page out of the frame and the outgoing page back in.
   Full-bleed pages travel further (scale 0.86 → 1) so the "unfurl into its own
   world" feel lands; glass pages only nudge (0.97 → 1) to stay subtle. */
.page-swap__content {
	min-height: 100%;
	will-change: transform, opacity;
}
/* Open pages use sticky panels, and a transform here would break them. */
.page-swap__content--open {
	height: 100%;
	padding-inline: var(--bleed);
	will-change: auto;
}
/* A lasting filter or opacity layer here would redraw the whole page, 3D scene
   included, through an extra full-size surface on every frame. */
.page-swap__content--bleed { will-change: transform; }

/* Keyframe-based enter animation — keyed on the :key change so every
   route swap replays. No Vue <transition> wrapper means no stuck leave. */
.page-swap__content--anim.glass-thick {
	animation: page-swap-enter-glass 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.page-swap__content--anim.page-swap__content--bleed {
	animation: page-swap-enter-bleed 580ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

@keyframes page-swap-enter-glass {
	from { opacity: 0; transform: scale(0.97); }
	to   { opacity: 1; transform: scale(1); }
}
@keyframes page-swap-enter-bleed {
	from { opacity: 0; transform: scale(0.88); }
	to   { opacity: 1; transform: scale(1); }
}

@media (prefers-reduced-motion: reduce) {
	.page-swap__content--anim.glass-thick,
	.page-swap__content--anim.page-swap__content--bleed {
		animation: page-swap-enter-reduced 200ms ease both;
	}
	@keyframes page-swap-enter-reduced {
		from { opacity: 0; }
		to   { opacity: 1; }
	}
}
</style>
