// The starter files. Status lines follow the goals in the project's README.
export const files = [
    {
        id: 'home', name: 'home.mdx', text: `# Docuflow

It turns a folder of Markdown into a docs site. **You’re editing its front page.** Type here and watch the page set itself.

> Click any piece of the page to find the line that made it.

## How it works

1. Drop some \`.mdx\` files in a folder.
2. Each one becomes a page with a place in the sidebar.
3. The browser does the parsing, so there’s no waiting on a build.

\`\`\`
git clone https://github.com/trevorflahardy/docuflow
cd docuflow
npm install && npm run dev
\`\`\`
`,
    },
    {
        id: 'status', name: 'status.mdx', text: `# How far it got

I started Docuflow in July 2024 and stopped that September. **It isn’t finished**, and the README says so too.

- [x] Markdown and MDX pages
- [x] A sidebar built from your folders
- [x] One accent colour for the whole site
- [ ] Links in the header, half done
- [ ] Your own pages outside the docs
- [ ] A command that builds your site

> That last one matters most. There’s no \`docuflow\` to install yet, so for now you clone the project and run it.

What’s there is written in React, with *MDX* and Tailwind.

## What I wanted next

My own Markdown parser, with variables, LaTeX and code that runs on the page.
`,
    },
    {
        id: 'try', name: 'try-this.mdx', text: `# Every kind of block

Words can be **bold**, *slanted*, ~~wrong~~ or \`code\`.

## Lists

- Things in a row
- One more thing
  - Something underneath

| Type | Get |
| --- | --- |
| \`# Title\` | A heading |
| \`> Words\` | A quote |

---

\`\`\`js
const page = markdown.map(settle);
\`\`\`

<Button>MDX parts look like this</Button>
`,
    },
];

// The first one is the accent in the real project's config file.
export const accents = [
    { name: 'Vermilion', value: '#ff1e00' },
    { name: 'Marigold', value: '#ffab00' },
    { name: 'Fern', value: '#3dbb6c' },
    { name: 'Sky', value: '#58a6ff' },
    { name: 'Ink blue', value: '#1f2f8f' },
];

export const repo = 'https://github.com/trevorflahardy/docuflow';
