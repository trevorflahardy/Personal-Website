<script setup lang="ts">
import { useRoute } from "vue-router";

import Project, { ProjectProps } from "./Project.vue";
import SidebarGuide from "./SidebarGuide.vue";
import { onTour } from "@/pages/home/windows/slide";
import { film } from "@/intro/film";
import { useSidebarGuide } from "@/composables/useSidebarGuide";
import { routerLinkName as chaiRouterLink, icon as chaiIcon } from "@/pages/chai/info";
import { routerLinkName as docuflowRouterLink } from "@/pages/docuflow/info";
import { routerLinkName as furyRouterLink } from "@/pages/fury/info";
import { routerLinkName as cntRouterLink } from "@/pages/cnt/info";
import { routerLinkName as baroRsRouterLink } from "@/pages/baro-rs/info";
import { routerLinkName as kewRouterLink } from "@/pages/kew/info";
import { routerLinkName as rootlineRouterLink } from "@/pages/rootline/info";
import { routerLinkName as sliceGuardRouterLink } from "@/pages/slice-guard/info";
import { routerLinkName as regVizRouterLink } from "@/pages/regviz/info";
import { routerLinkName as bastaRouterLink } from "@/pages/basta/info";
import { routerLinkName as ppRouterLink } from "@/pages/pickle-pockets/info";

const isHamburgerOpen = defineModel<boolean>();
const route = useRoute();
const { showGuide, dismiss } = useSidebarGuide();

// Ordered by strength (visual impact, complexity, recency). Baro-RS / kew lead;
// Fury and Docuflow trail. Only Chai keeps a dedicated icon — the rest use a
// typography-forward bar accent in the project's theme color.
const projects: ProjectProps[] = [
    { displayName: 'Baro-RS',        routerLinkName: baroRsRouterLink,     accent: '#f59e0b' },
    { displayName: 'Basta',          routerLinkName: bastaRouterLink,      accent: '#ff6a1c' },
    { displayName: 'kew',            routerLinkName: kewRouterLink,        accent: '#f97316' },
    { displayName: 'Rootline',       routerLinkName: rootlineRouterLink,   accent: '#4ade80' },
    { displayName: 'Slice Guard',    routerLinkName: sliceGuardRouterLink, accent: '#38bdf8' },
    { displayName: 'RegViz',         routerLinkName: regVizRouterLink,     accent: '#a78bfa' },
    { displayName: 'Pickle Pockets', routerLinkName: ppRouterLink,         accent: '#dfff00' },
    { displayName: 'Study Hub',      routerLinkName: cntRouterLink,        accent: '#34d399' },
    { icon: chaiIcon, displayName: 'Chai', routerLinkName: chaiRouterLink },
    { displayName: 'Fury',           routerLinkName: furyRouterLink,       accent: '#4edbfc' },
    { displayName: 'Docuflow',       routerLinkName: docuflowRouterLink,   accent: '#ff4a33' },
];

function toggleHamburger() {
    isHamburgerOpen.value = !isHamburgerOpen.value;
}

function handleProjectClick() {
    toggleHamburger();
    dismiss();
}
</script>

<template>
    <div class="rounded-3xl glass-thick h-full w-full flex flex-col pt-14 xl:pt-7 overflow-hidden">
        <!-- Fixed top section: profile + heading -->
        <div class="flex-none px-5 xl:px-6">
            <router-link :to="{ name: 'profile' }">
                <button type="button"
                    class="flex flex-row p-3 w-full rounded-xl gap-3 items-center mb-4 hover:bg-white/8 transition duration-300 ease-in-out"
                    :class="{
                        'bg-white/8 border border-white/10': route.name == 'profile'
                    }" @click="handleProjectClick()">
                    <img src="/profile-pic.webp" alt="Trevor PFP"
                        class="w-[44px] h-[44px] xl:w-[52px] xl:h-[52px] rounded-full object-cover flex-none ring-1 ring-white/10" />

                    <div>
                        <p class="text-sm font-medium text-white/90 mb-0 text-left">
                            Trevor Flahardy
                        </p>
                        <p class="text-xs text-white/50 font-light text-left">
                            Full Stack Developer
                        </p>
                    </div>
                </button>
            </router-link>

            <h2 class="w-full text-xs text-white/40 font-medium uppercase tracking-wider mb-3">
                Projects
            </h2>
        </div>

        <!-- Scrollable project list — guide-mode class activates item scan animation -->
        <div class="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-5 xl:px-6 pb-5 xl:pb-6">
            <div class="flex flex-col gap-1" :class="{ 'guide-mode': showGuide }">
                <router-link v-for="project in projects" :key="project.routerLinkName"
                    :to="{ name: project.routerLinkName }">
                    <Project v-bind="project" @click="handleProjectClick()" />
                </router-link>
            </div>
        </div>
    </div>

    <!-- First-visit navigation guide — teleports to body -->
    <SidebarGuide v-if="!onTour && !film" />
</template>

<style scoped>
/* First-visit scan animation — a shimmer highlight steps down the project list
   when the guide is active, drawing the eye to the clickable items. */
.guide-mode :deep(a):nth-child(1) { animation: guide-item-glow 0.7s 2.2s ease-out both; }
.guide-mode :deep(a):nth-child(2) { animation: guide-item-glow 0.7s 2.5s ease-out both; }
.guide-mode :deep(a):nth-child(3) { animation: guide-item-glow 0.7s 2.8s ease-out both; }
.guide-mode :deep(a):nth-child(4) { animation: guide-item-glow 0.7s 3.1s ease-out both; }
.guide-mode :deep(a):nth-child(5) { animation: guide-item-glow 0.7s 3.4s ease-out both; }
.guide-mode :deep(a):nth-child(n+6) { animation: guide-item-glow 0.7s 3.7s ease-out both; }

@keyframes guide-item-glow {
    0%   { background: rgba(255, 255, 255, 0); }
    30%  { background: rgba(255, 255, 255, 0.07); border-radius: 0.75rem; }
    100% { background: rgba(255, 255, 255, 0); }
}

.sidebar-scroll {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}

.sidebar-scroll::-webkit-scrollbar {
    width: 6px;
}

.sidebar-scroll::-webkit-scrollbar-track {
    background: transparent;
}

.sidebar-scroll::-webkit-scrollbar-thumb {
    background-color: rgba(255, 255, 255, 0.12);
    border-radius: 3px;
}

.sidebar-scroll::-webkit-scrollbar-thumb:hover {
    background-color: rgba(255, 255, 255, 0.22);
}
</style>
