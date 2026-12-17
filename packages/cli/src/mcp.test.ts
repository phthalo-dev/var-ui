import fs from 'node:fs';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { API_VERSION } from './api';
import { createMcpServer, serveMcp, SUPPORTED_PROTOCOL_VERSIONS } from './mcp';
import type { Catalog } from './types';

const fixture = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL('./__fixtures__/catalog.json', import.meta.url)), 'utf8'),
) as Catalog;
const catalog: Catalog = {
  ...fixture,
  tokens: [{ path: 'space.md', cssVar: '--var-ui-space-md', value: '1rem' }],
};

type Response = { id: unknown; result?: any; error?: { code: number; message: string } };

function server(protocolVersion: string = SUPPORTED_PROTOCOL_VERSIONS[0]) {
  const instance = createMcpServer({ catalog });
  let id = 0;
  const request = (method: string, params?: unknown) =>
    instance.handle({ jsonrpc: '2.0', id: ++id, method, params }) as Response;
  const init = request('initialize', {
    protocolVersion,
    capabilities: {},
    clientInfo: { name: 'test', version: '0' },
  });
  instance.handle({ jsonrpc: '2.0', method: 'notifications/initialized' });
  const call = (name: string, args?: unknown) => request('tools/call', { name, arguments: args });
  return { init, request, call, handle: instance.handle };
}

describe('MCP server', () => {
  it('negotiates the protocol version and advertises tools', () => {
    for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
      expect(server(version).init.result.protocolVersion).toBe(version);
    }
    const { init } = server('1999-01-01');
    expect(init.result).toMatchObject({
      protocolVersion: SUPPORTED_PROTOCOL_VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: 'var-ui', version: '0.1.0' },
    });
    expect(init.result.instructions).toContain('component');
  });

  it('lists the four read-only tools with input schemas', () => {
    const { request } = server();
    const { tools } = request('tools/list').result as {
      tools: Array<{ name: string; inputSchema: { type: string }; annotations?: unknown }>;
    };
    expect(tools.map((tool) => tool.name)).toEqual(['component', 'search', 'docs', 'tokens']);
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
    }
  });

  it('leaves out fields an older client does not know', () => {
    const { request, call } = server('2024-11-05');
    const [tool] = request('tools/list').result.tools;
    expect(tool).not.toHaveProperty('annotations');
    expect(tool).not.toHaveProperty('title');
    expect(call('component', { name: 'Button' }).result).not.toHaveProperty('structuredContent');
  });

  it('runs each tool once: markdown text plus the CLI envelope', () => {
    const { call } = server();

    const component = call('component', { name: 'button' }).result;
    expect(component.isError).toBeUndefined();
    expect(component.content[0].text).toContain("import { Button } from '@var-ui/react';");
    expect(component.structuredContent).toMatchObject({
      apiVersion: API_VERSION,
      type: 'component',
      data: { slug: 'button' },
    });

    expect(call('component', {}).result.structuredContent.type).toBe('component-list');
    expect(call('search', { query: 'button' }).result.structuredContent.data.hits[0]).toMatchObject(
      { kind: 'component', slug: 'button' },
    );
    expect(call('docs', { id: 'getting-started' }).result.content[0].text).toContain(
      'Install var-ui.',
    );
    expect(call('docs').result.structuredContent.type).toBe('guide-list');
    expect(call('tokens', { query: 'space' }).result.structuredContent.data).toEqual(
      catalog.tokens,
    );
  });

  it('reports a failed lookup as a tool error with the stable code', () => {
    const { call } = server();
    const result = call('component', { name: 'Nope' }).result;
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Unknown component "Nope"');
    expect(result.structuredContent.error).toMatchObject({ code: 'UNKNOWN_COMPONENT' });
    expect(call('search', {}).result.structuredContent.error.code).toBe('MISSING_ARGUMENT');
  });

  it('answers protocol errors with JSON-RPC error codes', () => {
    const { call, request, handle } = server();
    expect(call('nope').error?.code).toBe(-32602);
    expect(call('search', 'button').error?.code).toBe(-32602);
    expect(request('resources/list').error?.code).toBe(-32601);
    expect(request('ping').result).toEqual({});
    expect(handle({ id: 9, method: 'ping' })).toMatchObject({ id: 9, error: { code: -32600 } });
    expect(handle({ jsonrpc: '2.0', method: 'notifications/cancelled' })).toBeUndefined();
  });
});

describe('serveMcp', () => {
  it('reads newline-delimited messages until stdin ends and writes one line per response', async () => {
    const input = new PassThrough();
    let written = '';
    const done = serveMcp(input, { write: (chunk) => (written += chunk) }, { catalog });
    input.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })}\n`,
    );
    input.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    input.write('not json\n\n');
    input.write(
      `${JSON.stringify([
        { jsonrpc: '2.0', id: 2, method: 'ping' },
        { jsonrpc: '2.0', method: 'notifications/initialized' },
      ])}\n`,
    );
    input.end(
      `${JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'tokens', arguments: { query: 'space' } } })}\n`,
    );
    await done;

    const lines = written
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18' } });
    expect(lines[1]).toMatchObject({ id: null, error: { code: -32700 } });
    expect(lines[2]).toEqual([{ jsonrpc: '2.0', id: 2, result: {} }]);
    expect(lines[3].result.content[0].text).toContain('--var-ui-space-md');
  });
});
