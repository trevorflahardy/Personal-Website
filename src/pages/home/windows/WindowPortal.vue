<script setup lang="ts">
import { nextTick, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useRouter } from "vue-router";
import { cameBack, flight, watchForReturn, type Flight, type Frame } from "./portal";
import { useWindowPicture } from "./picture";

const { picture } = useWindowPicture();
const glass = useTemplateRef<HTMLElement>("glass");
const dim = useTemplateRef<HTMLElement>("dim");
const stopWatching = watchForReturn(useRouter());
onBeforeUnmount(stopWatching);

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const full = () => ({ left: "0px", top: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px" });
const at = ({ left, top, width, height, radius }: Frame) => ({
    left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, borderRadius: `${radius}px`,
});

let lost = 0;

watch(flight, async (now, before) => {
    window.clearTimeout(lost);
    if (!now) return;
    await nextTick();
    if (!glass.value || !dim.value) return now.covered();

    if (now.direction === "open") {
        dim.value.animate({ opacity: [0, 1] }, { duration: 520, fill: "forwards", easing: "ease-out" });
        const grow = glass.value.animate([at(now.frame!()), full()], { duration: 760, fill: "forwards", easing: EASE });
        await grow.finished.catch(() => {});
        now.covered();
    } else if (!now.frame) {
        // The picture covers the page, and waits for the ring to say where it goes.
        const cover = glass.value.animate([{ ...full(), opacity: 0 }, { ...full(), opacity: 1 }], { duration: 200, fill: "forwards" });
        dim.value.animate({ opacity: [0, 1] }, { duration: 200, fill: "forwards" });
        await cover.finished.catch(() => {});
        now.covered();
        lost = window.setTimeout(finish, 4000);
    } else if (before?.direction === "close") {
        dim.value.animate({ opacity: [1, 0] }, { duration: 760, fill: "forwards", easing: "ease-in-out" });
        shrink(now.frame);
    }
});

/** The room is still finding its shape, so this aims at where the window is on every frame. */
const shrink = (frame: NonNullable<Flight["frame"]>) => {
    const el = glass.value!;
    const from = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, radius: 0 };
    let start = 0;
    const step = (now: number) => {
        start ||= now;
        const t = Math.min(1, (now - start) / 820);
        const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        const to = frame();
        const mix = (key: keyof typeof from) => from[key] + (to[key] - from[key]) * k;
        const place = at({ left: mix("left"), top: mix("top"), width: mix("width"), height: mix("height"), radius: mix("radius") });
        el.getAnimations().forEach((animation) => animation.cancel());
        Object.assign(el.style, place, { opacity: "1" });
        if (t < 1) requestAnimationFrame(step);
        else finish();
    };
    requestAnimationFrame(step);
};

const finish = () => {
    cameBack();
    flight.value = null;
};
</script>

<template>
    <Transition name="portal">
        <div v-if="flight" class="portal" aria-hidden="true">
            <div ref="dim" class="dim" />
            <div ref="glass" class="glass"><img :src="picture(flight.project.slug)" alt="" /></div>
        </div>
    </Transition>
</template>

<style scoped>
.portal {
    position: fixed;
    inset: 0;
    z-index: 200;
}

.dim {
    position: absolute;
    inset: 0;
    opacity: 0;
    background: rgb(10 8 6 / 0.55);
    backdrop-filter: blur(14px);
}

.glass {
    position: absolute;
    overflow: hidden;
    box-shadow: 0 50px 110px rgb(0 0 0 / 0.5);
}

.glass img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
}

.portal-leave-active {
    transition: opacity 320ms ease;
}

.portal-leave-to {
    opacity: 0;
}
</style>
