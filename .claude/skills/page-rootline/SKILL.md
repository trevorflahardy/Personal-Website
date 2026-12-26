---
name: page-rootline
description: Design thesis and rules for the Rootline page, a cut-paper family tree where you pick two people and a thread shows how they're related. Use when editing src/pages/rootline.
---

# Rootline

## Thesis

The page is a family tree you can question. A tree cut from coloured paper stands on a hill with 21 people in it. Pick two and a red thread runs along the branches between them while a large sentence says what they are to each other.

This replaces the earlier botanical-plate design with serif captions on cream paper.

## Structure

One sticky paper set sits behind two chapters, then a flat section follows.

1. Pick two people, in the tree or from the names in the sentence.
2. A slider takes the tree back through the changes that built it.
3. A screenshot of the real app, and what it does.

## Files

- `family.ts` holds the invented family and the order it was added in.
- `relationship.ts` finds the shortest path and names the relationship. It must stay correct for every pair, including people who married in. Check all pairs after changing it.
- `family-layout.ts` places people, branches and the thread. The 3D and flat versions share it.
- `tree-scene.ts` builds the paper set and reports where each face is on screen.

## Rules

- Facts come from the README and code in github.com/trevorflahardy/rootline. The family is made up, and the page says so.
- Everything looks cut from card: flat colour, visible layers, soft real shadows. No outlines, no gloss.
- Red belongs to the thread and the people it joins. Nothing else uses it.
- Type is Brygada 1918, one family. The sentence is the biggest thing after the title.
- Faces are real buttons placed over the canvas, so the page works with a keyboard and a screen reader. The names in the sentence are real selects.
- Copy is plain, first person and sentence case. No plate numbers, Latin names or ornaments.
- The scene loads with a dynamic import, pauses off screen and disposes on unmount. With reduced motion the tree appears fully grown and the thread fully drawn. Without WebGL, `FlatTree.vue` draws the same tree in SVG.
