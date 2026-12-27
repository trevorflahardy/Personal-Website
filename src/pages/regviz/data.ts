// The five parts of the email check, in reading order. `pattern` is what a
// programmer would write for each one.
export const emailParts = [
    { name: 'Your name', pattern: '[\\w.+-]+' },
    { name: 'The @', pattern: '@' },
    { name: 'The site', pattern: '[\\w-]+' },
    { name: 'The dot', pattern: '\\.' },
    { name: 'The ending', pattern: '[\\w.-]+' },
];
export const emailPattern = emailParts.map((p) => p.pattern).join('');

/** What to tell someone whose text ended on each part, starting with nothing typed. */
export const emailProblems = [
    'Type something first.',
    'It’s missing an @.',
    'Something has to come after the @.',
    'It’s missing a dot, like the one in .com.',
    'Something has to come after the dot.',
];

export const examples = [
    { label: 'Color or colour', pattern: 'colou?r', text: 'colour', note: 'The ? means the u can be there or not.' },
    { label: 'A phone number', pattern: '\\d\\d\\d-\\d\\d\\d\\d', text: '555-0142', note: 'Each \\d is one digit.' },
    { label: 'A price', pattern: '\\$\\d+(\\.\\d\\d)?', text: '$12.50', note: 'The + means one digit or more. The cents are optional.' },
    { label: 'Someone laughing', pattern: '(ha)+!?', text: 'hahaha!', note: 'The + repeats everything in the brackets.' },
    { label: 'Multiples of 3, in binary', pattern: '(0|1(01*0)*1)*', text: '1001', note: '1001 is nine. It does division without ever doing math. This one still gets me.' },
];

export const links = {
    web: 'https://trevorflahardy.github.io/RegViz/',
    repo: 'https://github.com/trevorflahardy/RegViz',
    hung: 'https://github.com/hunglongtrangithub',
};
