import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import './build.mjs';

const electron = createRequire(import.meta.url)('electron'); // binary path; downloads on first run

// VS Code terminals can set this, which makes Electron start as plain Node.
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electron, ['.'], { stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code ?? 0));
