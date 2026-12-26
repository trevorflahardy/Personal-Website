<script setup lang="ts">
defineEmits<{ start: [] }>();
</script>

<template>
    <div class="flex h-full flex-col items-center justify-center px-6 text-center">
        <img src="/profile-pic.webp" alt="Trevor Flahardy" class="h-28 w-28 rounded-full object-cover ring-1 ring-white/20 md:h-32 md:w-32" />
        <h1 class="mt-7 text-5xl font-semibold tracking-tight text-white @2xl:text-6xl @4xl:text-7xl">Trevor Flahardy</h1>
        <p class="mt-4 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl">
            I’m a software engineer at Chargebacks911. I build technology for real people with real stories.
        </p>
        <button type="button" class="mt-10 flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[0.9375rem] text-white transition-colors hover:bg-white/20"
            @click="$emit('start')">
            See what’s on the table
            <i class="pi pi-arrow-down text-xs" aria-hidden="true" />
        </button>
    </div>
</template>
