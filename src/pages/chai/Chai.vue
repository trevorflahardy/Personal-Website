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
        <BotNotes channel="why-i-built-it" title="Chai is how I learned to code" :icon="icon">
            <p>I started by poking at Epic Games’ APIs to see what I could find. Then I noticed that nobody had made the bot I wanted, so I made it. I had to learn to code to do it.</p>
            <p>I’ve kept it going ever since. It’s been there from the beginning, and that’s why it means so much to me.</p>
            <p>The locker is the biggest job it does. A real one can hold two thousand items, and Discord has no good way to show that, so Chai draws all of them into one picture. The bot is written in Python. The drawing got big enough that I wrote a second service for it in Rust, which picks a grid that fits Discord and loads the art on several threads.</p>
            <template #links>
                <a class="add" href="https://discord.com/oauth2/authorize?client_id=728115804826239017" target="_blank" rel="noopener">Add Chai to your server</a>
                <a href="https://github.com/users/trevorflahardy/projects/11" target="_blank" rel="noopener">See what I’m planning next</a>
            </template>
        </BotNotes>
    </article>
</template>
