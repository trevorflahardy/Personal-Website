import { onBeforeUnmount, onMounted, watch, type Ref } from "vue";
import { useRoute } from "vue-router";
import { useTheme } from "@/composables/useTheme";
import { markGlassSettled, setGlassMode } from "@/glass/registry";
import type { GlassStage } from "@/glass/stage";
import { markTableSettled } from "@/worlds/state";

interface TiltedElement extends HTMLElement {
    vanillaTilt?: { destroy(): void };
}

/**
 * Runs the WebGL glass on a canvas and keeps it in step with the theme and the
 * route. Browsers without a usable GPU keep the CSS glass. Add `?glass=css` or
 * `?glass=webgl` to the address to force either one while testing.
 */
export function useGlassStage(canvas: Ref<HTMLCanvasElement | null>, active: () => boolean) {
    const { isDark } = useTheme();
    const route = useRoute();
    const forced = new URLSearchParams(window.location.search).get("glass");
    const theme = () => (isDark.value ? "night" : "day");

    let stage: GlassStage | null = null;
    let abandoned = forced === "css";

    const abandon = () => {
        abandoned = true;
        stage?.dispose();
        stage = null;
        setGlassMode("css");
        markGlassSettled();
        markTableSettled();
    };

    const begin = async () => {
        if (stage || abandoned) return;
        try {
            const { GlassStage } = await import("@/glass/stage");
            if (stage || abandoned || !canvas.value) return;
            stage = new GlassStage({
                canvas: canvas.value,
                theme: theme(),
                still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
                force: forced === "webgl",
                onReady: () => {
                    // The panes lean in WebGL now. A tilted page would blur its text.
                    document.querySelectorAll<TiltedElement>("[data-glass-pane]").forEach((el) => {
                        el.vanillaTilt?.destroy();
                        el.style.transform = "";
                    });
                    setGlassMode("webgl");
                    markGlassSettled();
                },
                onFail: abandon,
            });
            if (active()) stage.resume();
            await stage.start();
        } catch (error) {
            console.info("WebGL glass is unavailable, using CSS glass.", error);
            abandon();
        }
    };

    onMounted(() => {
        if (abandoned || !active()) {
            markGlassSettled();
            markTableSettled();
        }
        if (active()) begin();
    });
    onBeforeUnmount(() => {
        if (stage) abandon();
        abandoned = true;
    });

    watch(active, (on) => {
        if (!on) stage?.pause();
        else if (stage) stage.resume();
        else begin();
    });
    watch(isDark, () => stage?.setTheme(theme()));
    watch(
        () => route.path,
        () => stage?.glint(),
    );
}
