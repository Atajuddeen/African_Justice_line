import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'API', args: ['run', 'dev:api'] },
  { name: 'WORKER', args: ['run', 'dev:worker'] },
  { name: 'WEB', args: ['run', 'dev:web'] },
];

const children = procs.map((p) => {
  const child = spawn(npmCmd, p.args, {
    stdio: 'inherit',
    shell: false,
  });
  child.on('exit', (code) => {
    console.log(`[${p.name}] exited with code ${code}`);
  });
  return child;
});

const shutdown = () => {
  for (const child of children) {
    child.kill('SIGTERM');
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
