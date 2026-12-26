<script setup lang="ts">
defineProps<{ projects: { name: string; to: string; blurb: string }[] }>();
</script>

<template>
    <ul class="grid gap-x-8 @xl:grid-cols-2 @4xl:gap-x-12">
        <li v-for="project in projects" :key="project.to" class="border-t border-white/12">
            <router-link :to="{ name: project.to }" class="group flex items-center justify-between gap-3 py-2 @4xl:py-3">
                <span>
                    <span class="block text-lg font-medium @4xl:text-xl text-white">{{ project.name }}</span>
                    <span class="mt-0.5 block text-sm text-white/70 @4xl:text-[0.9375rem]">{{ project.blurb }}</span>
                </span>
                <i class="pi pi-arrow-right text-sm text-white/50 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </router-link>
        </li>
    </ul>
</template>
