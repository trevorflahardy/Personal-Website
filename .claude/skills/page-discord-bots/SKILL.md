---
name: page-discord-bots
description: Design thesis and rules for the Chai and Fury pages, a pretend Discord where visitors run mock slash commands. Use when editing src/pages/chai, src/pages/fury or src/components/discord.
---

# Discord bots: Chai and Fury

## Thesis

Both pages are a mock of Discord that you can use. A visitor types a slash command and the bot answers the way the real one does. No 3D, by Trev's request.

## Structure

- `src/components/discord/DiscordMock.vue`: servers, channels, chat, composer with the command list, members.
- `DiscordMessage.vue`: one message with embed, buttons, select and the "only you can see this" state.
- `BotNotes.vue`: the story below the mock, told as Trev's own messages in a channel. The button at the top of the chat jumps to it.
- `MockText.ts`: Discord's text marks. It builds nodes, so typed text never becomes HTML.
- `chai/chai-bot.ts` and `fury/fury-bot.ts`: each bot's server, people and commands.
- `chai/locker-art.ts`: draws the pretend locker on a canvas.

A command's `run` returns a function that describes the message. When reactive state behind it changes, the message redraws, like an edited message.

## Rules

- Nothing calls Discord, Epic or the real bots. The page says it is a mock.
- Match Discord closely: its spacing, greys, blurple `#5865f2`, embed stripe and APP tag. Follow the site theme for light and dark.
- Command names, titles and button labels come from the real bots. Fury's code is public. Chai's repo is private, so describe what the bot does but keep code, keys, hosts and server setup off the page.
- People, teams, balances and cosmetics are invented. Don't use Fortnite artwork.
- Every button does something. Don't add one that is only for show.
- Avoid class names from `src/index.css` such as `body` and `subtitle`. They restyle the text.
- The welcome text must tell someone who has never used Discord or Fortnite what the bot does. Explain a word like locker or scrim the first time.
- Chai is how Trev learned to code. It grew out of exploring Epic's APIs. Say that in general terms and never describe endpoints. Trev gave the invite link on the page. It stays below the mock, apart from the pretend commands.
