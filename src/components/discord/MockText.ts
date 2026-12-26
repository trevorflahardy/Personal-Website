import { defineComponent, h, type VNode } from 'vue';

// Discord's text marks: **bold**, `code`, @mentions, #channels, </commands> and
// [timestamps]. Builds nodes, so typed text can never become HTML.
const marks = /(\*\*.+?\*\*|`.+?`|<\/[\w -]+>|<@[^>]+>|<#[^>]+>|<t:[^>]+>|\n)/g;

export default defineComponent({
    name: 'MockText',
    props: { text: { type: String, required: true } },
    emits: { command: (_name: string) => true },
    setup(props, { emit }) {
        const parse = (text: string): (VNode | string)[] => text.split(marks).filter(Boolean).map((part) => {
            if (part === '\n') return h('br');
            if (part.startsWith('**') && part.length > 4) return h('strong', parse(part.slice(2, -2)));
            if (part.startsWith('`') && part.length > 2) return h('code', part.slice(1, -1));
            if (part.startsWith('</')) {
                const name = part.slice(2, -1);
                return h('button', { type: 'button', class: 'mark command', onClick: () => emit('command', name) }, `/${name}`);
            }
            if (part.startsWith('<@')) return h('span', { class: 'mark' }, `@${part.slice(2, -1)}`);
            if (part.startsWith('<#')) return h('span', { class: 'mark' }, `#${part.slice(2, -1)}`);
            if (part.startsWith('<t:')) return h('span', { class: 'when' }, part.slice(3, -1));
            return part;
        });
        return () => h('span', { class: 'mock-text' }, parse(props.text));
    },
});
