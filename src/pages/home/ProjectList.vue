<script setup lang="ts">
defineProps<{ projects: { name: string; to: string; blurb: string }[] }>();
</script>

<template>
    <ul class="grid gap-x-12 md:grid-cols-2">
        <li v-for="project in projects" :key="project.to" class="border-t border-white/12">
            <router-link :to="{ name: project.to }" class="group flex items-center justify-between gap-4 py-3">
                <span>
                    <span class="block text-xl font-medium text-white">{{ project.name }}</span>
                    <span class="mt-0.5 block text-[0.9375rem] text-white/70">{{ project.blurb }}</span>
                </span>
                <i class="pi pi-arrow-right text-sm text-white/50 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </router-link>
        </li>
    </ul>
</template>
