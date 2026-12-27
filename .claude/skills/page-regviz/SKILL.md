---
name: page-regviz
description: Design thesis and rules for the RegViz page, which starts from a sign-up form rejecting an email and draws the path the text took. Use when editing src/pages/regviz.
---

# RegViz

## Thesis

Everyone has had a form reject their email. The page starts there, shows the text being read one character at a time, and only then says the word regex. Trev picked this over a transit map, which looked childish and assumed people knew what an automaton was.

## Structure

- `regex-engine.ts` parses, builds the NFA and DFA and shrinks it. No DOM. After changing it, compare it with `new RegExp('^(?:…)$')` on random strings.
- `map-layout.ts` places states and arrows. Phones get the drawing turned upright.
- `PathDiagram.vue` draws any machine, with plain names for the states when it's given them.
- `useReading.ts` plays a text through a pattern and says where it is.
- `data.ts` holds the email check in five named parts, and the message for stopping at each one. The machine has to stay a single line, because the page names its states by walking it.

## Rules

- Words anyone knows first: circles, arrows, path. The class term (NFA, DFA) comes last.
- One blue for where the text has been, red only for where it failed. Thin lines, white or ink ground, no pictures or metaphors around the diagram.
- Onest for words, Spline Sans Mono for anything typed.
- What's typed in the form stays on the page. Never send or store it.
- Credit Hung Tran. The app itself uses `+` for "or"; this page uses everyday regex.
- `public/regviz-app.webp` is a real capture of the web build.
