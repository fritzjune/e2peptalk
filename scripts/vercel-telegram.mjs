// Sends the Telegram bot token from .env.local to the linked Vercel project (Production), marked Sensitive.
//   node scripts/vercel-telegram.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!/^\d+:[\w-]{30,}$/.test(token ?? '')) {
  console.error('TELEGRAM_BOT_TOKEN in .env.local is missing or incomplete.');
  process.exit(1);
}
// The value goes through standard input, so it never appears on a command line.
const result = spawnSync('vercel env add TELEGRAM_BOT_TOKEN production --force --yes --sensitive', {
  cwd: fileURLToPath(new URL('..', import.meta.url)), shell: true, input: token, encoding: 'utf8',
});
if (result.status !== 0) {
  console.error('FAILED', (result.stderr || result.stdout || '').split(token).join('[hidden]').trim());
  process.exit(1);
}
console.log('saved  TELEGRAM_BOT_TOKEN. It takes effect at the next deployment.');
