---
name: page-slice-guard
description: Design thesis and rules for the Slice Guard page, an enclosed lab-style 3D printer that prints a real file as you scroll and a request queue to approve or deny. Use when editing src/pages/slice-guard.
---

# Slice Guard

## Thesis

The page is a print lab with one realistic enclosed printer, silver with a dark front, like the large Bambu Lab machines Trev asked for. Scrolling prints a boat from the G-code that Slice Guard's own tests use. Then you become the lab staff and clear a queue of student requests, and whatever you approve gets printed.

This replaces the earlier blueprint design.

## Structure

One sticky canvas sits behind three chapters, then a flat section follows.

1. The printer starts the boat. Scroll position sets how much of it exists.
2. A close-up on the nozzle, with what the parser reads from the file.
3. The queue. Approve or deny each ticket.
4. What works today and what is still planned.

## Files

- `public/slice-guard/benchy.bin` is the toolpath from `backend/tests/slices/benchy_sliced.3mf`, packed as described in `toolpath.ts`. The 240 layers, 35 minutes and 9.5 grams come from that file.
- `toolpath.ts` also slices the simple shapes for the demo tickets.
- `printer-scene.ts` draws one bead per line of G-code and moves the head to match.
- `queue.ts` holds the made-up requests and the replies.

## Rules

- Facts come from github.com/trevorflahardy/slice-guard. Approving and denying is on the README's plan, not in the code, and the parser isn't connected to uploads. Keep saying so until that changes.
- Trev called the cartoon version too cartoony. Keep real materials, studio light, and a plain gray wall. The plastic is the only strong color.
- The printer is our own model. No maker's name or logo, and no wording that suggests an endorsement.
- The head follows the large enclosed machines (Trev, 2026-12-27): graphite shell, smoky cover with the fan and heatsink showing, cutter lever, light bar. Everything rides on grooved linear rails, never round rods.
- The bed sinks as the print grows. The head only moves sideways, because that is how these machines work.
- Type is Onest: bold for the name, medium for headings.
- Say why it exists first: a university lab with 12 printers and many students.
- Jokes belong in the tickets. Everything else is plain, first person and sentence case.
- No blueprint grids, monospace labels, revision tables or section numbers.
- The scene loads with a dynamic import, pauses off screen and disposes on unmount. With reduced motion each scroll step draws one still frame. Without WebGL, `FlatBenchy.vue` draws the same toolpath from the side.
