---
name: page-docuflow
description: Design thesis and rules for the Docuflow page, a full-page Markdown editor whose blocks fly onto 3D sheets of paper. Use when editing src/pages/docuflow.
---

# Docuflow

## Thesis

The editor is the page. The starter files tell the project's story, and each block you type is a strip of paper that settles on the sheet.

## Structure

- `docuflow-data.ts` holds the starter files, which are also the page copy.
- `press.ts` turns Markdown tokens into measured blocks and paints them on canvas.
- `paper-scene.ts` flies them around. `MarkdownView.ts` is the plain reading view and the no-WebGL fallback.

## Rules

- Never use `v-html` or `marked.parse` here. Both views work from `marked.lexer` tokens, so typed HTML can't run. Links allow only http, https and mailto.
- There is no CLI. Keep saying so until the README ticks it off.
- The accent recolours the whole page, as in the real project. Text colour comes from `inkOn`, so any accent stays readable.
- Type is Literata for paper and Spline Sans Mono for the source. Load the fonts before measuring text.
