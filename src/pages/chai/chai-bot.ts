import { reactive } from 'vue';
import type { Look, MockBot } from '@/components/discord/types';
import { drawSheet, inRarities, kindOf, locker, rarities, type Sheet } from './locker-art';
import { icon } from './info';

// Command names, titles and labels follow the real bot. Nothing here talks to it:
// the account, balance, friends and cosmetics are all made up.

const ACCOUNT = 'chai';
const PAGE = 24;
const n = (x: number) => x.toLocaleString('en-US');

const lockerCommand = () => {
    const state = reactive({ picked: [] as string[], page: -1, done: false }); // page -1 shows everything at once
    const cache = new Map<string, Sheet>();
    const pages = () => Math.ceil(inRarities(state.picked).length / PAGE);
    const sheet = () => {
        const key = `${state.picked.join()}|${state.page}`;
        if (!cache.has(key)) {
            const all = inRarities(state.picked);
            cache.set(key, state.page < 0
                ? drawSheet(all, { title: `${ACCOUNT}'s locker`, note: `${n(all.length)} cosmetics`, columns: Math.min(24, Math.max(9, Math.ceil(Math.sqrt(all.length * 1.7)))), tile: 58 })
                : drawSheet(all.slice(state.page * PAGE, (state.page + 1) * PAGE), { title: `${ACCOUNT}'s locker`, note: `Page ${state.page + 1} of ${pages()}`, columns: 6, tile: 190, names: true }));
        }
        return cache.get(key)!;
    };
    return (): Look => {
        const total = inRarities(state.picked).length;
        const labels = rarities.filter((r) => state.picked.includes(r.id)).map((r) => r.label);
        return {
            embed: {
                title: `Locker for ${ACCOUNT}`,
                description: `Below is the locker for ${ACCOUNT}, use the dropdown below to add more rarities to filter by.\n\n${state.page < 0 ? 'Showing **every cosmetic at once**. Press **Next** for a closer look.' : `Showing page **${state.page + 1}** of **${pages()}**.`}`,
                fields: [{ name: 'Selected Rarity Filters', value: labels.length ? labels.join(', ') : 'No rarity filters have been applied. Try adding some.' }],
                image: { ...sheet(), alt: `A grid of ${total} made-up cosmetics, grouped by rarity.` },
            },
            rows: state.done ? [] : [
                {
                    placeholder: 'Filter by rarity...',
                    options: rarities.map((r) => ({ value: r.id, label: `${r.label} (${r.count})`, swatch: r.from })),
                    values: state.picked,
                    change: (v) => { state.picked = v; state.page = -1; },
                },
                [
                    { label: 'Back', disabled: state.page < 0, press: () => { state.page--; } },
                    { label: 'Next', disabled: state.page >= pages() - 1, press: () => { state.page++; } },
                    { label: 'Stop', style: 'danger', press: () => { state.done = true; } },
                ],
            ],
        };
    };
};

const shopCommand = () => {
    const sections = [
        { name: 'Featured', items: [3, 34, 41, 108], prices: [2000, 1500, 1200, 800] },
        { name: 'Daily', items: [112, 131, 205, 214], prices: [800, 800, 500, 500] },
        { name: 'Harbor Nights', items: [12, 52, 60, 119], prices: [2000, 1500, 1500, 1200] },
    ];
    const state = reactive({ at: 0 });
    const cache = new Map<number, Sheet>();
    return (): Look => {
        const s = sections[state.at];
        if (!cache.has(state.at)) cache.set(state.at, drawSheet(s.items.map((i) => locker[i]), { title: s.name, note: `${s.items.length} items`, columns: 4, tile: 250, names: true, prices: s.prices }));
        return {
            embed: {
                title: 'Fortnite Item Shop',
                description: `Section **${state.at + 1}** of **${sections.length}**.`,
                image: { ...cache.get(state.at)!, alt: `${s.name}: ${s.items.map((i, k) => `${locker[i].name} for ${s.prices[k]} V-Bucks`).join(', ')}. All made up.` },
            },
            rows: [sections.map((x, i) => ({ label: x.name, style: i === state.at ? 'primary' as const : 'secondary' as const, press: () => { state.at = i; } }))],
        };
    };
};

const accountsCommand = () => {
    const state = reactive({ view: 'list' as 'list' | 'add' | 'one', isPrivate: false, done: false });
    return (): Look => {
        if (state.view === 'add') {
            return {
                embed: { title: 'Add an account', description: 'In Discord, Chai sends you to Epic’s own site to approve the link. Chai never sees your password.\n\nThis is a mock, so there’s nothing to sign in to.' },
                rows: [[{ label: 'Back', press: () => { state.view = 'list'; } }]],
            };
        }
        if (state.view === 'one') {
            return {
                embed: { title: `${ACCOUNT} (Primary Account)`, description: `This account is **${state.isPrivate ? 'private' : 'public'}**. ${state.isPrivate ? 'Only you can look at its locker.' : 'Other people in the server can look at its locker.'}` },
                rows: [[
                    { label: state.isPrivate ? 'Make Public' : 'Make Private', style: 'primary', press: () => { state.isPrivate = !state.isPrivate; } },
                    { label: 'Back', press: () => { state.view = 'list'; } },
                ]],
            };
        }
        return {
            embed: { title: 'Accounts for You', description: 'You have **1 account** total.', fields: [{ name: `${ACCOUNT} (Primary Account)`, value: '**Platform:** Epic' }] },
            rows: state.done ? [] : [[
                { label: 'Add an Account', press: () => { state.view = 'add'; } },
                { label: `${ACCOUNT} (Primary)`, press: () => { state.view = 'one'; } },
                { label: 'Stop', style: 'danger', press: () => { state.done = true; } },
            ]],
        };
    };
};

// One of each kind, starting from a different place in the locker.
const wear = (from: number) => [0, 3, 1, 2, 5].map((kind, i) => locker.findIndex((c, at) => at >= from + i * 41 && c.kind === kind));
const loadouts = [
    { name: 'Late Shift', items: wear(0) },
    { name: 'Beach Day', items: wear(38) },
    { name: 'Winter Break', items: wear(90) },
];
const loadoutsCommand = () => {
    const state = reactive({ at: 0 });
    const cache = new Map<number, Sheet>();
    return (): Look => {
        const l = loadouts[state.at];
        const items = l.items.map((i) => locker[i]);
        if (!cache.has(state.at)) cache.set(state.at, drawSheet(items, { title: l.name, note: `Loadout ${state.at + 1} of ${loadouts.length}`, columns: 5, tile: 210, names: true }));
        return {
            embed: {
                title: `Loadouts for ${ACCOUNT}`,
                fields: items.slice(0, 4).map((c) => ({ name: kindOf(c), value: c.name, inline: true })),
                image: { ...cache.get(state.at)!, alt: `The ${l.name} loadout: ${items.map((c) => c.name).join(', ')}.` },
            },
            rows: [[
                { label: 'Back', disabled: state.at === 0, press: () => { state.at--; } },
                { label: 'Next', disabled: state.at === loadouts.length - 1, press: () => { state.at++; } },
            ]],
        };
    };
};

const friendsCommand = () => {
    const state = reactive({ friends: ['mossy.exe', 'Tamber', 'late again', 'ptarmigan_', 'Ode'], removed: '' });
    return (): Look => ({
        embed: {
            title: `Friends for ${ACCOUNT}`,
            description: `${state.friends.length ? `**${state.friends.length} friends** in total.\n${state.friends.map((f) => `• ${f}`).join('\n')}` : 'No friends left. Your call.'}${state.removed ? `\n\nRemoved **${state.removed}**.` : ''}`,
        },
        rows: state.friends.length ? [state.friends.map((f) => ({ label: `Remove ${f}`, press: () => { state.friends = state.friends.filter((x) => x !== f); state.removed = f; } }))] : [],
    });
};

export const chai: MockBot = {
    name: 'Chai',
    icon,
    accent: '#997dff',
    server: 'Chai’s Server',
    channel: 'bot-commands',
    topic: 'A mock-up. Nothing here reaches Discord or Fortnite.',
    notes: 'Why I built it',
    channels: [
        { group: 'Information', items: [{ name: 'welcome' }, { name: 'announcements' }] },
        { group: 'Chai', items: [{ name: 'bot-commands' }, { name: 'item-shop' }, { name: 'locker-flex' }] },
        { group: 'Voice', items: [{ name: 'Squad', voice: ['Tamber', 'Ode'] }, { name: 'AFK', voice: [] }] },
    ],
    members: [
        { group: 'Bots', people: [{ name: 'Chai', icon, app: true }] },
        { group: 'Online', people: [{ name: 'Ode', color: '#c2566b' }, { name: 'Tamber', color: '#3f7fb5' }, { name: 'mossy.exe', color: '#5f8a43' }, { name: 'ptarmigan_', color: '#8a6bb0' }] },
    ],
    welcome: {
        title: 'Try Chai',
        text: 'Chai is my Discord bot for Fortnite. Your locker is every skin, pickaxe and emote you own. Link your account and Chai draws all of it as one picture you can send to your friends. It also checks the item shop and shows your friends list.\n\nThis is a pretend server with a pretend account. Start with </locker>, </shop view> or </friends>. Type / to see the rest.',
    },
    commands: [
        { name: 'locker', description: 'Get your Fortnite locker.', wait: 1100, run: lockerCommand },
        { name: 'shop view', description: 'Browse the Fortnite item shop.', wait: 800, run: shopCommand },
        { name: 'loadouts', description: 'View all your Fortnite loadouts.', wait: 800, run: loadoutsCommand },
        { name: 'accounts', description: 'View your accounts.', run: accountsCommand },
        { name: 'friends', description: 'View and manage Fortnite friends.', run: friendsCommand },
        {
            name: 'vbucks', description: 'Get your Fortnite vBucks balance.',
            run: () => () => ({ embed: { title: `${ACCOUNT} has 3,450 vBucks total`, description: '• **2,800**x Shared (Purchased)\n• **650**x Epic (Giveaway)', thumbnail: icon } }),
        },
        {
            name: 'gifts', description: 'Get a count of your Fortnite gift history.',
            run: () => () => ({ embed: { title: `${ACCOUNT} Gift History`, description: '**Sent**: 14\n**Received**: 9', fields: [{ name: 'Recently Sent To', value: 'Tamber, Ode', inline: true }, { name: 'Recently Received From', value: 'mossy.exe', inline: true }] } }),
        },
    ],
};
