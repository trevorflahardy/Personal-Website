// Kew's built-in agents and the words that call for them, from its README.
export interface Agent { id: string; does: string; words: string[]; script: Line[] }
/** A tool call, code written, something found, or plain talk. */
export type Line = ['tool' | 'code' | 'find' | 'say', string];

export const agents: Agent[] = [
    { id: 'developer', does: 'writes the code', words: ['implement', 'build this', 'write code', 'add feature', 'refactor'], script: [['tool', 'list_dir src'], ['tool', 'read_file src/main.rs'], ['tool', 'grep "TODO" src/'], ['tool', 'write_file src/main.rs'], ['tool', 'read_file src/main.rs'], ['say', 'Written, and read back to check.']] },
    { id: 'debugger', does: 'finds the cause', words: ['debug', 'broken', 'not working', 'crash', 'root cause', 'diagnose'], script: [['tool', 'grep "error" src/'], ['tool', 'read_file src/main.rs'], ['tool', 'read_file src/config.rs'], ['find', 'Found where it goes wrong.'], ['say', 'Here’s the line, and why.']] },
    { id: 'security', does: 'looks for holes', words: ['security', 'vulnerability', 'exploit', 'injection', 'auth bypass', 'cve'], script: [['tool', 'grep "password" src/'], ['tool', 'read_file src/auth.rs'], ['tool', 'read_file src/api/router.rs'], ['find', 'Two things worth a look.'], ['say', 'Both are in the report.']] },
    { id: 'tester', does: 'writes the tests', words: ['write test', 'add test', 'unit test', 'test coverage', 'test suite'], script: [['tool', 'list_dir tests'], ['tool', 'read_file src/main.rs'], ['tool', 'write_file tests/main.rs'], ['say', 'Tests for the usual path and the odd ones.']] },
    { id: 'docs-writer', does: 'writes the docs', words: ['document', 'write docs', 'add docs', 'explain this', 'write readme'], script: [['tool', 'list_dir .'], ['tool', 'read_file src/main.rs'], ['tool', 'read_file src/cli.rs'], ['tool', 'write_file README.md'], ['say', 'Wrote how to install it and what each command does.']] },
    { id: 'doc-audit', does: 'finds missing docs', words: ['doc audit', 'documentation gap', 'missing docs', 'audit doc'], script: [['tool', 'list_dir docs'], ['tool', 'grep "pub fn" src/'], ['tool', 'read_file docs/api.md'], ['find', 'Three commands aren’t written up anywhere.'], ['say', 'Listed them with where they live.']] },
    { id: 'error-finder', does: 'tries to break it', words: ['find error', 'potential bug', 'what could go wrong', 'review for bug'], script: [['tool', 'list_dir src'], ['tool', 'grep "unwrap()" src/'], ['tool', 'read_file src/config.rs'], ['find', 'An empty config file crashes it.'], ['say', 'That’s the worst one I found.']] },
];

interface Example { label: string; text: string; answer: string; scripts: Record<string, Line[]> }
export const examples: Example[] = [
    {
        label: 'Build something',
        text: 'Implement rate limiting, check the security and add tests',
        answer: 'Rate limiting is in, it can’t be fooled by a fake header, and it has tests.',
        scripts: {
            developer: [['tool', 'list_dir src/api'], ['tool', 'read_file src/api/router.rs'], ['tool', 'write_file src/api/limit.rs'], ['code', '+ pub struct RateLimiter {'], ['code', '+     hits: HashMap<IpAddr, Window>,'], ['code', '+ }'], ['say', 'Added one file and changed one.']],
            security: [['tool', 'grep "forwarded" src/'], ['tool', 'read_file src/api/client.rs'], ['find', 'The limit trusts a header anyone can fake.'], ['say', 'Use the socket address instead.']],
            tester: [['tool', 'read_file src/api/router.rs'], ['tool', 'write_file tests/limit.rs'], ['code', '+ fn blocks_the_one_after_the_last()'], ['say', 'Covers the request that goes one over.']],
        },
    },
    {
        label: 'Fix something',
        text: 'Login is broken. Debug it, then add a test for it',
        answer: 'Login works again. Sessions were ending an hour early.',
        scripts: {
            debugger: [['tool', 'grep "session" src/'], ['tool', 'read_file src/auth/session.rs'], ['tool', 'read_file src/clock.rs'], ['find', 'The expiry mixes local time and UTC.'], ['say', 'Everyone gets logged out an hour early.']],
            tester: [['tool', 'read_file src/auth/session.rs'], ['tool', 'write_file tests/session.rs'], ['code', '+ fn session_lasts_the_full_day()'], ['say', 'Fails before the fix, which is what I want.']],
        },
    },
    {
        label: 'Explain something',
        text: 'Document this project and tell me about missing docs',
        answer: 'There’s a README now. Three commands still need a page.',
        scripts: {},
    },
];

/** The agents a request calls for. */
export const staff = (request: string) => {
    const text = request.toLowerCase();
    return agents.filter((agent) => agent.words.some((word) => text.includes(word) || text.includes(word.replace(' ', ' a '))));
};
