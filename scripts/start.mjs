import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = '5173';

function parseUrlSafe(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

function resolveHostAndPort(env) {
  const fallbackUrl = parseUrlSafe(env.UI_BASE_URL) ?? parseUrlSafe(env.BASE_URL);

  const rawHost = env.HOST?.trim();
  const host = rawHost || fallbackUrl?.hostname || DEFAULT_HOST;

  const rawPort = env.PORT?.trim();
  const candidatePort = rawPort || fallbackUrl?.port || DEFAULT_PORT;
  const parsedPort = Number.parseInt(candidatePort, 10);

  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    console.error(
      `[wareflow-ui] Invalid PORT value "${candidatePort}". Expected integer between 1 and 65535.`,
    );
    process.exit(1);
  }

  return { host, port: String(parsedPort) };
}

const currentFile = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(currentFile), '..');
const viteEntrypoint = path.resolve(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');

if (!existsSync(viteEntrypoint)) {
  console.error(
    `[wareflow-ui] Vite binary not found at ${viteEntrypoint}. Run "npm install" first.`,
  );
  process.exit(1);
}

const { host, port } = resolveHostAndPort(process.env);
const viteArgs = ['--host', host, '--port', port, '--strictPort', ...process.argv.slice(2)];

const child = spawn(process.execPath, [viteEntrypoint, ...viteArgs], {
  cwd: projectRoot,
  env: process.env,
  stdio: 'inherit',
  shell: false,
});

function forwardSignal(signal) {
  if (!child.killed) {
    child.kill(signal);
  }
}

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('error', (error) => {
  console.error('[wareflow-ui] Failed to start Vite dev server:', error);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 0);
});
