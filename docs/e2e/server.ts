import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vite-plus/test/node';

const docsRoot = fileURLToPath(new URL('..', import.meta.url));
const astro = fileURLToPath(new URL('../node_modules/.bin/astro', import.meta.url));

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

/** Runs `command`, keeping the last of its output for an error message. */
function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  let output = '';
  const child = spawn(command, args, {
    cwd: docsRoot,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    // Its own process group, so teardown stops it and anything it started.
    detached: true,
  });
  const keep = (chunk: Buffer) => {
    output = (output + chunk.toString()).slice(-20_000);
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
  return { child, output: () => output };
}

function exited(child: ChildProcess): Promise<number | null> {
  return new Promise((resolve) => {
    if (child.exitCode !== null) resolve(child.exitCode);
    else child.once('exit', (code) => resolve(code));
  });
}

async function waitUntilReady(baseURL: string, server: ChildProcess, log: () => string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`docs server exited:\n${log()}`);
    try {
      const response = await fetch(`${baseURL}/demo/button/default?framework=react`);
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`docs server not ready in time:\n${log()}`);
}

/**
 * Builds the docs with the Node adapter (`DOCS_E2E`, see astro.config.mjs) and serves the build.
 * A production build, not `astro dev`: the dev server stalls when pages load concurrently. Reads
 * the packages' `dist`, so build them first (`vp run -F @var-ui/core -F @var-ui/react … build`).
 * Set DOCS_E2E_BASE_URL to test a server that is already running instead.
 */
export default async function setup(project: TestProject) {
  const reuse = process.env.DOCS_E2E_BASE_URL;
  if (reuse) {
    project.provide('baseURL' as never, reuse.replace(/\/$/, '') as never);
    return undefined;
  }

  const build = run(astro, ['build'], { DOCS_E2E: '1' });
  const code = await exited(build.child);
  if (code !== 0) throw new Error(`docs build failed (exit ${code}):\n${build.output()}`);

  const port = await freePort();
  const baseURL = `http://127.0.0.1:${port}`;
  const server = run(process.execPath, ['dist/server/entry.mjs'], {
    HOST: '127.0.0.1',
    PORT: String(port),
  });
  const stop = () => {
    if (server.child.pid && server.child.exitCode === null) {
      try {
        process.kill(-server.child.pid, 'SIGTERM');
      } catch {
        // Already gone.
      }
    }
  };
  try {
    await waitUntilReady(baseURL, server.child, server.output);
  } catch (error) {
    stop();
    throw error;
  }
  project.provide('baseURL' as never, baseURL as never);
  return stop;
}
