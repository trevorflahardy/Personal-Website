---
name: page-docuflow
description: Design thesis and rules for the Docuflow page, Trev's own Markdown parser reading one line in slow motion. Use when editing src/pages/docuflow.
---

# Docuflow

## Thesis

Trev wrote a Markdown parser to see how one works, and for fun. The page lets you watch it think: one huge line of text, one character under the reading head, and what the parser decides about it in Trev's words.

## Rules

- `read-line.ts` follows the parser on the `custom-md-parser` branch of `trevorflahardy/docuflow`: one token per character, `#` starts a heading anywhere, `**` is bold and a single `_` is italic if they are closed on the same line. If the parser learns something new, change it here too.
- It reads headings, paragraphs, bold and italic. Lists, code blocks, links and images are not done. The working site runs on MDX, and the page says so.
- Three blocks of flat color: blue, yellow, then a pale one. No glass, gradients, 3D or fake editor windows.
- Yellow means "now": the character being read, the one it looks ahead to, and anything still open.
- Martian Mono for typed characters, Bricolage Grotesque for headings, Instrument Sans for the rest.
