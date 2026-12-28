<script setup lang="ts">
// Load prime icons for the use around the application
import 'primeicons/primeicons.css';

import { computed } from 'vue';
import { useRoute } from 'vue-router';
import Hero from './components/Hero.vue';
import Footer from './components/Footer.vue';
import Background from './components/Background.vue';
import { useGlassGlow } from './composables/useGlassGlow';
import { isArrived, isBooted } from './boot/boot';
import { film } from './intro/film';
import IntroFilm from './intro/IntroFilm.vue';
import WindowPortal from './pages/home/windows/WindowPortal.vue';

// Pointer-tracking specular light across every glass surface (site-wide).
useGlassGlow();

const route = useRoute();
// Full-bleed routes take over the entire viewport — the page's own world
// becomes the chrome.  Outer padding, background grain, and the footer all
// drop out so the page paints directly to every edge of the screen.
const isFullBleed = computed(() => Boolean(route.meta?.fullBleed));
</script>

<template>
	<!-- On a first visit this mounts behind the loading screen and gets ready
	     there. See src/boot/boot.ts. -->
	<main v-if="isBooted" :inert="Boolean(film)" class="h-screen w-screen" :class="isFullBleed ? '' : 'grain-overlay theme-scope'">
		<!-- The default ambient background is hidden when a page takes over. -->
		<Background v-show="!isFullBleed" :active="!isFullBleed" class="z-10 absolute" />

		<!-- Outer shell: default has responsive padding + footer; full-bleed strips
		     all of it so #main-content can paint edge-to-edge. -->
		<div
			class="z-20 h-screen w-screen relative flex flex-col overflow-y-clip no-scrollbar antialiased transition-[padding] duration-500 ease-in-out"
			:class="isFullBleed
				? 'p-0'
				: 'pt-6 px-4 pb-6 sm:pt-(--shell-y) sm:px-(--shell-x)'">
			<Hero class="flex-1 min-h-0" />
			<Footer v-if="!isFullBleed" />
		</div>
	</main>

	<!-- Project windows grow out of the home page here, above whichever page is showing. -->
	<WindowPortal v-if="isBooted" />

	<!-- The page is already running underneath, so the film can hand over to it. -->
	<IntroFilm v-if="isBooted && film" :video="film" :ready="isArrived" />
</template>
