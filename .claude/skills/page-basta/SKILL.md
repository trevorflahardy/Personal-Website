---
name: page-basta
description: Design thesis and rules for the Basta page, the recipe app's own look with one noodle running down the page and a demo per feature. Use when editing src/pages/basta or public/basta-app.
---

# Basta

## Thesis

The page looks like the app: its butter and orange, white cards, wide heavy lettering and the pasta "B" icon. It opens on the app's own joke. You wanted a pasta recipe, you got a life story and a pop-up, and pressing "Basta!" sends a noodle through to sweep them away. One noodle then runs unbroken down the page and ends around the icon.

The section headings are one sentence, Trev's App Store line, broken at its commas: "Share a recipe to Basta, lose the life story, cook it for two or for twelve, find it again any time, shop once for the week, and dinner is decided." Keep them reading as one sentence, with the orange commas.

## Rules

- `public/basta/` (support and privacy) is a separate site that Apple needs. Its source is `docs/site/` in the Basta repo: copy it from there, don't edit it here, and ask Trev before publishing new wording.
- Write "Basta". All capitals is only for the logo.
- Say only what the app does. The facts are in the private Basta repo (README, CHANGELOG, `docs/app-store.md`). Don't claim timers, unit conversion, meal plans or reading video, and don't name other apps.
- Recipes are kept on the iPhone and in the person's own iCloud, since the iCloud beta (December 31, 2026). "Where it is now" changes with testing and launch.
- Search labels, aisles, questions and reasons in the demos are ones the app really uses. Keep them that way.
- The dishes in `public/basta-app/` are Trev's own renders made for Basta. No stock photos.
- Colors are the tokens at the top of `Basta.vue`, copied from the app's theme, light and dark.

## The noodle

`NoodleTrail.vue` draws one path through every `<i data-noodle>` mark, in page order. Move a mark in CSS to move the noodle; `--go` on a mark turns it. It may pass behind cards but never behind words. Below 980px it crosses only in the gaps between sections and travels past them off the edge.

Class names like `title`, `body` and `subtitle` are styled globally in `src/index.css`, so don't use them here.
