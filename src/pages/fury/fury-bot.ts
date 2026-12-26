import { reactive } from 'vue';
import type { CommandContext, Look, MockBot } from '@/components/discord/types';
import { icon } from './info';

// Commands, labels and message wording follow github.com/trevorflahardy/Fury-Bot.
// The server, teams and players are made up, and nothing here reaches Discord.

const base = `${import.meta.env.BASE_URL}fury/`;
const list = (names: string[]) => names.map((x) => `<@${x}>`).join(', ');

interface Team { id: number; name: string; members: string[]; subs: string[]; captains: string[] }
const server = reactive({
    teams: [
        { id: 276, name: 'Rocket B', members: ['You', 'Jun'], subs: [], captains: ['Jun'] },
        { id: 275, name: 'Rocket A', members: ['Nico', 'Priya'], subs: ['Sam'], captains: ['Nico'] },
    ] as Team[],
    counter: true,
    dms: false,
    infractions: { Nico: 3, Priya: 0, Jun: 1, Sam: 0 } as Record<string, number>,
});

const teamPanel = (team: Team, isNew = false) => {
    const state = reactive({ view: 'home' as 'home' | 'members' | 'captains' | 'delete' | 'gone' | 'stopped' });
    const pool = ['You', 'Jun', 'Nico', 'Priya', 'Sam'];
    const toggle = (group: string[], who: string) => { const i = group.indexOf(who); if (i < 0) group.push(who); else group.splice(i, 1); };
    const back = { label: 'Back', press: () => { state.view = 'home'; } };
    return (): Look => {
        if (state.view === 'gone') return { content: `**${team.name}** and its channels have been deleted.` };
        const embed = {
            title: team.name,
            description: isNew ? 'Team has no description. Its private channels are ready.' : 'Team has no description.',
            fields: [
                { name: 'Members', value: list(team.members) || 'Team has no members.' },
                { name: 'Subs', value: list(team.subs) || 'Team has no dedicated subs.' },
                { name: 'Captains', value: list(team.captains) || 'Team has no captains.' },
                { name: 'Channels', value: '<#team-chat>, <#Voice Chat>' },
            ],
            footer: `Team ID: ${team.id}`,
        };
        if (state.view === 'members') return { embed, rows: [pool.map((p) => ({ label: `${team.members.includes(p) ? 'Remove' : 'Add'} ${p}`, press: () => toggle(team.members, p) })), [back]] };
        if (state.view === 'captains') return { embed, rows: [team.members.map((p) => ({ label: `${team.captains.includes(p) ? 'Demote' : 'Promote'} ${p}`, press: () => toggle(team.captains, p) })), [back]] };
        if (state.view === 'delete') {
            return { embed: { title: `Delete ${team.name}?`, description: 'This removes the team and its channels.' }, rows: [[{ label: 'Delete Team', style: 'danger', press: () => { server.teams = server.teams.filter((t) => t.id !== team.id); state.view = 'gone'; } }, back]] };
        }
        return {
            embed,
            rows: state.view === 'stopped' ? [] : [[
                { label: 'Members', press: () => { state.view = 'members'; } },
                { label: 'Captains', press: () => { state.view = 'captains'; } },
                { label: 'Delete Team', style: 'danger', press: () => { state.view = 'delete'; } },
                { label: 'Stop', style: 'danger', press: () => { state.view = 'stopped'; } },
            ]],
        };
    };
};

const createTeam = (value: string) => {
    const team: Team = { id: Math.max(276, ...server.teams.map((t) => t.id)) + 1, name: value.slice(0, 32), members: [], subs: [], captains: [] };
    server.teams.push(team);
    return teamPanel(server.teams[server.teams.length - 1], true);
};
const manageTeam = (value: string) => {
    const team = server.teams.find((t) => t.name.toLowerCase() === value.toLowerCase());
    return team ? teamPanel(team) : () => ({ content: 'That team doesn’t exist. Try </team create> first.', ephemeral: true });
};

const createScrim = (_: string, { say }: CommandContext) => {
    const home = reactive({ votes: ['Jun'] });
    const away = reactive({ votes: [] as string[], asked: false });
    const when = '<t:tomorrow at 3:00 PM>';
    const askAway = () => {
        if (away.asked) return;
        away.asked = true;
        const mine = (who: string) => ({ label: `Confirm as ${who}`, style: 'success' as const, disabled: away.votes.includes(who), press: () => { away.votes.push(who); } });
        say(() => ({
            content: '<@Rocket A>',
            embed: away.votes.length < 2
                ? { title: 'Scrim Incoming!', description: `Team **Rocket B** would like to scrim your team on ${when}.`, fields: [{ name: 'Vote(s) Needed', value: `**${2 - away.votes.length} vote(s) are needed** for this team to confirm the scrim.` }] }
                : { title: 'Scrim Scheduled', description: `Your scrim against **Rocket B** has been confirmed for ${when}.` },
            rows: away.votes.length < 2 ? [[mine('Nico'), mine('Priya')]] : [],
        }));
    };
    return (): Look => {
        const ready = home.votes.length === 2;
        const done = away.votes.length === 2;
        if (done) {
            return { embed: { title: 'Scrim Scheduled', description: `A scrim on ${when} **against Rocket A** has been fully scheduled.`, fields: [
                { name: 'How do I Scrim?', value: 'When it’s time, Fury creates a chat for both teams. **Rocket B** makes the private match and **Rocket A** joins it. The chat is deleted after 5 hours.' },
                { name: 'Confirmed Teammates', value: list(home.votes), inline: true }, { name: 'Confirmed Opposing Members', value: list(away.votes), inline: true },
            ] } };
        }
        if (ready) return { embed: { title: 'Waiting Rocket A Confirmation!', description: `This team has confirmed the scrim, now it’s time for **Rocket A** to do the same. I’m waiting for **${2 - away.votes.length} vote(s) from the opposing team**.`, fields: [{ name: 'Scrim Date and Time', value: when }] } };
        return {
            content: '<@Rocket B>', mentions: true,
            embed: { title: 'Confirm The Scrim', description: `Use the "Confirm" button below to confirm you want to participate in the scrim scheduled for ${when}, **playing against Rocket A**.`, fields: [
                { name: 'Confirmed Members', value: list(home.votes) || 'No confirmed members on this team.' },
                { name: 'Vote(s) Needed', value: `**${2 - home.votes.length} vote(s) are needed** for this team to confirm the scrim.` },
            ] },
            rows: [[
                { label: 'Confirm', style: 'success', press: () => { home.votes.push('You'); askAway(); } },
                { label: 'Remove Confirmation', disabled: !home.votes.includes('You'), press: () => { home.votes = home.votes.filter((v) => v !== 'You'); } },
            ]],
        };
    };
};

const cats = { src: `${base}cats.jpg`, width: 440, height: 586, alt: 'Two orange cats asleep on a cat tree.' };
const requestPhoto = (value: string, { say }: CommandContext) => {
    const note = value || 'Pls approve I want to share my cats';
    const state = reactive({ verdict: '' });
    const decide = (verdict: string, withNote: boolean) => {
        state.verdict = verdict;
        if (verdict !== 'Denied') say(() => ({ content: `<@You>${withNote ? `: ${note}` : ''}`, embed: { title: 'Posted for You', image: cats } }), 600);
        else say(() => ({ content: '<@You> A moderator denied your image.' }), 600);
    };
    say(() => ({
        content: '<@Moderators>', mentions: true,
        embed: { title: 'Image requested by You', fields: [{ name: 'Channel to Send in', value: '<#bot-commands>' }, { name: 'Additional Message', value: note }], image: cats, footer: state.verdict && `${state.verdict} by You` },
        rows: state.verdict ? [] : [[
            { label: 'Approve', style: 'success', press: () => decide('Approved', true) },
            { label: 'Approve Without Message', press: () => decide('Approved', false) },
            { label: 'Deny', style: 'danger', press: () => decide('Denied', false) },
        ]],
    }), 1300);
    return (): Look => ({ content: 'Your photo went to the moderators. That’s you too, so have a look below.', ephemeral: true });
};

const manageInfractions = () => {
    const state = reactive({ mods: ['You'], done: false });
    return (): Look => ({
        ephemeral: true,
        embed: {
            title: 'Infraction Settings',
            description: 'Use the buttons below to manage the infraction settings for the server. These settings dictate some of the behavior of the infraction system.',
            fields: [
                { name: 'Infraction Notification Channel', value: 'The channel that infraction notifications go to.\n**Assigned as**: <#infractions>' },
                { name: 'No DMs Open', value: `No DMs open setting is **${server.dms ? 'enabled' : 'disabled'}**.` },
                { name: 'Infraction Counter', value: `The infraction counter keeps track of the number of infractions a user has. This is **${server.counter ? 'enabled' : 'disabled'}**.` },
                { name: 'Moderators', value: `The users that are not affected by the infraction system.\n${list(state.mods) || 'None'}` },
            ],
        },
        rows: state.done ? [] : [
            [{ label: 'Toggle No DMs Open', style: 'primary', press: () => { server.dms = !server.dms; } }, { label: 'Toggle Infraction Counter', style: 'primary', press: () => { server.counter = !server.counter; } }],
            [{ label: 'Add Moderator', style: 'success', disabled: state.mods.includes('Jun'), press: () => { state.mods.push('Jun'); } }, { label: 'Remove Moderator', style: 'danger', disabled: state.mods.length < 2, press: () => { state.mods.pop(); } }, { label: 'Stop', style: 'danger', press: () => { state.done = true; } }],
        ],
    });
};

const startPractice = () => {
    const state = reactive({ here: ['You', 'Jun'], minutes: 0 });
    return (): Look => (state.here.length > 1
        ? {
            embed: { title: 'Rocket B Practice Started', description: 'Fury logs when each teammate joins and leaves the voice channel. Practice ends once fewer than two people are left.', fields: [{ name: 'In Voice', value: list(state.here) }, { name: 'Time So Far', value: `**${state.minutes} minutes**` }] },
            rows: [[{ label: 'Skip 30 Minutes', press: () => { state.minutes += 30; } }, { label: 'Leave Voice', style: 'danger', press: () => { state.here = ['Jun']; } }]],
        }
        : { embed: { title: 'Rocket B Practice Ended.', description: 'This practice started by <@You> has come to an end.', fields: [{ name: 'Attended Members', value: `2 members attended this practice session.\n<@You>: ${state.minutes} minutes\n<@Jun>: ${state.minutes} minutes` }] } });
};

export const fury: MockBot = {
    name: 'Fury',
    icon,
    accent: '#73dafa',
    server: 'Esports Club',
    channel: 'bot-commands',
    topic: 'A mock-up. Nothing here reaches Discord.',
    notes: 'Why I built it',
    channels: [
        { group: 'Club', items: [{ name: 'announcements' }, { name: 'general' }, { name: 'bot-commands' }] },
        { group: 'Rocket A', items: [{ name: 'team-chat' }, { name: 'Voice Chat', voice: [] }] },
        { group: 'Rocket B', items: [{ name: 'team-chat' }, { name: 'Voice Chat', voice: ['Jun'] }] },
        { group: 'Staff', items: [{ name: 'infractions' }, { name: 'image-requests' }] },
    ],
    members: [
        { group: 'Bots', people: [{ name: 'Fury', icon, app: true }] },
        { group: 'Rocket A', people: [{ name: 'Nico', color: '#c2566b' }, { name: 'Priya', color: '#8a6bb0' }] },
        { group: 'Rocket B', people: [{ name: 'Jun', color: '#3f7fb5' }] },
        { group: 'Online', people: [{ name: 'Sam', color: '#5f8a43' }] },
    ],
    welcome: {
        title: 'Try Fury',
        text: 'Fury is the Discord bot I built to run my school’s esports club. It sets up teams, books practice matches between them (players call those scrims), and helps staff keep the server safe.\n\nThis is a pretend club, and you’re both a player and a moderator. Try booking a match with </scrim create> or asking to post a picture with </attachment-request>. Type / to see the rest.',
    },
    commands: [
        { name: 'team create', description: 'Create a team.', option: { name: 'name', description: 'The name of the team.', required: true }, wait: 900, run: createTeam },
        { name: 'team manage', description: 'Manage a team. Assign members, subs, captains, scrims, etc.', option: { name: 'team', description: 'The team to manage.', required: true, get choices() { return server.teams.map((t) => t.name); } }, run: manageTeam },
        { name: 'scrim create', description: 'Create a scrim.', wait: 800, run: createScrim },
        { name: 'attachment-request', description: 'Request to have an attachment uploaded for you.', option: { name: 'message', description: 'An optional message to send with the upload.' }, wait: 900, run: requestPhoto },
        { name: 'practice start', description: 'Start a practice for your team.', run: startPractice },
        { name: 'infractions manage', description: 'Manage infraction settings.', run: manageInfractions },
        {
            name: 'infractions count', description: 'Count the amount of infractions a member has.',
            option: { name: 'member', description: 'The member to count infractions for.', required: true, choices: ['Nico', 'Priya', 'Jun', 'Sam'] },
            run: (value) => () => {
                if (!server.counter) return { content: 'Infraction counter is disabled. Enable it in the settings to use this command.', ephemeral: true };
                return { content: value in server.infractions ? `<@${value}> has **${server.infractions[value]} total infractions**.` : 'I can’t find that member.', ephemeral: true };
            },
        },
    ],
};
