---
name: page-regviz
description: Design thesis and rules for the RegViz page, a transit map drawn from any regex, with a train that rides through your text. Use when editing src/pages/regviz.
---

# RegViz

## Thesis

A state machine is a map, so the page is a transit map. States are stops, each letter is a line, and the text is a train. If it ends on a stop with a filled center, the text matches.

## Structure

- `regex-engine.ts` parses, builds the NFA and DFA and shrinks it. No DOM. After changing it, compare it with `new RegExp('^(?:…)$')` on random patterns.
- `map-layout.ts` places stops and lays track, straight or at 45 degrees. Phones get the map turned upright.
- `TransitMap.vue` draws any machine. `RegViz.vue` owns the pattern, the text and the ride.

## Rules

- Say things in words anyone knows first, and give the class term after (NFA, DFA).
- Flat colors, black signage, one river. No 3D, felt, paper textures or handwriting.
- Overpass, a highway-sign typeface, for everything.
- Credit Hung Tran. The app itself uses `+` for "or"; this page uses everyday regex.
- `public/regviz-app.webp` is a real capture of the web build.
