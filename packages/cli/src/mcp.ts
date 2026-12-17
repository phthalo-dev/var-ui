import { createInterface } from 'node:readline';
import { catalogMeta, execute, toEnvelope, type Command } from './api';
import type { Catalog } from './types';

/**
 * `var-ui mcp`: a Model Context Protocol server over stdio that serves the CLI's read-only
 * commands as tools. Each tool runs the same `execute` as the CLI against the catalog bundled
 * with the installed @var-ui/cli, so answers match the project's version.
 *
 * Hand-rolled rather than built on the MCP SDK: four read-only tools need only `initialize`,
 * `tools/list`, `tools/call` and `ping`, and the CLI stays free of runtime dependencies.
 * Transport: newline-delimited JSON-RPC 2.0 on stdin/stdout; nothing else is written to stdout.
 */

export type McpInput = NodeJS.ReadableStream;
export type McpOutput = { write(chunk: string): void };

/** Newest first. The server answers with the client's version when it supports it. */
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;

const INSTRUCTIONS = [
  'Var UI is a React (and Astro) component library with design tokens.',
  'Before writing UI code, look up each component you use with the `component` tool: use only the props it lists, and copy its import line.',
  'Use `search` when you do not know the component name, `docs` for guides (getting-started, forms, theming), and `tokens` for CSS variable names instead of hard-coded colors or sizes.',
].join(' ');

type JsonSchema = Record<string, unknown>;

type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  toCommand(args: Record<string, unknown>): Command;
};

const TOOLS: Tool[] = [
  {
    name: 'component',
    title: 'Look up a Var UI component',
    description:
      'Markdown docs, import line, props and examples for one component, by name or slug (Button, date-input). Without a name, lists every component.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Component name or slug. Omit to list all.' },
        allProps: {
          type: 'boolean',
          description: 'Include inherited HTML/ARIA/DOM attributes in the props.',
        },
      },
      additionalProperties: false,
    },
    toCommand: (args) => {
      const name = optionalString(args, 'name');
      return name
        ? { command: 'component', name, allProps: args.allProps === true }
        : { command: 'component', list: true };
    },
  },
  {
    name: 'search',
    title: 'Search Var UI',
    description: 'Ranked search across component names, descriptions and guides.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What to look for, e.g. "date".' } },
      required: ['query'],
      additionalProperties: false,
    },
    toCommand: (args) => ({ command: 'search', query: optionalString(args, 'query') ?? '' }),
  },
  {
    name: 'docs',
    title: 'Read a Var UI guide',
    description:
      'A guide as markdown, by id, title or docs path (getting-started, forms, customize). Without an id, lists every guide.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Guide id. Omit to list all.' } },
      additionalProperties: false,
    },
    toCommand: (args) => {
      const id = optionalString(args, 'id');
      return id ? { command: 'docs', id } : { command: 'docs', list: true };
    },
  },
  {
    name: 'tokens',
    title: 'Find Var UI design tokens',
    description:
      'Design tokens with their CSS variable and default (light / dark) value. The query matches the token path or variable name, ignoring case and separators (space, text.primary, font-size).',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Filter. Omit to list all.' } },
      additionalProperties: false,
    },
    toCommand: (args) => {
      const query = optionalString(args, 'query');
      return query ? { command: 'tokens', query } : { command: 'tokens' };
    },
  },
];

function optionalString(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc: '2.0'; id?: JsonRpcId; method: string; params?: unknown };
type JsonRpcResponse =
  | { jsonrpc: '2.0'; id: JsonRpcId; result: unknown }
  | { jsonrpc: '2.0'; id: JsonRpcId; error: { code: number; message: string } };

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;

export type McpServerOptions = {
  catalog: Catalog;
  /** Carried into every result's `meta.warnings` (a catalog older than the installed packages). */
  warnings?: string[];
};

/** A server's state between messages: the protocol version agreed in `initialize`. */
export function createMcpServer(options: McpServerOptions) {
  let protocolVersion: string = SUPPORTED_PROTOCOL_VERSIONS[0];
  const meta = catalogMeta(options.catalog, options.warnings);

  function handle(message: unknown): JsonRpcResponse | undefined {
    if (!isRequest(message)) {
      const id = idOf(message);
      return failure(id, INVALID_REQUEST, 'Invalid JSON-RPC request');
    }
    const { id, method, params } = message;
    // A notification (no id) never gets a response, not even an error.
    if (id === undefined) {
      return undefined;
    }
    switch (method) {
      case 'initialize': {
        const requested = (params as { protocolVersion?: unknown } | undefined)?.protocolVersion;
        protocolVersion = (SUPPORTED_PROTOCOL_VERSIONS as readonly unknown[]).includes(requested)
          ? (requested as string)
          : SUPPORTED_PROTOCOL_VERSIONS[0];
        return success(id, {
          protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: 'var-ui', title: 'Var UI', version: options.catalog.version },
          instructions: INSTRUCTIONS,
        });
      }
      case 'ping':
        return success(id, {});
      case 'tools/list':
        return success(id, { tools: TOOLS.map(describeTool) });
      case 'tools/call':
        return callTool(id, params);
      default:
        return failure(id, METHOD_NOT_FOUND, `Method not found: ${method}`);
    }
  }

  function describeTool(tool: Tool) {
    const base = {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    };
    // `title` and `annotations` arrived in later protocol versions; older clients may reject them.
    if (protocolVersion >= '2025-06-18') {
      return {
        ...base,
        title: tool.title,
        annotations: { readOnlyHint: true, openWorldHint: false },
      };
    }
    if (protocolVersion >= '2025-03-26') {
      return { ...base, annotations: { readOnlyHint: true, openWorldHint: false } };
    }
    return base;
  }

  function callTool(id: JsonRpcId, params: unknown): JsonRpcResponse {
    const { name, arguments: args = {} } = (params ?? {}) as {
      name?: unknown;
      arguments?: unknown;
    };
    const tool = TOOLS.find((candidate) => candidate.name === name);
    if (!tool) {
      return failure(id, INVALID_PARAMS, `Unknown tool: ${String(name)}`);
    }
    if (typeof args !== 'object' || args === null || Array.isArray(args)) {
      return failure(id, INVALID_PARAMS, 'Tool arguments must be an object');
    }
    const result = execute(options.catalog, tool.toCommand(args as Record<string, unknown>));
    const envelope = toEnvelope(result, meta);
    return success(id, {
      // The text is what the CLI prints: markdown for docs, which reads better than JSON.
      content: [{ type: 'text', text: result.ok ? result.text : result.message }],
      ...(protocolVersion >= '2025-06-18' ? { structuredContent: envelope } : {}),
      ...(result.ok ? {} : { isError: true }),
    });
  }

  return { handle };
}

/** Serve until the input ends. Each line is one JSON-RPC message (or a batch array). */
export async function serveMcp(
  input: McpInput,
  output: McpOutput,
  options: McpServerOptions,
): Promise<void> {
  const server = createMcpServer(options);
  const lines = createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) {
      continue;
    }
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      write(output, failure(null, PARSE_ERROR, 'Parse error'));
      continue;
    }
    if (Array.isArray(message)) {
      const responses = message.map(server.handle).filter((response) => response !== undefined);
      if (responses.length > 0) {
        write(output, responses);
      }
      continue;
    }
    const response = server.handle(message);
    if (response) {
      write(output, response);
    }
  }
}

function write(output: McpOutput, payload: unknown): void {
  output.write(`${JSON.stringify(payload)}\n`);
}

function isRequest(message: unknown): message is JsonRpcRequest {
  if (typeof message !== 'object' || message === null) return false;
  const candidate = message as Partial<JsonRpcRequest>;
  return candidate.jsonrpc === '2.0' && typeof candidate.method === 'string';
}

function idOf(message: unknown): JsonRpcId {
  const id = (message as { id?: unknown } | null)?.id;
  return typeof id === 'string' || typeof id === 'number' ? id : null;
}

function success(id: JsonRpcId, result: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function failure(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}
