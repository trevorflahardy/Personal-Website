---
name: page-docuflow
description: Design thesis and rules for the Docuflow page, MDX source and the finished page on either side of a line you pull, then Trev's parser in slow motion. Use when editing src/pages/docuflow.
---

# Docuflow

## Thesis

Docuflow turns MDX (Markdown with React components in it) into docs. The first screen is a real MDX document: what was typed on the left of the line, what you read on the right, in the same place. You can edit it, and the code in it runs. Trev: "Its markdown with jsx that's why it's special".

## Structure

- `PullLine.vue` has one row per block, so both sides line up. `run-mdx.ts` compiles and runs each block with MDX and React, the same pieces Docuflow uses, and is only loaded here.
- `SlowReader.vue` and `read-line.ts` show the parser Trev wrote (the `custom-md-parser` branch), one character at a time. It does headings, paragraphs, bold and italic only. The working site uses the MDX parser, and the page says so.

## Rules

- Never fill the editor from the URL or anywhere but the visitor's keyboard: it runs code.
- Broken code leaves the last good version up, with a message.
- Orange means code or the thing being read now. Night for typed, paper for read.
- Martian Mono for typed text, Newsreader for the finished page, Instrument Sans for the rest.
- `body`, `page` and `title` are class names in `src/index.css` that recolor text. Don't use them.
