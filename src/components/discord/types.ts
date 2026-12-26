// A pretend Discord. Bots describe what a message looks like right now, and the
// message redraws when the state behind it changes, like an edited message.

export interface MockButton {
    label: string;
    style?: 'primary' | 'secondary' | 'success' | 'danger';
    href?: string;
    disabled?: boolean;
    press?: () => void;
}
export interface MockSelect {
    placeholder: string;
    options: { value: string; label: string; swatch?: string }[];
    values: string[];
    change: (values: string[]) => void;
}
export interface MockEmbed {
    author?: { name: string; icon: string };
    title?: string;
    description?: string;
    fields?: { name: string; value: string; inline?: boolean }[];
    thumbnail?: string;
    image?: { src: string; width: number; height: number; alt: string };
    footer?: string;
}
export interface Look {
    content?: string;
    embed?: MockEmbed;
    rows?: (MockButton[] | MockSelect)[];
    /** Only the person who ran the command can see it. */
    ephemeral?: boolean;
    /** The message mentions the visitor, so Discord tints it. */
    mentions?: boolean;
}

export interface MockAuthor { name: string; icon?: string; color?: string; app?: boolean }
export interface MockMessage {
    id: number;
    author: MockAuthor;
    time: string;
    /** The command that caused it, without the slash. */
    used?: string;
    thinking: boolean;
    look: () => Look;
}

export interface CommandContext {
    /** Posts another message from the bot. */
    say: (look: () => Look, delay?: number) => void;
}
export interface MockCommand {
    name: string;
    description: string;
    option?: { name: string; description: string; required?: boolean; choices?: string[] };
    /** How long the bot "thinks", in milliseconds. */
    wait?: number;
    run: (value: string, ctx: CommandContext) => () => Look;
}

export interface MockBot {
    name: string;
    icon: string;
    /** Embed stripe, also used for the bot's name. */
    accent: string;
    server: string;
    channel: string;
    topic: string;
    /** Label of the link down to the story below the mock. */
    notes: string;
    channels: { group: string; items: { name: string; voice?: string[] }[] }[];
    members: { group: string; people: MockAuthor[] }[];
    welcome: { title: string; text: string };
    commands: MockCommand[];
}
