import { spawn } from 'node:child_process';

const PYTHON_PORT = process.env.PYTHON_PORT || '3001';
const VITE_PORT = process.env.PORT || '3000';

const python = spawn('python3', ['backend/server.py', '--host', '127.0.0.1', '--port', PYTHON_PORT], {
  stdio: 'inherit',
  env: process.env,
});

const vite = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vite', '--host', '0.0.0.0', '--port', VITE_PORT],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      API_PROXY_TARGET: `http://127.0.0.1:${PYTHON_PORT}`,
    },
  },
);

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!python.killed) python.kill('SIGTERM');
  if (!vite.killed) vite.kill('SIGTERM');
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

python.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] Python API exited unexpectedly with code ${code ?? 1}`);
    shutdown(code ?? 1);
  }
});

vite.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});
