import fs from 'node:fs';
import path from 'node:path';
import type { Catalog } from '../types';

export const AGENTS_START = '<!-- var-ui-agents:start -->';
export const AGENTS_END = '<!-- var-ui-agents:end -->';

export const DOCS_URL = 'https://var-ui.dev';
export const PRINCIPLES_GUIDE_ID = 'principles';

/** Coding-agent setups `var-ui init --agent` can write for. */
export const AGENT_TARGETS = ['claude', 'cursor', 'codex'] as const;
export type AgentTarget = (typeof AGENT_TARGETS)[number];

/** The instruction file each agent reads, relative to the project root. */
export const AGENT_FILES: Record<AgentTarget, string> = {
  claude: 'CLAUDE.md',
  cursor: '.cursor/rules/var-ui.mdc',
  codex: 'AGENTS.md',
};

// Cursor needs frontmatter on a rule file to apply it to every request.
const CURSOR_FRONTMATTER = [
  '---',
  'description: How to write UI with Var UI components and design tokens',
  'alwaysApply: true',
  '---',
  '',
].join('\n');

/**
 * The bullet list under `## Rules` on the Principles page, so the agent files
 * quote the page instead of keeping their own copy. Empty when the catalog has
 * no Principles guide.
 */
export function principlesRules(catalog: Catalog): string {
  const guide = catalog.guides.find((record) => record.id === PRINCIPLES_GUIDE_ID);
  if (!guide) {
    return '';
  }
  const lines = guide.markdown.split('\n');
  const start = lines.findIndex((line) => /^##\s+Rules\s*$/.test(line));
  if (start === -1) {
    return '';
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,2}\s/.test(line));
  return (end === -1 ? rest : rest.slice(0, end))
    .filter((line) => line.startsWith('- '))
    .join('\n');
}

export function renderAgentsBlock(catalog: Catalog): string {
  const bullets = catalog.components
    .map((record) => `- ${record.name} (\`${record.slug}\`) — ${record.description}`)
    .join('\n');
  const rules = principlesRules(catalog);
  return [
    AGENTS_START,
    '# Var UI',
    '',
    'Prefer `@var-ui/react` components and `@var-ui/core` tokens. Do not invent raw `<div>` chrome or magic hex colors.',
    '',
    'Install `@var-ui/react`, `@var-ui/core`, and optionally `@var-ui/icons`. Peers: `typestyles`, `react`, `react-dom`, `react-aria-components`. Import `@var-ui/core/styles.css` once in the app. `typestyles` is a peer: install it too. Do not add `@typestyles/vite` unless extracting custom CSS.',
    '',
    'CLI: `npx @var-ui/cli component <Name>`, `npx @var-ui/cli search <query>`, `npx @var-ui/cli tokens <query>` (CSS variable names), `npx @var-ui/cli docs getting-started`. Bare `npx var-ui` is unreliable.',
    '',
    'Starting a new page? Copy a template instead of composing one from scratch: `npx @var-ui/cli template --list`, then `npx @var-ui/cli template <name> <path>`.',
    '',
    ...(rules
      ? [
          `## Rules`,
          '',
          `From the Principles page (${DOCS_URL}/docs/principles, or \`npx @var-ui/cli docs principles\`), which also has a table of anti-patterns:`,
          '',
          rules,
          '',
        ]
      : []),
    `## Components`,
    '',
    bullets,
    '',
    `Docs index for agents: ${DOCS_URL}/llms.txt`,
    AGENTS_END,
  ].join('\n');
}

export function applyAgentsBlock(existing: string | null, block: string): string {
  if (existing === null || existing === '') {
    return block;
  }
  const start = existing.indexOf(AGENTS_START);
  const end = existing.indexOf(AGENTS_END);
  if ((start === -1) !== (end === -1) || (start !== -1 && end < start)) {
    throw new Error('Incomplete var-ui agents block: both start and end markers are required.');
  }
  if (start !== -1 && end !== -1 && end >= start) {
    return existing.slice(0, start) + block + existing.slice(end + AGENTS_END.length);
  }
  return `${existing}\n\n${block}`;
}

/**
 * Which files `init` writes. Named targets are written whether or not their
 * file exists. With none named, `AGENTS.md` is written and any other target's
 * file is updated only if it is already there.
 */
export function resolveAgentTargets(cwd: string, agents: readonly AgentTarget[]): AgentTarget[] {
  if (agents.length > 0) {
    return AGENT_TARGETS.filter((target) => agents.includes(target));
  }
  return AGENT_TARGETS.filter(
    (target) => target === 'codex' || fs.existsSync(path.join(cwd, AGENT_FILES[target])),
  );
}

/** Writes the Var UI block into each target's file and returns the paths written, relative to `cwd`. */
export function initAgentsDocs(
  cwd: string,
  catalog: Catalog,
  agents: readonly AgentTarget[] = [],
): string[] {
  const block = renderAgentsBlock(catalog);
  const written: string[] = [];
  // AGENTS.md first: it is the file every setup can fall back to.
  const ordered = resolveAgentTargets(cwd, agents).sort(
    (a, b) => Number(b === 'codex') - Number(a === 'codex'),
  );
  for (const target of ordered) {
    const relPath = AGENT_FILES[target];
    const filePath = path.join(cwd, relPath);
    const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
    const next =
      target === 'cursor' && (existing === null || existing === '')
        ? `${CURSOR_FRONTMATTER}${block}\n`
        : applyAgentsBlock(existing, block);
    if (target === 'cursor') {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    fs.writeFileSync(filePath, next, 'utf8');
    written.push(relPath);
  }
  return written;
}
