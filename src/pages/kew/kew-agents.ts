export type AgentId = 'developer' | 'debugger' | 'tester' | 'security' | 'docs-writer' | 'doc-audit' | 'error-finder' | 'watcher';
export type Tool = 'read_file' | 'list_dir' | 'grep' | 'write_file';

export interface Agent { id: AgentId; color: string; job: string; triggers: string[]; steps: Tool[] }

// Names, jobs and trigger words come from kew's source (src/mcp/server.rs and
// src/agents/builtin). Order matters: the first match wins. `steps` is only
// what the cartoon acts out.
export const agents: Agent[] = [
    { id: 'doc-audit', color: '#ff8a3d', job: 'Finds what the docs are missing.', triggers: ['doc audit', 'documentation gap', 'documentation quality', 'missing docs', 'audit doc'], steps: ['list_dir', 'read_file', 'grep'] },
    { id: 'error-finder', color: '#ff4f58', job: 'Tries to break things before they break.', triggers: ['find error', 'potential bug', 'what could go wrong', 'pre-emptive', 'review for bug', 'find bug'], steps: ['read_file', 'grep', 'read_file'] },
    { id: 'security', color: '#3f6bff', job: 'Looks for holes someone could use.', triggers: ['security', 'vulnerabilit', 'exploit', 'injection', 'auth bypass', 'cve'], steps: ['grep', 'read_file', 'grep', 'read_file'] },
    { id: 'debugger', color: '#17b890', job: 'Works back to the root cause.', triggers: ['debug', 'broken', 'not working', 'crash', 'root cause', 'diagnose', 'fix the bug', 'why is'], steps: ['read_file', 'grep', 'read_file', 'write_file'] },
    { id: 'tester', color: '#a5d930', job: 'Writes the tests.', triggers: ['write test', 'add test', 'unit test', 'test coverage', 'test suite', 'write specs'], steps: ['read_file', 'write_file', 'write_file'] },
    { id: 'docs-writer', color: '#ffc928', job: 'Explains the code in plain words.', triggers: ['document', 'write docs', 'add docs', 'explain this', 'write readme'], steps: ['list_dir', 'read_file', 'write_file'] },
    { id: 'watcher', color: '#39c6e8', job: 'Keeps track and reports back.', triggers: ['watch', 'track progress', 'summarize progress', 'what\'s happening', 'status report', 'observe'], steps: ['list_dir', 'read_file'] },
    { id: 'developer', color: '#ff7ad1', job: 'Writes the code.', triggers: ['implement', 'build this', 'write code', 'add feature', 'refactor', 'create a function', 'create a struct', 'create a class'], steps: ['read_file', 'grep', 'write_file', 'read_file', 'write_file'] },
];
export const agentById = (id: AgentId) => agents.find((a) => a.id === id)!;

export const detectAgent = (prompt: string): AgentId | null => {
    const p = prompt.toLowerCase().replace(/’/g, '\'');
    return agents.find((a) => a.triggers.some((t) => p.includes(t)))?.id ?? null;
};

export const MAX_TASKS = 8;

// A stand-in for the planning Claude does: break the request at commas,
// full stops and "and". A piece no agent recognises joins the one before it.
export function splitRequest(request: string): { text: string; agent: AgentId | null }[] {
    const pieces = request.split(/[,.;\n]+(?:\s*and\s+)?|\s+and\s+|\s+then\s+/i).map((s) => s.trim()).filter(Boolean);
    const tasks: { text: string; agent: AgentId | null }[] = [];
    for (const text of pieces) {
        const agent = detectAgent(text);
        const last = tasks[tasks.length - 1];
        if (!agent && last) last.text += `, ${text}`;
        else if (agent && last && !last.agent) { last.text += `, ${text}`; last.agent = agent; } else tasks.push({ text, agent });
    }
    return tasks.slice(0, MAX_TASKS);
}

export const requests = [
    { label: 'Add a feature', text: 'Implement rate limiting, do a security review and write tests' },
    { label: 'Chase a bug', text: 'Debug the crash on startup, find bugs nearby and document the fix' },
    { label: 'Too much at once', text: 'Refactor the parser, refactor the lexer, write tests for both, check security, document the API and summarize progress' },
];
