import type { StageId } from './regex-engine';

export const examples = [
    { label: 'Ends in abb', pattern: '(a|b)*abb', text: 'babb' },
    { label: 'Binary, divisible by 3', pattern: '(0|1(01*0)*1)*', text: '1001' },
    { label: 'Color or colour', pattern: 'colou?r', text: 'colour' },
    { label: 'A decimal', pattern: '[0-9]+(\\.[0-9]+)?', text: '3.14' },
];

export const stages: { id: StageId; label: string }[] = [
    { id: 'nfa', label: 'NFA' },
    { id: 'dfa', label: 'DFA' },
    { id: 'min', label: 'Smallest DFA' },
];

export const links = {
    repo: 'https://github.com/trevorflahardy/RegViz',
    web: 'https://trevorflahardy.github.io/RegViz/',
    release: 'https://github.com/trevorflahardy/RegViz/releases',
    papers: 'https://github.com/trevorflahardy/RegViz/tree/master/papers',
    hung: 'https://github.com/hunglongtrangithub',
};
