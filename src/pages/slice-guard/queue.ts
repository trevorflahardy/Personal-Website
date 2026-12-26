import type { Job } from './printer-scene';

// Made-up requests for the demo.
export interface Ticket {
    id: string;
    title: string;
    note: string;
    file: string;
    time: string;
    plastic: string;
    /** What the printer makes if you approve it. */
    job?: Job;
    approved: string;
    denied: string;
}

export const tickets: Ticket[] = [
    {
        id: 'planter',
        title: 'Planter for my desk',
        note: 'It’s for one small succulent. Any colour is fine.',
        file: 'planter_v2.3mf',
        time: '1 h 50 min',
        plastic: '38 g',
        job: 'planter',
        approved: 'Approved, and it’s printing now.',
        denied: 'Denied. The succulent stays in its yoghurt pot.',
    },
    {
        id: 'helmet',
        title: 'Life-size helmet',
        note: 'I need it by Friday. It’s for a costume.',
        file: 'helmet_FINAL.3mf',
        time: '61 h',
        plastic: '1,140 g',
        job: 'helmet',
        approved: 'Approved. That’s one printer gone until next week.',
        denied: 'Denied. 61 hours is far too long for a shared printer.',
    },
    {
        id: 'untitled',
        title: 'untitled (3)',
        note: 'idk if this is the right file',
        file: 'untitled (3).stl',
        time: 'Unknown',
        plastic: 'Unknown',
        approved: 'Approved, but nothing prints. An STL has never been sliced, so there’s no toolpath in it.',
        denied: 'Denied. It needs to be sliced first, then sent as a 3MF.',
    },
    {
        id: 'gear',
        title: 'Gear for a robot arm',
        note: 'The last one stripped. Same size, please.',
        file: 'arm_gear_14t.3mf',
        time: '55 min',
        plastic: '21 g',
        job: 'gear',
        approved: 'Approved. The robot arm gets its gear.',
        denied: 'Denied. The robot arm will have to wait.',
    },
];
