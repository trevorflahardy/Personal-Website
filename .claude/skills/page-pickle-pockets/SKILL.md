---
name: page-pickle-pockets
description: Design thesis and rules for the Pickle Pockets page, the real holder hanging over a court at dusk in rendered pictures the visitor can turn. Use when editing src/pages/pickle-pockets.
---

# Pickle Pockets

## Thesis

Evening at the courts, and the holder hangs in front of you from a strap. You turn it and pick a color. Scroll, and it lifts away, clips onto a backpack, a hand takes a ball and the ball gets hit over the net, while Trev tells you how it went from loose balls in a bag to a small company. It should look like a photo, never a cartoon.

## The model is private

The holder is Trev's product and its shape must not be recoverable from this site.

- Ship pictures only. No mesh, simplified mesh, depth or normal maps, dimensions or scene files, and none of them in the repo, its history, a pull request or a CI artifact.
- Balls stay in every picture except the film's pull, where Trev approved the empty pocket showing. No other view of a pocket, the inside or how it's made without Trev's yes.
- Trev sees new renders before they go live.

## Rules

- Frames are `public/pickle-pockets/<color>/<00..24>.webp`, from -36 to 36 degrees. `useTurntable.ts` draws them on a canvas and loads a color when it's picked.
- The film is `public/pickle-pockets/film/wide/<000..155>.webp` (16:10) and `film/tall/<000..117>.webp` (1:2, for phones). `useFilm.ts` streams it and scrubs it with the scroll: every eighth frame first, the rest once the visitor scrolls, and only the frames near the current one stay decoded.
- `PACE` in the page maps scroll to film and lingers where there's a caption. `beats` says when captions show. With reduced motion the film is four stills.
- Captions sit where the picture is quiet: on the right by the bag, up in the sky while the hand is in, on the right after the hit, at the bottom on phones.
- The film was rendered offline from the private model, so it can't be re-rendered from this repo.
- Colors are white, pink, gray, black, blue and green. Trev asked for the lighter green.
- It's always evening. Light and dark mode look the same.
- The court is a blurred picture, `court.webp` for wide screens and `court-tall.webp` for phones. Keep the carabiner slim and the strap whole.
- Only claim what Trev or the shop's About page says. No sales numbers or prices.
