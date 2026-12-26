<script setup lang="ts">
import BotNotes from '@/components/discord/BotNotes.vue';
import DiscordMock from '@/components/discord/DiscordMock.vue';
import { botServers } from '@/components/discord/servers';
import { chai } from './chai-bot';
import { icon } from './info';
import { useLenis } from '@/composables/useLenis';

useLenis();
</script>

<template>
    <article>
        <DiscordMock :bot="chai" :servers="botServers" />
        <BotNotes channel="how-it-works" title="Drawing two thousand items in one picture" :icon="icon">
            <p>A real locker can hold two thousand items, and Discord has no good way to show that. So when you type /locker, Chai turns the whole thing into one picture.</p>
            <p>The bot, which I wrote in Python, finds every item on your account. Then it hands the list to a second service I wrote in Rust, because loading and drawing that much art takes real work. That one picks a grid that fits Discord, loads the art on several threads and draws it all.</p>
            <p>The picture comes back as a reply you can filter by rarity or page through up close, the same way you can up there. My demo uses made-up items, but the buttons match the real bot’s.</p>
            <template #links><a href="https://github.com/users/trevorflahardy/projects/11" target="_blank" rel="noopener">See what I’m planning next</a></template>
        </BotNotes>
    </article>
</template>
