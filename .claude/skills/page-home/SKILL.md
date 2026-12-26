---
name: page-home
description: Design thesis and rules for the home page, where hobbies are miniature 3D worlds on the room's coffee table. Use when editing src/pages/home, src/worlds, public/worlds or tools/table-worlds.
---

# Home page: coffee table worlds

The visitor is sitting in the room. Scrolling leans them in to the coffee table, where a garage, a gym and a pickleball court take turns on one board. The glass window steps aside so the table is the subject.

## Rules

- **One canvas.** `src/worlds/table.ts` is its own scene and camera, but the glass stage (`src/glass/stage.ts`) draws it after the glass. Never add a second canvas.
- **The table matches the photo.** `PHOTO` in `table.ts` holds how the room picture was taken. If the picture changes, change it there. The camera follows the same zoom as the picture.
- **`src/worlds/state.ts` is the only bridge** between the page and the renderer. It must not import three.js.
- **`#main-content` is the scroller.** Position is measured in stops (`table.progress`). Each world gets `w`, its distance from its own stop, and everything it does is a function of `w` or of time.
- **Something happens in every world**: on scroll, on its own while settled, and when the visitor presses the button.
- **Words in the room are solid 3D**, cream in both themes. One callout is lit at a time.
- Page text stays in the DOM, in the window. Keep it to a title and two sentences per world.

## Changing a model

Models are built by script: `cd tools/table-worlds && python3 garage.py <out folder> --preview` (needs `pip install bpy`). Then compress with `gltf-transform optimize in.glb out.glb --compress meshopt` and put it in `public/worlds/`. Code finds parts by name, so keep the names.

## The pictures

`public/worlds/*-day.webp` and `*-night.webp` stand in where WebGL is off. Take them again after a visible change to a world.
