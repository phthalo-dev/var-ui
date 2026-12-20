import { describe, expect, it } from 'vite-plus/test';
import { parseCliArgs } from './parse-args';

describe('parseCliArgs', () => {
  it('returns help when there are no positionals', () => {
    expect(parseCliArgs([])).toEqual({ command: 'help' });
  });

  it('returns help for --help and -h', () => {
    expect(parseCliArgs(['--help'])).toEqual({ command: 'help' });
    expect(parseCliArgs(['-h'])).toEqual({ command: 'help' });
    expect(parseCliArgs(['component', '--help'])).toEqual({ command: 'help' });
  });

  it('parses component --list and -l', () => {
    expect(parseCliArgs(['component', '--list'])).toEqual({
      command: 'component',
      list: true,
      json: false,
      allProps: false,
    });
    expect(parseCliArgs(['component', '-l'])).toEqual({
      command: 'component',
      list: true,
      json: false,
      allProps: false,
    });
  });

  it('parses component with a query positional', () => {
    expect(parseCliArgs(['component', 'Button'])).toEqual({
      command: 'component',
      list: false,
      query: 'Button',
      json: false,
      allProps: false,
    });
  });

  it('parses component --json and --all-props', () => {
    expect(parseCliArgs(['component', 'Button', '--json'])).toEqual({
      command: 'component',
      list: false,
      query: 'Button',
      json: true,
      allProps: false,
    });
    expect(parseCliArgs(['component', 'Button', '--all-props'])).toEqual({
      command: 'component',
      list: false,
      query: 'Button',
      json: false,
      allProps: true,
    });
  });

  it('parses docs --list and docs query', () => {
    expect(parseCliArgs(['docs', '--list'])).toEqual({
      command: 'docs',
      list: true,
      json: false,
    });
    expect(parseCliArgs(['docs', 'getting-started'])).toEqual({
      command: 'docs',
      list: false,
      query: 'getting-started',
      json: false,
    });
  });

  it('joins remaining search positionals as the query', () => {
    expect(parseCliArgs(['search', 'getting', 'started'])).toEqual({
      command: 'search',
      query: 'getting started',
      json: false,
    });
    expect(parseCliArgs(['search', '--json', 'button'])).toEqual({
      command: 'search',
      query: 'button',
      json: true,
    });
  });

  it('parses template: list, print and write forms', () => {
    const base = { command: 'template', astro: false, force: false, json: false };
    expect(parseCliArgs(['template'])).toEqual({ ...base, list: true });
    expect(parseCliArgs(['template', '--list', '--json'])).toEqual({
      ...base,
      list: true,
      json: true,
    });
    expect(parseCliArgs(['template', 'table-page'])).toEqual({
      ...base,
      list: false,
      name: 'table-page',
    });
    expect(parseCliArgs(['template', 'app-shell', 'src/pages/', '--astro', '--force'])).toEqual({
      ...base,
      list: false,
      name: 'app-shell',
      target: 'src/pages/',
      astro: true,
      force: true,
    });
  });

  it('parses init', () => {
    expect(parseCliArgs(['init'])).toEqual({ command: 'init', agents: [] });
  });

  it('parses init --agent as one, several or all targets', () => {
    expect(parseCliArgs(['init', '--agent', 'cursor'])).toEqual({
      command: 'init',
      agents: ['cursor'],
    });
    expect(parseCliArgs(['init', '--agent=codex', '--agent', 'Claude'])).toEqual({
      command: 'init',
      agents: ['claude', 'codex'],
    });
    expect(parseCliArgs(['init', '--agent', 'cursor,claude'])).toEqual({
      command: 'init',
      agents: ['claude', 'cursor'],
    });
    expect(parseCliArgs(['init', '--agent', 'all'])).toEqual({
      command: 'init',
      agents: ['claude', 'cursor', 'codex'],
    });
  });

  it('rejects an unknown --agent', () => {
    expect(() => parseCliArgs(['init', '--agent', 'vim'])).toThrow(
      'Unknown --agent vim. Use claude, cursor, codex, all.',
    );
  });

  it('returns unknown with the original argv', () => {
    expect(parseCliArgs(['nope'])).toEqual({ command: 'unknown', argv: ['nope'] });
    expect(parseCliArgs(['generate', '--write'])).toEqual({
      command: 'unknown',
      argv: ['generate', '--write'],
    });
  });

  it('parses tokens with an optional query, including a pasted --var-ui- name', () => {
    expect(parseCliArgs(['tokens'])).toEqual({ command: 'tokens', json: false });
    expect(parseCliArgs(['tokens', 'space', '--json'])).toEqual({
      command: 'tokens',
      query: 'space',
      json: true,
    });
    expect(parseCliArgs(['tokens', '--var-ui-space-md'])).toEqual({
      command: 'tokens',
      query: '--var-ui-space-md',
      json: false,
    });
  });
});
