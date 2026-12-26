// Colours from the shop listing. The hex values are matched by eye.
export const colours = [
    { name: 'White', hex: '#f1f0ec' },
    { name: 'Black', hex: '#26282b' },
    { name: 'Gray', hex: '#8d9297' },
    { name: 'Pink', hex: '#f59ab8' },
    { name: 'Blue', hex: '#2f6fd6' },
    { name: 'Green', hex: '#2f9e57' },
    { name: 'Magenta', hex: '#c8247f' },
] as const;

export type Colour = (typeof colours)[number];
