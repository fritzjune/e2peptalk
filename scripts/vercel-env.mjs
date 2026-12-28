// Sends the live site's settings from .env.local to the linked Vercel project (Production).
//   node scripts/vercel-env.mjs
// Sandbox payment and local preview settings are deliberately not sent.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));

const siteUrl = process.argv[2] ?? 'https://e2peptalk.vercel.app';
const settings = [
  // name, value, secret
  ['NEXT_PUBLIC_SITE_URL', siteUrl, false],
  ['NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL, false],
  ['NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, false],
  ['SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY, true],
  // The live site gets its own signing secret, separate from this computer's.
  ['GATE_SECRET', randomBytes(32).toString('hex'), true],
  ['AGE_THRESHOLD', process.env.AGE_THRESHOLD || '18', false],
];

const missing = settings.filter(([, value]) => !value).map(([name]) => name);
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(', ')}`);
  process.exit(1);
}

let failed = 0;
for (const [name, value, secret] of settings) {
  // The value goes through standard input, so it never appears on a command line.
  const result = spawnSync(`vercel env add ${name} production --force --yes ${secret ? '--sensitive' : '--no-sensitive'}`, {
    cwd: root, shell: true, input: value, encoding: 'utf8',
  });
  const ok = result.status === 0;
  if (!ok) failed += 1;
  console.log(`${ok ? 'saved ' : 'FAILED'}  ${name}`);
  if (!ok) console.log((result.stderr || result.stdout || '').split(value).join('[hidden]').trim());
}
console.log(failed ? `\n${failed} setting(s) failed.` : '\nAll settings saved to Vercel.');
process.exit(failed ? 1 : 0);
