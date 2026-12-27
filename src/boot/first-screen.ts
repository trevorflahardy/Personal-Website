import type { RouteLocationNormalizedLoaded } from 'vue-router';
import { useTheme } from '@/composables/useTheme';

/** Images visible on a route's first screen, for the boot veil to wait on. */
export function firstScreenImages(route: RouteLocationNormalizedLoaded): string[] {
	const images = [...(route.meta.bootImages ?? [])];
	// Full-bleed pages paint their own world; everything else sits in the room
	// (see Background.vue, and the bg-apt-* images in index.css).
	if (!route.meta.fullBleed) {
		images.push(useTheme().isDark.value ? '/room/night.webp' : '/room/day.webp');
	}
	return images;
}

declare module 'vue-router' {
	interface RouteMeta {
		bootImages?: string[];
		/** The page paints its own panels straight into the room. */
		open?: boolean;
	}
}
