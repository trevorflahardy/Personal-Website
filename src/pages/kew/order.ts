// Kew's built-in agents and the words that call for them, from its README.
export interface Agent { id: string; does: string; words: string[] }

export const agents: Agent[] = [
    { id: 'developer', does: 'writes the code', words: ['implement', 'build this', 'write code', 'add feature', 'refactor'] },
    { id: 'debugger', does: 'finds the cause', words: ['debug', 'broken', 'not working', 'crash', 'root cause', 'diagnose'] },
    { id: 'security', does: 'looks for holes', words: ['security', 'vulnerability', 'exploit', 'injection', 'auth bypass', 'cve'] },
    { id: 'tester', does: 'writes the tests', words: ['write test', 'add test', 'unit test', 'test coverage', 'test suite'] },
    { id: 'docs-writer', does: 'writes the docs', words: ['document', 'write docs', 'add docs', 'explain this', 'write readme'] },
    { id: 'doc-audit', does: 'finds missing docs', words: ['doc audit', 'documentation gap', 'missing docs', 'audit doc'] },
    { id: 'error-finder', does: 'tries to break it', words: ['find error', 'potential bug', 'what could go wrong', 'review for bug'] },
];

export const examples = [
    { label: 'Build something', text: 'Implement rate limiting, check the security and add tests' },
    { label: 'Fix something', text: 'Login is broken. Debug it, then add a test for it' },
    { label: 'Explain something', text: 'Document this project and tell me about missing docs' },
];

/** The agents a request calls for. */
export const staff = (request: string) => {
    const text = request.toLowerCase();
    return agents.filter((agent) => agent.words.some((word) => text.includes(word) || text.includes(word.replace(' ', ' a '))));
};
