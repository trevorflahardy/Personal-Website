<script setup lang="ts">
import BotNotes from '@/components/discord/BotNotes.vue';
import DiscordMock from '@/components/discord/DiscordMock.vue';
import { botServers } from '@/components/discord/servers';
import { icon } from './info';
import { useLenis } from '@/composables/useLenis';
import { fury } from './fury-bot';

useLenis();
</script>

<template>
    <article>
        <DiscordMock :bot="fury" :servers="botServers" />
        <BotNotes channel="why-i-built-it" title="My school’s esports club needed a referee" :icon="icon">
            <p>I was the lead student of the esports club at Florida Virtual School. As students, we wanted a loud, busy place to play. The school wanted it moderated, with real teams and someone accountable. Both were fair.</p>
            <p>I couldn’t find a bot that did all of that, so I wrote one. Every team gets its own private channels. Captains set up their own scrims, and a match is only on once enough players from both teams have confirmed.</p>
            <p>Then there are the memes. Kids love them, and not all of them belong at school. So if you want to post a picture, you ask Fury. It checks the picture for nudity, then a moderator says yes or no.</p>
            <p>I built it for our server and then opened it up, so any school can invite it. It’s written in Python, with PostgreSQL keeping the records.</p>
            <template #links>
                <a class="add" href="https://discord.com/oauth2/authorize?client_id=808814834326044732&scope=bot+applications.commands" target="_blank" rel="noopener">Add Fury to your server</a>
                <a href="https://github.com/trevorflahardy/Fury-Bot" target="_blank" rel="noopener">Read the code</a>
                <a href="https://github.com/users/trevorflahardy/projects/12/views/1" target="_blank" rel="noopener">See what’s planned</a>
            </template>
        </BotNotes>
    </article>
</template>
