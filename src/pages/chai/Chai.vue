<script setup lang="ts">
import BotNotes from '@/components/discord/BotNotes.vue';
import DiscordMock from '@/components/discord/DiscordMock.vue';
import { botServers } from '@/components/discord/servers';
import { chai } from './chai-bot';
import { useLenis } from '@/composables/useLenis';

useLenis();
</script>

<template>
    <article>
        <DiscordMock :bot="chai" :servers="botServers" />
        <BotNotes title="What happens when you type /locker">
            <p>The bot is written in Python with discord.py. It finds the cosmetics on your linked account and hands the list to a second service, written in Rust.</p>
            <p>That service works out a grid that suits Discord, loads the art on several threads, and draws it all into one picture. A real locker can hold two thousand items.</p>
            <p>The picture comes back as a reply. You can filter it by rarity or page through it up close, the same way you can here.</p>
            <template #links><a href="https://github.com/users/trevorflahardy/projects/11" target="_blank" rel="noopener">See what I’m planning next</a></template>
        </BotNotes>
    </article>
</template>
