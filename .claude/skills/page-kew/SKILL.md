---
name: page-kew
description: Design thesis and rules for the Kew page, a working terminal session where helpers run in panes, then a receipt for the work. Use when editing src/pages/kew.
---

# Kew

## Thesis

Kew lives in a terminal, so the page is one. Ask for something and watch it get split between helpers in panes, with Claude reading only what comes back. Trev picked this over a page built around a receipt, so the receipt is the second beat, not the first.

## Rules

- `order.ts` holds the built-in agents and trigger words from Kew's README, and the example transcripts. A request picks agents by those words. At most four panes run at once, which is Kew's default; the rest wait.
- It's a pretend session and says "example session". The tools are Kew's real ones: `read_file`, `list_dir`, `grep`, `write_file`.
- Count jobs, never dollars or percentages: nobody has measured the savings.
- Commit Mono for everything. Departure Mono only on the receipt. Near-black olive, one green, amber prompts, rust for something found.
- No window chrome, glow, scanlines or feature cards.
