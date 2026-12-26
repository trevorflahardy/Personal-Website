// Compiles and runs MDX in the browser with the same two pieces Docuflow uses,
// MDX and React. Loaded only when the page is open.
import { evaluate } from '@mdx-js/mdx';
import { Component, createElement as h, useState, type ReactNode } from 'react';
import * as runtime from 'react/jsx-runtime';
import { createRoot } from 'react-dom/client';

// What a docs author would import. Here they're always at hand.
const components = {
    Chart: ({ children }: { children?: ReactNode }) => h('div', { className: 'mdx-chart' }, children),
    Bar: ({ size = 1 }: { size?: number }) => h('span', { className: 'mdx-bar', style: { height: `${Math.min(100, Math.max(4, Number(size) || 0))}%` } }, h('b', null, String(size))),
    Counter: ({ start = 0 }: { start?: number }) => {
        const [count, setCount] = useState(start);
        return h('button', { type: 'button', className: 'mdx-counter', onClick: () => setCount((n) => n + 1) }, `Pressed ${count} times`);
    },
};

class Guard extends Component<{ children: ReactNode; fail: (message: string) => void }, { broken: boolean }> {
    state = { broken: false };
    static getDerivedStateFromError() { return { broken: true }; }
    componentDidCatch(error: Error) { this.props.fail(error.message); }
    render() { return this.state.broken ? null : this.props.children; }
}

/** Draws MDX into an element. Broken code leaves the last good version up. */
export function mount(element: HTMLElement, fail: (message: string) => void) {
    const root = createRoot(element, { onCaughtError: () => {} });
    let turn = 0;
    return {
        async draw(source: string) {
            const mine = ++turn;
            try {
                const { default: Content } = await evaluate(source, { ...runtime });
                if (mine !== turn) return;
                fail('');
                root.render(h(Guard, { key: mine, fail, children: h(Content, { components }) }));
            } catch (error) {
                if (mine === turn) fail(error instanceof Error ? error.message : String(error));
            }
        },
        stop: () => { turn++; root.unmount(); },
    };
}
