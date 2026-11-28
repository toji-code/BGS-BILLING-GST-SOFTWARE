const { spawn } = require('child_process');
const electron = require('electron');

// Remove ELECTRON_RUN_AS_NODE so Electron runs as a real desktop GUI app
delete process.env.ELECTRON_RUN_AS_NODE;

const child = spawn(electron, ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env,
});

child.on('close', (code) => {
  process.exit(code ?? 0);
});
