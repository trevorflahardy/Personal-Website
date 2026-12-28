<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useMediaQuery } from '@vueuse/core';
import { useTheme } from '@/composables/useTheme';
import { fetching, FITS, replayFilm } from '@/intro/film';

const { theme, toggle: toggleTheme } = useTheme();

const toggleThemeIcon = computed(() => {
	return theme.value === 'dark' ? 'pi-moon' : 'pi-sun';
});

// The intro film ends on the home page, on screens it was made for.
const route = useRoute();
const fits = useMediaQuery(FITS);
const hasIntro = computed(() => route.path === '/' && fits.value);

</script>

<template>
	<footer v-glass-pane="{ radius: 24, bevel: 5 }"
		class="w-64 lg:w-96 h-12 mt-3 lg:mt-auto shrink-0 glass-thick rounded-full relative flex-row items-center justify-start p-3 flex mx-auto">
		<!-- Lightswitch for light and dark mode -->

		<button type="button" v-magnetic
			class="backdrop-blur-xl bg-white/10 rounded-full h-8 w-8 flex flex-row items-center justify-center overflow-hidden relative border border-white/10 hover:bg-white/15 hover:border-white/20 transition-colors"
			@click="toggleTheme()">
			<Transition name="slide-up">
				<i class="pi absolute text-white/90" :class="toggleThemeIcon" :key="theme" />
			</Transition>
		</button>

		<button v-if="hasIntro" type="button" :aria-busy="fetching"
			class="ml-auto h-8 px-3 rounded-full flex flex-row items-center gap-2 text-sm text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
			@click="replayFilm()">
			<i class="pi text-xs" :class="fetching ? 'pi-spinner pi-spin' : 'pi-replay'" aria-hidden="true" />
			Replay intro
		</button>
	</footer>
</template>


<style lang="css" scoped>
.slide-up-enter-active,
.slide-up-leave-active {
	transition: all 0.25s ease-out;
}

.slide-up-enter-from {
	opacity: 0;
	transform: translateY(30px);
}

.slide-up-leave-to {
	opacity: 0;
	transform: translateY(-30px);
}
</style>
