import { execFile } from 'node:child_process';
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
    await expect(run(process.execPath, [bin, 'nope'])).rejects.toMatchObject({ code: 1 });
    await expect(run(process.execPath, [bin, 'tokens', '--json'])).resolves.toBeTruthy();
  });
});
