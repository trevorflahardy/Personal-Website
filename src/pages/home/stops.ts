import type { WorldKey } from "@/worlds/state";

/** The places the home page settles on, in scroll order. */
export interface Stop {
    id: string;
    /** Name in the stop menu. */
    name: string;
    world?: WorldKey;
}

export const stops: Stop[] = [
    { id: "hello", name: "Hello" },
    { id: "cars", name: "Cars", world: "garage" },
    { id: "gym", name: "Gym", world: "gym" },
    { id: "pickleball", name: "Pickleball", world: "court" },
    { id: "projects", name: "Projects" },
    { id: "work", name: "Work" },
];

export interface WorldCopy {
    title: string;
    body: string;
    /** The one thing a visitor can do. */
    action: string;
    /** What the labels in the scene say. Each of them does something. */
    labels: string[];
    /** True when holding the button matters, not only pressing it. */
    holds: boolean;
}

export const worldCopy: Record<WorldKey, WorldCopy> = {
    garage: {
        title: "I think with my hands",
        body: "Time under the hood is how I decompress. A mechanical problem clears my head, then I bring the same patience back to code.",
        action: "Hold to rev",
        labels: ["Engine out", "Tools"],
        holds: true,
    },
    gym: {
        title: "I add a little at a time",
        body: "The gym rewards consistency and showing up when you don’t feel like it. So does shipping software.",
        action: "Hold to lift",
        labels: ["One more plate", "Chalk up"],
        holds: true,
    },
    court: {
        title: "I play to win",
        body: "I’m competitive, and pickleball is where that comes out. I also founded Pickle Pockets, which makes gear for it.",
        action: "Smash it",
        labels: ["Me", "The kitchen"],
        holds: false,
    },
};
