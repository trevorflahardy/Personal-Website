import { shallowRef } from "vue";

// The windows of the home page go off to the sides while the visitor moves, and
// come back from there. Their place follows the camera, so stopping halfway
// leaves them halfway.

/** A window starts to leave this far from its stop, in stops, and is gone at `GONE`. */
const LEAVE = 0.04;
const GONE = 0.42;
/** How fast a window comes back on its own, in trips per second. */
const CATCH_UP = 2.5;

type Mover = (out: number, stop: number) => void;
const movers = new Set<Mover>();
let last: [number, number] = [0, 0];

/** True from the moment the visitor leaves the first window, so things around it make room. */
export const onTour = shallowRef(false);

/** Hears how far out the windows are: 0 is in place, 1 is off the screen. */
export function onSlide(mover: Mover): () => void {
    movers.add(mover);
    mover(...last);
    return () => movers.delete(mover);
}

export function slideTo(out: number, stop: number) {
    if (out === last[0] && stop === last[1]) return;
    last = [out, stop];
    movers.forEach((mover) => mover(out, stop));
}

/** Works out how far the windows are out for a camera that is on its way. */
export class Slide {
    private out = 0;
    private stop = -1;
    private skip = false;
    private late = false;

    /** True while a window still has to come back after the camera has stopped. */
    get busy() {
        return this.late;
    }

    /** `place` and `target` are in stops, `dt` in seconds. `empty` stops have no window here. */
    move(place: number, target: number, dt: number, empty: boolean) {
        const stop = Math.round(place);
        if (stop !== this.stop) {
            // Stops that are only passed on a longer trip keep their windows away.
            this.skip = this.stop >= 0 && target !== stop;
            this.late = false;
            this.stop = stop;
        } else if (this.skip && target === stop) {
            this.skip = false;
            this.late = true;
        }
        const t = Math.min(1, Math.max(0, (Math.abs(place - stop) - LEAVE) / (GONE - LEAVE)));
        const wanted = this.skip || empty ? 1 : t * t * (3 - 2 * t);
        if (this.late) {
            this.out = Math.max(wanted, this.out - CATCH_UP * dt);
            this.late = this.out > wanted;
        } else this.out = wanted;
        slideTo(this.out, stop);
    }
}
