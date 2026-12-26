// Commands, titles and button labels match the real bot, as seen in
// public/chai-preview.png. The locker in the demo is made up.

export type RarityId = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const rarities: { id: RarityId; label: string; color: string; count: number }[] = [
    { id: 'common', label: 'Common', color: '#aab2bd', count: 20 },
    { id: 'epic', label: 'Epic', color: '#a63fe0', count: 52 },
    { id: 'legendary', label: 'Legendary', color: '#f08a24', count: 30 },
    { id: 'rare', label: 'Rare', color: '#2f9df0', count: 54 },
    { id: 'uncommon', label: 'Uncommon', color: '#58b72c', count: 60 },
];

export const countFor = (picked: RarityId[]) =>
    rarities.reduce((n, r) => n + (picked.length && !picked.includes(r.id) ? 0 : r.count), 0);

export type CommandId = 'accounts' | 'locker';
export const commands: { id: CommandId; note: string }[] = [
    { id: 'locker', note: 'Draw everything you own' },
    { id: 'accounts', note: 'See your linked Epic accounts' },
];

export const accountReplies = {
    'Add an Account': 'In Discord, this is where you’d link another Epic account. I won’t ask for one here.',
    'chai (Primary)': 'This one is the primary account, so /locker draws it first. You can log it out or change its privacy settings in Discord.',
    Stop: 'Okay, I’ve closed that panel.',
} as const;

export const preview = {
    img: `${import.meta.env.BASE_URL}chai-locker.jpg`,
    alt: 'Chai in Discord, showing a locker of 2,061 cosmetics drawn as a single picture in bands of rarity color.',
};
