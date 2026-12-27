# Where the pickleball strokes come from

`src/worlds/strokes.ts` holds a table of poses for each shot. They were read from
[Pickleball game.webm](https://commons.wikimedia.org/wiki/File:Pickleball_game.webm) by Victor Jehovskiy
(Wikimedia Commons, CC BY 3.0), a tournament match filmed from behind, with `track.py` and MediaPipe's
pose landmarker. The credit is in `public/worlds/CREDITS.txt`.

| Shot | Moment the ball is met | What it taught |
| --- | --- | --- |
| Dink | 3:13.6 and 3:15.8 | Deep bend, body tipped 25 to 35 degrees over the ball, free arm out behind it |
| Drive | 3:17.7 | Shoulders turn back, then come through by about 80 degrees while the legs push up |
| Backhand | 2:52.5 | Shoulders turned most of the way round, feet very wide, stays low after |
| Volley | 2:07.6 | One wide step to the ball, both arms open, back to ready within half a second |
| Serve | Tracked earlier, without its time in the video | Slow back swing, weight moving forward, long finish |

What the camera can't show: how far someone leans towards it, and how the paddle turns. Those are keyed by
hand, as is the smash, and everything is pushed a little further than life so that it reads at a small size.

Footwork is not recorded. `feet.ts` plants each foot and steps it to where the body will be, and `athlete.ts`
puts strokes, runs, split steps and lunges together.
