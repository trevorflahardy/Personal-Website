---
name: page-pickle-pockets
description: Design thesis and rules for the Pickle Pockets page, the real holder hanging over a court at dusk in rendered pictures the visitor can turn. Use when editing src/pages/pickle-pockets.
---

# Pickle Pockets

## Thesis

Evening at the courts, and the holder hangs in front of you from a strap. You turn it, pick a color, and Trev tells you how it went from loose balls in a bag to a small company. It should look like a photo, never a cartoon.

## The model is private

The holder is Trev's product and its shape must not be recoverable from this site.

- Ship pictures only. No mesh, simplified mesh, depth or normal maps, dimensions or scene files, and none of them in the repo, its history, a pull request or a CI artifact.
- Balls stay in every picture. Don't show an empty pocket, the inside or how it's made unless Trev approves that picture.
- Trev sees new renders before they go live.

## Rules

- Frames are `public/pickle-pockets/<color>/<00..24>.webp`, from -36 to 36 degrees. `useTurntable.ts` draws them on a canvas and loads a color when it's picked.
- Colors are white, pink, gray, black, blue and green. Trev asked for the lighter green.
- It's always evening. Light and dark mode look the same.
- The court is a blurred picture, `court.webp` for wide screens and `court-tall.webp` for phones. Keep the carabiner slim and the strap whole.
- Only claim what Trev or the shop's About page says. No sales numbers or prices.
