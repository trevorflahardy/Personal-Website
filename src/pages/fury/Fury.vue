<script setup lang="ts">
import BotNotes from '@/components/discord/BotNotes.vue';
import DiscordMock from '@/components/discord/DiscordMock.vue';
import { botServers } from '@/components/discord/servers';
import { useLenis } from '@/composables/useLenis';
import { fury } from './fury-bot';

useLenis();
</script>

<template>
    <article>
        <DiscordMock :bot="fury" :servers="botServers" />
        <BotNotes title="Why a school needed its own bot">
            <p>I was the lead student of the esports club at Florida Virtual School. We wanted a busy gaming community, and the school wanted moderation, organized teams and someone accountable.</p>
            <p>I couldn’t find a bot made for that, so I wrote one. It grew past our server, and other schools can invite Fury to theirs.</p>
            <p>Fury is written in Python with discord.py and keeps its records in PostgreSQL. It checks requested images for nudity before a moderator sees them.</p>
            <template #links>
                <a href="https://github.com/trevorflahardy/Fury-Bot" target="_blank" rel="noopener">Read the code</a>
                <a href="https://discord.com/oauth2/authorize?client_id=808814834326044732&scope=bot+applications.commands" target="_blank" rel="noopener">Invite Fury</a>
                <a href="https://github.com/users/trevorflahardy/projects/12/views/1" target="_blank" rel="noopener">See what’s planned</a>
            </template>
        </BotNotes>
    </article>
</template>
