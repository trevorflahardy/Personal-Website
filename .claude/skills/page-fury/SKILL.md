---
name: page-fury
description: Design thesis and rules for the Fury page, a cartoon club night the visitor runs with the bot's real commands. Use when editing src/pages/fury.
---

# Fury

## Thesis

The page is a round of running a school esports club. Fury stands in a cartoon club room, explains a problem, and the visitor picks the command that solves it. The room acts out the answer.

## Structure

1. `ClubNight.vue`: five problems, then a finish. The state lives here and is sent to the scene as one `RoomState`.
2. `RealThing.vue`: real screenshots on a comic page, then why the bot exists and the links.

`club-night.ts` holds the words and rounds. `fury-scene.ts` holds the room.

## Rules

- Commands, button labels and how each feature behaves come from github.com/trevorflahardy/Fury-Bot. Check the cogs before adding a round.
- The club and its players are made up, and the page says so. The 94 members and 165 channels belong to the `/about` screenshot only.
- A wrong pick gets a friendly explanation. There is no score and no way to lose.
- Toon materials with three tones and an ink outline (`outline()`), flat colour, no tone mapping. Don't add realistic lighting.
- Type is Grandstander. Orange by day, brick red in dark mode, cyan only for Fury and the next step.
- Players can be clicked to vote, but every action also has a button.
- With reduced motion the room jumps to the end state of each step. Without WebGL the logo stands in and the round still plays.
