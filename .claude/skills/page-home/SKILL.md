---
name: page-home
description: Design thesis and rules for the home page, a tiny living town on the room's coffee table, and the windows around the visitor that show projects and jobs. Use when editing src/pages/home, src/worlds, public/worlds, public/windows, tools/table-worlds or tools/project-windows.
---

# Home page: a town on the coffee table

The visitor is sitting in the room. As they scroll they stand up and look down over the coffee table, a small island town grows out of it, and the camera flies from a garage in the woods to the gym on Main Street to a pickleball court on the beach. It should feel like a little world that carries on without them, not a set of rooms.

## Rules

- **One canvas.** `src/worlds/table.ts` has its own scene and camera. It draws to a texture, and `src/glass/room.ts` shows that texture in place of the room picture, so the glass bends the town too. Never add a second canvas.
- **It starts from the photo.** `PHOTO` in `src/worlds/room.ts` holds how the room picture was taken, and the camera begins in exactly that spot.
- **The room is two photos with distances.** `public/room/` has one from the chair and one from standing height, each with a `nearness` picture (the nearest distance divided by the distance). `room.ts` turns both into surfaces and blends from one to the other as the visitor stands. If a picture is rendered again, update its camera and `near` there. The table is in the photos, so only the town's shadows are drawn on it.
- **`src/worlds/state.ts` is the only bridge** between the page and the renderer. It must not import three.js.
- **`#main-content` is the scroller.** Position is measured in stops (`table.progress`). Each stop gets `w`, its distance from its own place, and everything it does is a function of `w` or of time.
- **Three different places**, like spots on a game map. No two stops share the same surroundings, and the camera turns on the way, so each has its own view.
- **Nantucket homes**: grey shingle, white, pale blue, yellow or sage, with white trim, hydrangeas and backyards with pools.
- **Always looking down a little.** Stops are framed wide enough to see what is around them.
- **Something happens everywhere**: on scroll, on its own, and when the visitor presses the button.
- **Nothing gets ready while the camera moves.** `load()` in `table.ts` prepares everything in small steps while the visitor reads, and `warm.ts` sends it to the graphics card. Anything added later must be in the scene before `warmUp` runs.
- **Few draw calls.** `weld.ts` joins the pieces of a model, and `town.ts` leaves out what is off screen. On phones the town has fewer pixels, a smaller shadow map and a cheaper blur (`LITE`).
- **The camera flies at its own pace.** `useStops.ts` follows the scroll position but limits the speed, slowest on the way up from the chair, so the whole island is in view before the first stop. Windows and camera both read `table.progress`, never the scroll position.
- **Windows leave to the sides, they never fade.** `windows/slide.ts` turns the camera's place into how far out they are: the first window goes right, the sidebar and the small windows go left. A window changes its words and size only while it is off the screen. On a trip past several stops, the ones in between keep their window away. `onTour` is true as soon as the first window starts to leave.
- **One swipe, one stop** on touch screens (`swipe.ts`). A long panel under the finger scrolls first. Buttons to hold need `data-hold`. `touch-action` keeps the browser from scrolling as well, so new scrolling panels need `overscroll-contain`.
- **Every label does something** when it is clicked, tapped or chosen with the keyboard. `play()` in `world.ts` asks for it by its words, so a new label needs a case in its world's `act` and an entry in `labels` in `stops.ts`. `pastimes` lists what happens by itself after about 7 quiet seconds.
- **Nobody slides.** Anyone who walks uses `Feet`.
- **The near side stays low**, so nothing stands between the camera and a stop.
- **Words are solid 3D**, white Inter Display with a thin edge and a soft shadow behind, and turn to face the camera. No chunky outlines or rounded fonts. SF Pro's licence does not allow it here. One callout is lit at a time.
- **The window floats in the room** on wide screens. Its place is `--window-x`, `-y`, `-w` and `-h` in `src/index.css`, which the intro film's last frame must match. Panels inside it use container sizes (`@2xl:`), not screen sizes.
- Page text stays in the DOM, in the window. Keep it to a title and two sentences per stop.

## Files

| Where | What |
| --- | --- |
| `table.ts` | Camera flight, light, drawing |
| `map.ts` | Roads, shore, creek and where the stops are. Shared with `town.mjs`, so plain data and maths only |
| `town.ts` | Houses, boats, traffic, parked cars, walkers, street and pool light |
| `match.ts` | Pickleball rules, ball flight and who runs where. `court.ts` shows it, with `scoreboard.ts` |
| `athlete.ts`, `strokes.ts`, `feet.ts` | How players move: the strokes come from tracked footage (`tools/table-worlds/strokes.md`), and feet stay planted until they step |
| `stroll.ts` | Walks a person along a route to do a job, used by the gym and the garage |
| `weather.ts` | Clouds, rain, birds (Trev does not want a rainbow) |
| `world.ts` with `garage.ts`, `gym.ts`, `court.ts` | The three stops |
| `room.ts` | The room and table in 3D, from the two photos |

## Projects and jobs: windows around you

After the court the visitor sits back down, the room gets darker (`roomLight` in `src/glass/registry.ts`), and windows fill it. There is no main window at these stops. Everything is in `src/pages/home/windows/`.

- **`ProjectRing.vue`** hangs the project pages on a circle around the visitor. The intro film has Baro on the left and Rootline on the right, so the first and last entries around the front one in `projects.ts` stay in that order. The windows are flat pictures in CSS 3D. Glass can't bend page elements, so keep glass labels off the pictures.
- **`JobStack.vue`** stacks glass panes back through time. `data-glass-back` says how many places back a pane is, so the front one hides the others.
- **`portal.ts` and `WindowPortal.vue`** open a project: its window grows until it fills the view and the real page takes over. Going back, by any route, plays it in reverse and lands on the same window. The portal is in `App.vue`, because it outlives both pages.
- With reduced motion, everything changes without moving. Arrow keys turn the ring and the stack.

The pictures in `public/windows/` are real screenshots, wide and upright, light and dark. After a visible change to the top of a project page, take them again with `tools/project-windows/capture.mjs <slug>`. A new project needs its pictures and an entry in `projects.ts`.

## Changing a model

- Stops and roofs are built in Blender: `cd tools/table-worlds && python3 garage.py <out folder> --preview` (needs `pip install bpy`), then `gltf-transform optimize in.glb out.glb --compress meshopt --join false --flatten false --palette false`. Code finds parts by name, so keep the names.
- Homes, shops and pools are `homes.py` and the small cars are `cars.py`. The car in the garage is `c63.py`, a W204 C63 AMG Edition 507 in white, which `garage.py` places. Run `homes.py` and `cars.py` with the cache folder as their output, then run `town.mjs`, which paints and places them.
- Everything else in town, and the people, come from Polyfork's free models. Edit `PLACED` in `town.mjs` to move things, add `:white`, `:blue`, `:yellow` or `:sage` to a home's name to paint it, and list new gardens in `YARDS` so that the ground there is flat. Keep `public/worlds/CREDITS.txt`.
- Which car drives or parks where, and its colour, is in `TRAFFIC` and `PARKED` in `town.ts`.

## The pictures

`public/worlds/*-day.webp` and `*-night.webp` stand in where WebGL is off. Take them again after a visible change to a stop.
