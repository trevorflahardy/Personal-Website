---
name: page-rootline
description: Design thesis and rules for the Rootline page, a cut-paper family tree where you pick two people and a thread shows how they're related. Use when editing src/pages/rootline.
---

# Rootline

## Thesis

The page is a family tree you can question. A tree cut from coloured paper stands on a hill with 21 people in it. Pick two and a red thread runs along the branches between them while a large sentence says what they are to each other.

This replaces the earlier botanical-plate design with serif captions on cream paper.

## Structure

One sticky paper set sits behind five chapters, then a flat section follows. The chapters tell one story, because a visitor has never heard of Rootline:

1. What it is, in one sentence.
2. The problem: Maya only knows her own line, so the tree is mostly bare.
3. She sends a link. Buttons invite relatives, and each adds their side.
4. The payoff: ask how any two people are related, in the tree or from the names in the sentence.
5. The safety net: a slider takes the tree back through its changes.
6. The real app, what else it does, and how it was built.

Keep this order. Each chapter should make sense because of the one before it.

## Files

- `family.ts` holds the invented family, what Maya knows, who she can invite and the order people were added in.
- `relationship.ts` finds the shortest path and names the relationship. It must stay correct for every pair, including people who married in. Check all pairs after changing it.
- `family-layout.ts` places people, branches and the thread. The 3D and flat versions share it.
- `tree-scene.ts` builds the paper set and reports where each face is on screen.

## Rules

- Don't claim why it was built or who uses it until Trev says so.
- The old screenshot of the history page shows a relative's name. Don't use it.
- Facts come from the README and code in github.com/trevorflahardy/rootline. The family is made up, and the page says so.
- Everything looks cut from card: flat colour, visible layers, soft real shadows. No outlines, no gloss.
- Red belongs to the thread and the people it joins. Nothing else uses it.
- Type is Brygada 1918, one family. The sentence is the biggest thing after the title.
- Faces are real buttons placed over the canvas, so the page works with a keyboard and a screen reader. The names in the sentence are real selects.
- Copy is plain, first person and sentence case. No plate numbers, Latin names or ornaments.
- The scene loads with a dynamic import, pauses off screen and disposes on unmount. With reduced motion the tree appears fully grown and the thread fully drawn. Without WebGL, `FlatTree.vue` draws the same tree in SVG.
- Trev built it because their family is so big they couldn't keep track of everyone, and wanted something to send to relatives. Don't say whether the family has used it.
