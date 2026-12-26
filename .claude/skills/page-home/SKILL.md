---
name: page-home
description: Design thesis and rules for the home page, a tiny living town on the room's coffee table. Use when editing src/pages/home, src/worlds, public/worlds or tools/table-worlds.
---

# Home page: a town on the coffee table

The visitor is sitting in the room. As they scroll they stand up and look down over the coffee table, a small town grows out of it, and the camera flies from the garage to the gym to the pickleball court. It should feel like a little world that carries on without them, not a set of rooms.

## Rules

- **One canvas.** `src/worlds/table.ts` has its own scene and camera. It draws to a texture, and `src/glass/room.ts` shows that texture in place of the room picture, so the glass bends the town too. Never add a second canvas.
- **It starts from the photo.** `PHOTO` in `src/worlds/room.ts` holds how the room picture was taken. The camera begins in exactly that spot. If the picture changes, change it there and run `empty_room.py`.
- **`src/worlds/state.ts` is the only bridge** between the page and the renderer. It must not import three.js.
- **`#main-content` is the scroller.** Position is measured in stops (`table.progress`). Each stop gets `w`, its distance from its own place, and everything it does is a function of `w` or of time.
- **Always looking down a little.** Stops are framed wide enough to see the street around them.
- **Something happens everywhere**: on scroll, on its own, and when the visitor presses the button.
- **The near side stays low**, so nothing stands between the camera and a stop.
- **Words are solid 3D**, cream with a dark edge, and turn to face the camera. One callout is lit at a time.
- Page text stays in the DOM, in the window. Keep it to a title and two sentences per stop.

## Files

| Where | What |
| --- | --- |
| `table.ts` | Camera flight, light, drawing |
| `town.ts` | Houses, traffic, walkers, street light |
| `weather.ts` | Clouds, rain, birds (Trev does not want a rainbow) |
| `world.ts` with `garage.ts`, `gym.ts`, `court.ts` | The three stops |
| `room.ts` | The room and table in 3D |

## Changing a model

- Stops and roofs are built in Blender: `cd tools/table-worlds && python3 garage.py <out folder> --preview` (needs `pip install bpy`), then `gltf-transform optimize in.glb out.glb --compress meshopt --join false --flatten false`. Code finds parts by name, so keep the names.
- The town, traffic and people come from Polyfork's free models: edit `PLACES` in `town.mjs` and run it. `RING` there must match `RING` in `town.ts`. Keep `public/worlds/CREDITS.txt`.

## The pictures

`public/worlds/*-day.webp` and `*-night.webp` stand in where WebGL is off. Take them again after a visible change to a stop.
