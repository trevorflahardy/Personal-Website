---
name: page-study-hub
description: Design thesis and rules for the CNT 4419 Study Hub page, a lecture hall chalkboard with two lessons, a paper quiz and typeset notes. Use when editing src/pages/cnt.
---

# Study Hub

## Thesis

You walk into a lecture. Two lessons are on the chalkboard and you can write on it, there's a pop quiz on the desk, and the rest is set like class notes. Trev asked for the academic look back after a version with a plain modern layout.

## Structure

1. `OverflowLesson.vue`: a stack drawn in chalk. Your name lands in it, byte by byte.
2. `LevelsLesson.vue`: Bell-LaPadula and Biba as a building with three floors.
3. `ExamPaper.vue`: four questions with bubbles, graded in red pen.
4. `TypedNotes.vue`: what the real site does, with numbered figures.

`lessons.ts` holds every fact, including `layout()` and `run()`, which decide what the overflow does.

## Rules

- The lessons have to be right. Bytes are little-endian, the ending zero counts, and the guard starts with a zero byte. Change `run()` and its words together.
- Only state what the screenshots or Trev confirm. No question counts or model speeds. The generated quiz has flaws and the page says so.
- Things written by hand are chalk or pen, in Caveat at 1.35rem or larger. Printed things are Libertinus Serif, like the notes.
- `.chalk` puts the grain mask on a block. Leave it off buttons and the input so they stay crisp.
- Colors are sticks of chalk: white, yellow for the visitor, blue for the guard, pink for danger.
- The board, frame, ledge and desk are pictures in `public/study-hub`. The wood is from Poly Haven (CC0). The board looks the same in light and dark mode, and the paper and desk dim.
