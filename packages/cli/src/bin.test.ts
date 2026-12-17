import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vite-plus/test';

const bin = fileURLToPath(new URL('../dist/bin.mjs', import.meta.url));
const run = promisify(execFile);

/** `var-ui <args> | (sleep; cat)`: the pipe's reader starts late, as in a slow agent harness. */
async function throughSlowPipe(args: string): Promise<string> {
  const command = `"${process.execPath}" "${bin}" ${args} | (sleep 0.3; cat)`;
  const { stdout } = await run('sh', ['-c', command], { maxBuffer: 16 * 1024 * 1024 });
  return stdout;
}

describe.skipIf(process.platform === 'win32')('bin', () => {
  // #303: `process.exit()` ran before the pipe drained, so output stopped at 65,536 bytes.
  it('writes all of a large --json output to a slow pipe', async () => {
    expect(existsSync(bin), 'build the CLI first: vp run -F @var-ui/cli build').toBe(true);
    const stdout = await throughSlowPipe('tokens --json');
    expect(stdout.length).toBeGreaterThan(65_536);
    expect(() => JSON.parse(stdout)).not.toThrow();
  });

  it('still exits with the command status', async () => {
    await expect(run(process.execPath, [bin, 'nope'])).rejects.toMatchObject({ code: 2 });
    await expect(run(process.execPath, [bin, 'tokens', '--json'])).resolves.toBeTruthy();
  });

  it('serves MCP over stdio and exits when stdin closes', async () => {
    const child = spawn(process.execPath, [bin, 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
    let stdout = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    const exited = new Promise<number | null>((resolve) => child.on('exit', resolve));
    const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18' },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'component', arguments: { name: 'Button' } },
    });
    child.stdin.end();
    expect(await exited).toBe(0);
    const [init, call] = stdout
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(init.result.serverInfo.name).toBe('var-ui');
    expect(call.result.structuredContent).toMatchObject({
      type: 'component',
      data: { slug: 'button' },
    });
  });
});
