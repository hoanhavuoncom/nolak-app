import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pyScript = path.join(__dirname, 'qa_frontend_audit.py');

const result = spawnSync('python3', [pyScript, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env,
});

if (result.error) {
  console.error('Failed to launch python3 QA audit script:', result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
