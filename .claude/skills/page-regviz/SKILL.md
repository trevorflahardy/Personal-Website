---
name: page-regviz
description: Design thesis and rules for the RegViz page, a felt table where a typed regex becomes a working 3D state machine. Use when editing src/pages/regviz.
---

# RegViz

## Thesis

The page is a billiard table. Ivory discs are states, brass rods are moves and a red ball is where the machine is. Type a pattern and it lays itself out. Roll a word and it ends on a ringed disc or it doesn't.

## Structure

- `regex-engine.ts` parses, builds the Thompson NFA, does subset construction and minimises. It has no DOM or three.js in it.
- `machine-layout.ts` places discs and routes rods in 2D. The 3D table and the flat SVG both use it.
- `table-scene.ts` draws and animates. `MachineTable.vue` owns the state.
- `RegVizNotes.vue` shows the live transition table and the project facts.

## Rules

- The engine is real. After changing it, compare it with `new RegExp('^(?:…)$')` on random patterns and strings for all three stages.
- Errors say what to do next and mark the character.
- The page's syntax is the common one. The real app uses `+` for "or" and `\e` for the empty string. Keep saying so.
- Credit Hung Tran. Facts come from github.com/trevorflahardy/RegViz.
- Type is Recursive, one family, with its MONO axis for patterns. Colour is felt green, ivory, brass and one red.
- Don't name a class `table`. Tailwind already owns it.
