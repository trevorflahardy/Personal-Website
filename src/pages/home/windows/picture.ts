import { computed } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { useTheme } from "@/composables/useTheme";

/** Upright screens get upright windows. */
export function useWindowPicture() {
    const { theme } = useTheme();
    const tall = useMediaQuery("(max-aspect-ratio: 4/5)");
    const picture = computed(() => {
        const ending = `${tall.value ? "tall" : "wide"}-${theme.value}`;
        return (slug: string) => `/windows/${slug}-${ending}.webp`;
    });
    return { tall, picture };
}
