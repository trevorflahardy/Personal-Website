import { byId, partnerOf, people } from './family';

export interface Step { id: string; way: 'start' | 'up' | 'down' | 'partner' }

const parentsOf = (id: string) => {
    const one = byId.get(id)!.parent;
    return one ? [one, partnerOf(one)].filter((p): p is string => !!p) : [];
};
const childrenOf = (id: string) => {
    const blood = byId.get(id)!.partnerOf ?? id;
    return people.filter((p) => p.parent === blood).map((p) => p.id);
};

// Shortest path between two people, the way Rootline's path-finder does it.
export function findPath(from: string, to: string): Step[] {
    const came = new Map<string, Step & { from: string }>();
    const queue = [from];
    for (let at = queue.shift(); at && at !== to; at = queue.shift()) {
        const partner = partnerOf(at);
        const next: Step[] = [
            ...parentsOf(at).map((id): Step => ({ id, way: 'up' })),
            ...childrenOf(at).map((id): Step => ({ id, way: 'down' })),
            ...(partner ? [{ id: partner, way: 'partner' } as Step] : []),
        ];
        for (const n of next) {
            if (n.id === from || came.has(n.id)) continue;
            came.set(n.id, { ...n, from: at });
            queue.push(n.id);
        }
    }
    const path: Step[] = [];
    for (let id = to; id !== from; id = came.get(id)!.from) path.unshift({ id, way: came.get(id)!.way });
    return [{ id: from, way: 'start' }, ...path];
}

const ordinals = ['', 'first', 'second', 'third', 'fourth'];
const times = ['', 'once', 'twice', 'three times'];
const greats = (n: number) => 'great-'.repeat(Math.max(0, n));

// What someone is to you, if you go `up` generations and come back `down`.
const blood = (up: number, down: number, woman: boolean) => {
    if (down === 0) return up === 1 ? (woman ? 'mother' : 'father') : `${greats(up - 2)}grand${woman ? 'mother' : 'father'}`;
    if (up === 0) return down === 1 ? (woman ? 'daughter' : 'son') : `${greats(down - 2)}grand${woman ? 'daughter' : 'son'}`;
    if (up === 1 && down === 1) return woman ? 'sister' : 'brother';
    if (down === 1) return `${greats(up - 2)}${woman ? 'aunt' : 'uncle'}`;
    if (up === 1) return `${greats(down - 2)}${woman ? 'niece' : 'nephew'}`;
    const removed = Math.abs(up - down);
    return `${ordinals[Math.min(up, down) - 1]} cousin${removed ? ` ${times[removed]} removed` : ''}`;
};

/** Completes "a is b's …". */
export function relationship(a: string, b: string): string {
    const steps = findPath(b, a).slice(1);
    const them = byId.get(a)!;
    if (steps.length === 1 && steps[0].way === 'partner') return them.woman ? 'wife' : 'husband';

    const up = steps.filter((s) => s.way === 'up').length;
    const down = steps.filter((s) => s.way === 'down').length;
    const throughMine = steps[0].way === 'partner'; // starts with b's partner
    const throughTheirs = steps[steps.length - 1].way === 'partner'; // ends with a's partner
    const mine = byId.get(partnerOf(b) ?? '')?.woman ? 'wife' : 'husband';

    // The person a married, seen from the blood side.
    let name = blood(up, down, them.woman);
    if (throughTheirs) {
        if (up === 0 || (up === 1 && down === 1)) name += '-in-law';
        else if (down === 1 || up === 1) name += ' by marriage';
        else name = `${blood(up, down, !them.woman)}’s ${them.woman ? 'wife' : 'husband'}`;
    }
    if (!throughMine) return name;
    if (!throughTheirs && (down === 0 || (up === 1 && down === 1))) return `${name}-in-law`;
    return `${mine}’s ${name}`;
}
