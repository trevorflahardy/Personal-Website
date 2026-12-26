<script setup lang="ts">
import { computed } from 'vue';
import { useTheme } from '@/composables/useTheme';

const { theme, toggle: toggleTheme } = useTheme();

const toggleThemeIcon = computed(() => {
	return theme.value === 'dark' ? 'pi-moon' : 'pi-sun';
});

</script>

<template>
	<footer v-glass-pane="{ radius: 24, bevel: 12 }"
		class="w-64 lg:w-96 h-12 mt-3 shrink-0 backdrop-blur-2xl bg-white/8 dark:bg-white/5 border border-white/10 rounded-full relative shadow-xl flex-row items-center justify-start p-3 flex mx-auto">
		<!-- Lightswitch for light and dark mode -->

		<button type="button" v-magnetic
			class="backdrop-blur-xl bg-white/10 rounded-full h-8 w-8 flex flex-row items-center justify-center overflow-hidden relative border border-white/10 hover:bg-white/15 hover:border-white/20 transition-colors"
			@click="toggleTheme()">
			<Transition name="slide-up">
				<i class="pi absolute text-slate-800 dark:text-white/90" :class="toggleThemeIcon" :key="theme" />
			</Transition>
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