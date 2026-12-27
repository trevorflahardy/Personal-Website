import type { Kind } from "./match";

// How a body moves through each pickleball shot, for a right-handed forehand.
//
// The timing, the turn of hips and shoulders, the bend of the knees and the free
// arm were read from players in a real tournament match with pose tracking (see
// tools/table-worlds/strokes.md), then exaggerated by hand. One camera cannot see
// how far someone leans towards it, so the lean and the paddle's depth are keyed.
//
// Times are seconds from the moment paddle and ball meet.

/** Where the middle of the paddle is, from the ball: left, up, ahead. */
type PaddleKey = [t: number, x: number, y: number, z: number];

/**
 * Turns are radians, to the left. `lean` is forwards and `tip` towards the
 * paddle side. `drop` is how far the hips sink and `shift` how far they travel
 * ahead. The free hand is from the feet.
 */
type BodyKey = [t: number, hips: number, turn: number, lean: number, tip: number, drop: number, shift: number, x: number, y: number, z: number];

export interface Shot {
    paddle: PaddleKey[];
    body: BodyKey[];
    /** How far apart and how staggered the feet are when the ball is met. */
    stance: { wide: number; stagger: number };
    /** Feet leave the floor. */
    jump?: number;
}

const drive: Shot = {
    paddle: [
        [-0.44, -0.06, 0.34, -0.5],
        [-0.2, -0.2, -0.14, -0.8],
        [-0.08, -0.13, -0.13, -0.36],
        [0, 0, 0, 0],
        [0.09, 0.17, 0.2, 0.24],
        [0.24, 0.62, 0.62, 0.02],
        [0.42, 0.66, 0.56, -0.06],
    ],
    body: [
        [-0.44, -0.5, -0.95, 0.2, 0.06, 0.14, -0.05, 0.12, 1.2, 0.5],
        [-0.2, -0.62, -1.2, 0.28, 0.2, 0.25, -0.09, 0.4, 1.34, 0.42],
        [0, -0.1, -0.25, 0.26, 0.26, 0.17, 0.08, 0.55, 1.28, 0.1],
        [0.12, 0.32, 0.36, 0.18, 0.1, 0.07, 0.12, 0.46, 1.16, -0.04],
        [0.26, 0.52, 0.9, 0.1, -0.06, 0.03, 0.12, 0.34, 1.12, 0.12],
        [0.46, 0.25, 0.45, 0.24, 0, 0.12, 0.04, 0.2, 1.04, 0.36],
    ],
    stance: { wide: 0.32, stagger: 0.16 },
};

const dink: Shot = {
    paddle: [
        [-0.36, -0.05, -0.02, -0.26],
        [-0.16, -0.05, -0.1, -0.25],
        [0, 0, 0, 0],
        [0.14, 0.05, 0.16, 0.2],
        [0.32, 0.12, 0.42, 0.18],
    ],
    body: [
        [-0.36, -0.28, -0.42, 0.42, 0.2, 0.26, 0, 0.3, 1.0, 0.28],
        [-0.16, -0.3, -0.4, 0.52, 0.32, 0.34, 0.03, 0.42, 1.06, 0.16],
        [0, -0.22, -0.2, 0.5, 0.3, 0.33, 0.06, 0.48, 1.16, 0.04],
        [0.14, -0.08, 0.06, 0.4, 0.2, 0.25, 0.06, 0.48, 1.18, -0.02],
        [0.32, 0.06, 0.2, 0.32, 0.06, 0.18, 0.03, 0.34, 1.08, 0.16],
    ],
    stance: { wide: 0.36, stagger: -0.12 },
};

const lob: Shot = {
    paddle: [
        [-0.42, -0.08, -0.06, -0.48],
        [-0.18, -0.08, -0.3, -0.5],
        [0, 0, 0, 0],
        [0.12, 0.06, 0.44, 0.24],
        [0.3, 0.24, 0.92, 0.06],
        [0.44, 0.28, 0.9, 0],
    ],
    body: [
        [-0.42, -0.4, -0.65, 0.32, 0.14, 0.22, -0.04, 0.26, 1.1, 0.4],
        [-0.18, -0.42, -0.7, 0.44, 0.28, 0.36, -0.04, 0.44, 1.14, 0.26],
        [0, -0.12, -0.2, 0.28, 0.22, 0.2, 0.06, 0.5, 1.22, 0.1],
        [0.14, 0.1, 0.22, 0.02, 0.06, 0, 0.1, 0.44, 1.2, 0.04],
        [0.44, 0.12, 0.2, 0.1, 0, 0.05, 0.05, 0.26, 1.08, 0.3],
    ],
    stance: { wide: 0.28, stagger: 0.18 },
};

const smash: Shot = {
    paddle: [
        [-0.5, 0.02, -0.16, -0.5],
        [-0.22, 0.12, -0.12, -0.78],
        [-0.09, -0.05, -0.2, -0.58],
        [0, 0, 0, 0],
        [0.08, 0.1, -0.34, 0.3],
        [0.22, 0.5, -1.02, 0.1],
        [0.4, 0.56, -0.98, -0.02],
    ],
    body: [
        [-0.5, -0.7, -1.1, -0.04, 0.1, 0.12, -0.08, 0.2, 1.75, 0.42],
        [-0.22, -0.8, -1.3, -0.2, 0.24, 0.24, -0.12, 0.16, 1.98, 0.4],
        [0, -0.05, -0.1, 0.1, -0.12, -0.06, 0.06, 0.3, 1.35, 0.24],
        [0.12, 0.3, 0.55, 0.5, -0.12, 0.04, 0.14, 0.26, 1.06, 0.1],
        [0.26, 0.5, 0.8, 0.62, -0.04, 0.2, 0.14, 0.3, 0.98, 0.04],
        [0.46, 0.2, 0.3, 0.36, 0, 0.16, 0.06, 0.2, 1.02, 0.34],
    ],
    stance: { wide: 0.26, stagger: 0.22 },
    jump: 0.2,
};

const serve: Shot = {
    paddle: [
        [-0.8, 0.1, 0.14, -0.16],
        [-0.36, -0.1, 0.2, -0.86],
        [-0.12, -0.06, -0.14, -0.5],
        [0, 0, 0, 0],
        [0.1, 0.1, 0.32, 0.32],
        [0.28, 0.46, 0.92, 0.06],
        [0.52, 0.5, 0.86, 0],
    ],
    body: [
        [-0.8, -0.3, -0.45, 0.14, 0, 0.06, 0, 0.02, 1.02, 0.5],
        [-0.36, -0.55, -1.05, 0.26, 0.14, 0.17, -0.14, -0.04, 1.02, 0.52],
        [-0.12, -0.35, -0.6, 0.32, 0.22, 0.22, 0, 0.16, 1.1, 0.42],
        [0, -0.05, -0.15, 0.28, 0.2, 0.14, 0.1, 0.4, 1.14, 0.18],
        [0.14, 0.25, 0.4, 0.1, 0.06, 0.03, 0.16, 0.44, 1.1, 0],
        [0.32, 0.4, 0.62, 0.02, 0, 0, 0.18, 0.36, 1.02, 0.04],
        [0.55, 0.2, 0.3, 0.16, 0, 0.08, 0.1, 0.22, 1, 0.3],
    ],
    stance: { wide: 0.2, stagger: 0.24 },
};

const tap: Shot = {
    paddle: [
        [-0.2, 0, -0.1, -0.2],
        [0, 0, 0, 0],
        [0.2, 0, 0.08, -0.12],
    ],
    body: [
        [-0.2, 0, 0, 0.1, 0, 0.02, 0, 0.26, 0.86, 0.1],
        [0, 0.1, 0.14, 0.14, 0, 0.02, 0, 0.26, 0.86, 0.06],
        [0.2, 0, 0, 0.1, 0, 0.02, 0, 0.26, 0.86, 0.1],
    ],
    stance: { wide: 0.13, stagger: 0.04 },
};

export const SHOTS: Record<Kind, Shot> = { serve, drive, dink, lob, smash, tap };
