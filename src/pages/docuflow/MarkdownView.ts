import { marked, type Token, type Tokens } from 'marked';
import { computed, defineComponent, h, type VNodeChild } from 'vue';
import { isPart } from './press';

// Renders Markdown as Vue elements. It never sets HTML, so typed tags show up
// as text, and links only work when they point to the web or an email address.

const safe = (href: string) => (/^(https?:|mailto:)/i.test(href.trim()) ? href.trim() : undefined);
const plain = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, n: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': '\'' })[n]!);
const all = (tokens?: Token[]): VNodeChild[] => (tokens ?? []).map(one);

function one(t: Token): VNodeChild {
    switch (t.type) {
        case 'space': case 'def': case 'checkbox': return null;
        case 'heading': return h(`h${Math.min(6, (t as Tokens.Heading).depth + 1)}`, { class: `level-${(t as Tokens.Heading).depth}` }, all(t.tokens));
        case 'paragraph': return isPart(t) ? h('code', { class: 'part' }, t.raw.trim()) : h('p', all(t.tokens));
        case 'strong': return h('strong', all(t.tokens));
        case 'em': return h('em', all(t.tokens));
        case 'del': return h('del', all(t.tokens));
        case 'codespan': return h('code', plain(t.text));
        case 'code': return h('pre', { tabindex: 0 }, h('code', t.text));
        case 'br': return h('br');
        case 'hr': return h('hr');
        case 'blockquote': return h('blockquote', all(t.tokens));
        case 'link': return h('a', { href: safe(t.href), rel: 'noopener noreferrer' }, all(t.tokens));
        case 'image': return h('em', `[picture: ${t.text || 'no description'}]`);
        case 'html': return h('code', { class: 'part' }, t.raw.trim());
        case 'list': return h(t.ordered ? 'ol' : 'ul', t.ordered && t.start ? { start: Number(t.start) } : null, (t as Tokens.List).items.map((item) => h('li', { class: { task: item.task } }, [
            item.task ? h('input', { type: 'checkbox', checked: item.checked, disabled: true, 'aria-label': item.checked ? 'Done' : 'Not done' }) : null,
            ...all(item.tokens),
        ])));
        case 'table': {
            const { header, rows } = t as Tokens.Table;
            return h('table', [h('thead', h('tr', header.map((c) => h('th', { scope: 'col' }, all(c.tokens))))), h('tbody', rows.map((r) => h('tr', r.map((c) => h('td', all(c.tokens))))))]);
        }
        default: return 'tokens' in t && t.tokens ? all(t.tokens) : plain((t as Tokens.Text).text ?? t.raw);
    }
}

export default defineComponent({
    name: 'MarkdownView',
    props: { source: { type: String, required: true } },
    setup(props) {
        const tokens = computed(() => marked.lexer(props.source));
        return () => h('div', { class: 'printed' }, all(tokens.value));
    },
});
