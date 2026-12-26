// An invented family, so the relationship finder has something to work on.
export interface Person {
    id: string;
    name: string;
    woman: boolean;
    /** The blood parent. The other parent is that person's partner. */
    parent?: string;
    /** Set on people who married in. */
    partnerOf?: string;
    skin: string;
    hair: string;
    style: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'bob';
    shirt: string;
    glasses?: boolean;
    beard?: boolean;
}

export const people: Person[] = [
    { id: 'ada', name: 'Ada', woman: true, skin: '#f0c5a5', hair: '#e9e4e6', style: 'bun', shirt: '#7a5ba8', glasses: true },
    { id: 'walter', name: 'Walter', woman: false, partnerOf: 'ada', skin: '#eab893', hair: '#dcd8dc', style: 'bald', shirt: '#3f6f8f', beard: true },
    { id: 'ruth', name: 'Ruth', woman: true, parent: 'ada', skin: '#efc09c', hair: '#c9c2c6', style: 'bob', shirt: '#d9587a' },
    { id: 'joseph', name: 'Joseph', woman: false, partnerOf: 'ruth', skin: '#9c6a48', hair: '#6e6870', style: 'short', shirt: '#e0a43a', beard: true },
    { id: 'edith', name: 'Edith', woman: true, parent: 'ada', skin: '#f2c9ab', hair: '#b9502f', style: 'curly', shirt: '#2f8c86' },
    { id: 'frank', name: 'Frank', woman: false, parent: 'ada', skin: '#e8b48e', hair: '#a8a0a5', style: 'short', shirt: '#4b5fa5', glasses: true },
    { id: 'helen', name: 'Helen', woman: true, partnerOf: 'frank', skin: '#f3d0b5', hair: '#d8b06a', style: 'long', shirt: '#8f3f6b' },
    { id: 'clara', name: 'Clara', woman: true, parent: 'ruth', skin: '#c08a63', hair: '#33232b', style: 'curly', shirt: '#e6b84a' },
    { id: 'martin', name: 'Martin', woman: false, parent: 'ruth', skin: '#b98059', hair: '#3a2a2e', style: 'short', shirt: '#377a5d', beard: true },
    { id: 'rosa', name: 'Rosa', woman: true, partnerOf: 'martin', skin: '#d79f74', hair: '#4a2a22', style: 'long', shirt: '#d6574b' },
    { id: 'susan', name: 'Susan', woman: true, parent: 'frank', skin: '#efc3a0', hair: '#a8642f', style: 'bob', shirt: '#4a7fb5' },
    { id: 'peter', name: 'Peter', woman: false, partnerOf: 'susan', skin: '#f0c8a8', hair: '#5b4334', style: 'short', shirt: '#73508c', glasses: true },
    { id: 'george', name: 'George', woman: false, parent: 'frank', skin: '#e9b690', hair: '#7a5133', style: 'bald', shirt: '#cf7a3a', beard: true },
    { id: 'iris', name: 'Iris', woman: true, parent: 'clara', skin: '#c9946c', hair: '#2b1f29', style: 'bun', shirt: '#5d83c4' },
    { id: 'nina', name: 'Nina', woman: true, parent: 'martin', skin: '#c68d64', hair: '#3b2420', style: 'curly', shirt: '#dd6f92', glasses: true },
    { id: 'leo', name: 'Leo', woman: false, parent: 'martin', skin: '#c48b62', hair: '#2f2226', style: 'curly', shirt: '#3d93a0' },
    { id: 'priya', name: 'Priya', woman: true, partnerOf: 'leo', skin: '#a9724c', hair: '#1f171f', style: 'long', shirt: '#e2933a' },
    { id: 'theo', name: 'Theo', woman: false, parent: 'susan', skin: '#f0c6a4', hair: '#c98a3c', style: 'short', shirt: '#2f7f6d' },
    { id: 'june', name: 'June', woman: true, parent: 'susan', skin: '#f1caac', hair: '#8c4a2a', style: 'bob', shirt: '#c2527c' },
    { id: 'maya', name: 'Maya', woman: true, parent: 'leo', skin: '#b67c55', hair: '#241a22', style: 'bun', shirt: '#f0b93f' },
    { id: 'sam', name: 'Sam', woman: false, parent: 'leo', skin: '#b87f58', hair: '#2a1e24', style: 'short', shirt: '#6a62b8' },
];

export const byId = new Map(people.map((p) => [p.id, p]));
export const partnerOf = (id: string) => byId.get(id)!.partnerOf ?? people.find((p) => p.partnerOf === id)?.id;

/** The same story as the page, change by change, for the history slider. */
export const history: { text: string; adds: string[] }[] = [
    { text: 'Maya starts with Ada and Walter', adds: ['ada', 'walter'] },
    { text: 'Maya adds Ruth and Joseph', adds: ['ruth', 'joseph'] },
    { text: 'Maya adds Martin and Rosa', adds: ['martin', 'rosa'] },
    { text: 'Maya adds her parents, Leo and Priya', adds: ['leo', 'priya'] },
    { text: 'Maya adds herself and Sam', adds: ['maya', 'sam'] },
    { text: 'Theo joins and adds Frank and Helen', adds: ['frank', 'helen'] },
    { text: 'Theo adds his parents and his uncle George', adds: ['susan', 'peter', 'george'] },
    { text: 'Theo adds himself and June', adds: ['theo', 'june'] },
    { text: 'Clara joins and adds herself and Iris', adds: ['clara', 'iris'] },
    { text: 'Nina joins and adds herself', adds: ['nina'] },
    { text: 'Edith joins and adds herself', adds: ['edith'] },
];

/** What Maya can fill in by herself. */
export const mayaKnows = ['ada', 'walter', 'ruth', 'joseph', 'martin', 'rosa', 'leo', 'priya', 'maya', 'sam'];
/** Who she can invite, and the part of the tree each of them brings. */
export const invites: { id: string; adds: string[]; text: string }[] = [
    { id: 'theo', adds: ['frank', 'helen', 'susan', 'peter', 'george', 'theo', 'june'], text: 'Theo added his sister June, their parents, their uncle George, and their grandparents Frank and Helen.' },
    { id: 'clara', adds: ['clara', 'iris'], text: 'Clara added herself and her daughter Iris.' },
    { id: 'nina', adds: ['nina'], text: 'Nina added herself, next to her brother Leo.' },
    { id: 'edith', adds: ['edith'], text: 'Edith added herself. She’s Ada and Walter’s other daughter.' },
];
