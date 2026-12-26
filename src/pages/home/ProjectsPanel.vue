<script setup lang="ts">
import { projects } from "./projects";
</script>

<template>
    <div class="flex h-full flex-col overflow-y-auto no-scrollbar p-6 pr-12 md:p-12 md:pr-20">
        <h2 class="text-4xl font-semibold tracking-tight text-white md:text-5xl">Things I’ve built</h2>
        <ul class="my-auto grid gap-x-12 pt-6 md:grid-cols-2">
            <li v-for="project in projects" :key="project.to" class="border-t border-white/12">
                <router-link :to="{ name: project.to }" class="group flex items-center justify-between gap-4 py-4">
                    <span>
                        <span class="block text-xl font-medium text-white">{{ project.name }}</span>
                        <span class="mt-0.5 block text-[0.9375rem] text-white/70">{{ project.blurb }}</span>
                    </span>
                    <i class="pi pi-arrow-right text-sm text-white/50 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </router-link>
            </li>
        </ul>
    </div>
</template>
