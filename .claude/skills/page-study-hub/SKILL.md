---
name: page-study-hub
description: Design thesis and rules for the CNT 4419 Study Hub page, hands-on security lessons with a stack made of keycaps. Use when editing src/pages/cnt.
---

# Study Hub

## Thesis

The page teaches before it describes. The visitor overflows a buffer by typing, and each letter lands as a keycap in the program's memory.

## Structure

1. `OverflowLesson.vue`: the 3D stack, an input, a stack guard switch and a Run button.
2. `LevelsLesson.vue`: Bell-LaPadula and Biba on three floors, no 3D.
3. `QuickQuiz.vue`: four questions.
4. `HubTour.vue`: real screenshots, the chapters and the links.

`lessons.ts` holds every fact, including `layout()` and `run()`, which decide what the overflow does. `memory-scene.ts` only draws the cells it is given.

## Rules

- The lessons have to be right. Bytes are little-endian, the ending zero counts, and the guard starts with a zero byte. Change `run()` and its words together.
- The notes repo is private to this container, so only state what the screenshots or Trev confirm. No question counts or model speeds.
- Don't call the quiz answers perfect. The screenshot shows a poor one, and the page admits it.
- Memory runs in a line on wide screens and in rows of four on phones.
- Type is Atkinson Hyperlegible Next, and its mono cut for code and bytes only.
- Bottle green and bookmark red on white. Red means the return address, or the button that runs the function.
