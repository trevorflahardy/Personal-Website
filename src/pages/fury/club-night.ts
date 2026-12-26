// The round visitors play. Commands, button labels and quoted replies come from
// the Fury-Bot source. The club and its players are made up.

export type RoundId = 'team' | 'scrim' | 'photo' | 'automod' | 'practice';
export type Team = 'RL2' | 'RL1';

export interface Command { text: string; right?: boolean; reply: string }
export interface Round { id: RoundId; problem: string; commands: Command[]; ends: string }

export const rounds: Round[] = [
    {
        id: 'team',
        problem: 'Two new players want to start a Rocket League team. They have nowhere to talk yet.',
        commands: [
            { text: '/practice start', reply: 'That only works from inside a team’s own channel, and they don’t have a team.' },
            { text: '/team create RL2', right: true, reply: '' },
            { text: '/infractions count', reply: 'Nobody has done anything wrong. They just got here.' },
        ],
        ends: 'RL2 has a private text chat and a voice channel. If someone deletes either one, I make it again.',
    },
    {
        id: 'scrim',
        problem: 'RL2 wants to play RL1 tomorrow at 3, two against two.',
        commands: [
            { text: '/scrim create', right: true, reply: 'Now the players have to say they’ll show up. RL2 asked, so RL2 votes first.' },
            { text: '/team sync', reply: 'That repairs channel permissions. It won’t find them a match.' },
            { text: '/team delete', reply: 'Let’s not. They were only created a minute ago.' },
        ],
        ends: 'Everyone is in, so it’s official. At 3 I open a chat for both teams, and I delete it five hours later.',
    },
    {
        id: 'photo',
        problem: 'Someone wants to post a photo. It’s a school server, so a moderator looks first.',
        commands: [
            { text: '/nick', reply: 'That changes a nickname. The photo is still waiting.' },
            { text: '/practice start', reply: 'Good energy, wrong problem.' },
            { text: '/attachment-request', right: true, reply: 'I checked it for nudity and sent it to the moderators. That’s you. What do you think?' },
        ],
        ends: '',
    },
    {
        id: 'automod',
        problem: 'AutoMod just blocked a message from an RL1 player. Has this happened before?',
        commands: [
            { text: '/infractions count', right: true, reply: '' },
            { text: '/infractions clear-all', reply: 'That wipes the count for the whole server. Then we’d never know.' },
            { text: '/team captains add', reply: 'Promoting them is certainly a choice. Maybe look at their record first.' },
        ],
        ends: 'That’s number three for this player. I keep the count, and a person decides what to do about it.',
    },
    {
        id: 'practice',
        problem: 'RL2 is sitting in their voice channel, ready to train for tomorrow.',
        commands: [
            { text: '/team create RL3', reply: 'They have a team already. They want to use it.' },
            { text: '/practice start', right: true, reply: 'The clock is running. I note when each player joins and leaves.' },
            { text: '/attachment-request', reply: 'No photos this time. They’re ready to play.' },
        ],
        ends: 'Practice is over once fewer than two people are left. The hours count toward the practice leaderboard.',
    },
];

export type Verdict = 'approve' | 'quiet' | 'deny';
export const verdicts: { id: Verdict; label: string; reply: string }[] = [
    { id: 'approve', label: 'Approve', reply: 'Posted, with the note they wrote. Excellent cats.' },
    { id: 'quiet', label: 'Approve Without Message', reply: 'Posted, without the note they wrote. The cats speak for themselves.' },
    { id: 'deny', label: 'Deny', reply: 'Denied. The real bot now asks you for a reason. I’d like to hear it too.' },
];

const base = `${import.meta.env.BASE_URL}fury/`;
export const catsUrl = `${base}cats.jpg`;

export const pages = [
    { id: 'scrim', command: '/scrim create', img: `${base}scrim_confirm.png`, w: 1282, h: 606, alt: 'Fury asks a team to confirm a scrim, showing one confirmed member and one more vote needed.', text: 'A scrim is only booked once enough players on both teams press Confirm.' },
    { id: 'team', command: '/team manage', img: `${base}team_manage.png`, w: 1066, h: 936, alt: 'The panel for team RL2, with its members, subs, captains and channels, and buttons to edit each.', text: 'Rosters, subs, captains and channels are all edited from one message.' },
    { id: 'photo', command: '/attachment-request', img: `${base}attachment_requests.png`, w: 956, h: 1186, alt: 'A request to post a photo of two orange cats, with Approve, Approve Without Message and Deny buttons.', text: 'The cats you judged came from this real request.' },
    { id: 'infractions', command: '/infractions manage', img: `${base}infractions_management.png`, w: 1270, h: 1272, alt: 'Infraction settings, with a notification channel, a counter, and lists of moderators who are exempt.', text: 'Fury counts what Discord’s AutoMod catches. Staff choose who is exempt.' },
];

export const about = { img: `${base}fury_about.png`, w: 1226, h: 660, alt: 'Fury’s about message. It serves 94 members across 4 servers, with 165 channels.' };
