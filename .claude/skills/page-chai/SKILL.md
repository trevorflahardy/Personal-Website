---
name: page-chai
description: Design thesis and rules for the Chai page, a working demo chat with the bot's logo as a 3D vinyl toy. Use when editing src/pages/chai.
---

# Chai

## Thesis

Chai is a character. Its logo stands on the page as a vinyl toy and answers slash commands. `/locker` makes it spit out cosmetics that close up into one picture, which is what the real bot does.

## Structure

1. `ChaiChat.vue`: the toy, and a chat with `/locker` (with rarity filters) and `/accounts`.
2. `ChaiKitchen.vue`: a real locker screenshot, then what Python, Rust and Discord each do.

`chai-scene.ts` draws the toy, tiles and account card. `chai-content.ts` holds the commands and rarities.

## Rules

- Chai is a Fortnite locker bot. An earlier version of this page described reminders, time tracking and tags. Nothing in the project supports that, so don't bring it back without checking with Trev.
- The only commands we can prove are `/accounts` and `/locker`, from `public/chai-preview.png`.
- Say that the chat is a demo. Never ask for a real account or password.
- Use plain shapes for cosmetics, not Epic's artwork.
- The face follows `public/Chai.svg`. Fury has the same face, so keep the two apart: Chai is glossy with feet and arms on flat pink, Fury is an ink-outlined cartoon.
- Type is Sour Gummy for headings and Onest for everything else.
- On phones, running a command scrolls the toy and the chat into view together.
