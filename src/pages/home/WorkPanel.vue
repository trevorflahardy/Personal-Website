<script setup lang="ts">
import { ref } from "vue";
import { jobs } from "./work-data";

const chosen = ref(0);
const links = [
    { name: "Email", href: "mailto:trevorflahardy@gmail.com", icon: "pi-envelope" },
    { name: "GitHub", href: "https://github.com/trevorflahardy", icon: "pi-github" },
    { name: "LinkedIn", href: "https://www.linkedin.com/in/trevorflahardy/", icon: "pi-linkedin" },
];
</script>

<template>
    <div class="flex h-full flex-col overflow-y-auto overscroll-contain no-scrollbar p-6 pr-12 @2xl:px-10 @2xl:py-8 @2xl:pr-14 @4xl:p-12 @4xl:pr-20">
        <h2 class="text-4xl font-semibold tracking-tight text-white @4xl:text-5xl">Where I’ve worked</h2>
        <div class="my-auto grid gap-8 py-6 @xl:grid-cols-[12.5rem_1fr] @4xl:grid-cols-[17rem_1fr] @4xl:gap-14">
            <div class="flex flex-col" role="tablist" aria-label="Employers" aria-orientation="vertical">
                <button v-for="(job, i) in jobs" :id="`job-tab-${i}`" :key="job.company" type="button" role="tab" :aria-selected="i === chosen"
                    aria-controls="job-detail" class="cursor-pointer rounded-xl px-4 py-2.5 text-left text-base transition-colors"
                    :class="i === chosen ? 'bg-white/12 text-white' : 'text-white/70 hover:text-white'" @click="chosen = i">
                    {{ job.company }}
                </button>
            </div>
            <div id="job-detail" role="tabpanel" :aria-labelledby="`job-tab-${chosen}`" class="max-w-2xl @xl:min-h-[22rem]">
                <article v-for="role in jobs[chosen].roles" :key="role.title" class="mb-7 last:mb-0">
                    <h3 class="text-xl font-medium text-white">{{ role.title }}</h3>
                    <p class="mt-0.5 text-sm text-white/65">{{ role.period }}</p>
                    <ul class="mt-3 space-y-2 text-[0.9375rem] leading-relaxed text-white/80">
                        <li v-for="bullet in role.bullets" :key="bullet">{{ bullet }}</li>
                    </ul>
                </article>
            </div>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/12 pt-6">
            <p class="text-lg text-white">Say hello</p>
            <a v-for="link in links" :key="link.name" :href="link.href" class="flex items-center gap-2 text-[0.9375rem] text-white/80 hover:text-white">
                <i class="pi text-sm" :class="link.icon" aria-hidden="true" />{{ link.name }}
            </a>
        </div>
    </div>
</template>
