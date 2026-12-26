---
name: page-baro-rs
description: Design thesis and rules for the Baro page, an interactive 3D model of a round companion device with eyes. Use when editing src/pages/baro-rs or its sub-pages.
---

# Baro

## Thesis

The page is the device. A yellow, rugged, round companion fills the screen, looks at your cursor and reacts to the room you put it in. Everything else stays quiet.

This replaces the earlier dark "laboratory instrument" design. The baro-rs README changed the product from a monitor to a companion.

## Structure

One sticky canvas sits behind three chapters, then flat sections follow.

1. Change the room. Each button changes the light, the background and the face.
2. Press and hold for the readings. Shows real screens rendered by the firmware's simulator.
3. What goes inside. The model comes apart, and the chosen part lifts and lights up.
4. Storage, status and drivers, with no 3D.

## Rules

- Facts come from the README and STORAGE.md in github.com/trevorflahardy/baro-rs. Never invent commits, versions, uptime or measurements.
- The face is planned, not built. Keep saying so until the README says otherwise.
- Copy is plain, first person and sentence case. No all-caps labels, monospace labels or section numbers.
- Type is Gabarito, one family. Colour is shell yellow and ink over a sky that follows the mood.
- Weight carries the hierarchy. Only the h1 is bold (700). Section titles, small headings and the open part use 500. Everything else, buttons included, is 400.
- Lighting is a window: one shadow light from the upper left, sky and floor bounce tinted by the mood, and a window reflected in the glass. Keep the screen picture out of tone mapping.
- Scrolling settles on each `.snap` section through `useSectionSnap`. Give a new full section that class.
- Keep it light: under 15 draw calls closed, shadows redrawn only when the device turns or opens, the face uploaded only when it changes, no backdrop blur or CSS filter over the canvas. `three-stage.ts` caps pixels and lowers resolution on slow machines. `?quality=full` turns that off for captures.
- Motion answers the visitor or explains the device. No entrance animation on every section.
- `baro-scene.ts` loads with a dynamic import, pauses off screen, and disposes everything on unmount.
- With reduced motion there is no loop. The scene draws one frame per change.
- Without WebGL the page shows the same face on a flat canvas.

## Driver sub-pages

They still use the older dark design and are due for the same treatment.
