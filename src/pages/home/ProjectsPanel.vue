<script setup lang="ts">
import ProjectList from "./ProjectList.vue";
import { bots, projects } from "./projects";
</script>

<template>
    <div class="flex h-full flex-col overflow-y-auto no-scrollbar p-6 pr-12 md:p-12 md:pr-20">
        <div class="my-auto">
            <h2 class="text-4xl font-semibold tracking-tight text-white md:text-5xl">Things I’ve built</h2>
            <ProjectList :projects="projects" class="mt-6" />
            <h3 class="mt-8 text-2xl font-semibold tracking-tight text-white">Discord bots</h3>
            <ProjectList :projects="bots" class="mt-3" />
        </div>
    </div>
</template>
