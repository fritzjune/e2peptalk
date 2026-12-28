// Sets a new password for the admin account. Input is hidden.
//   node scripts/set-admin-password.mjs
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

if (!process.stdin.isTTY) throw new Error('Run this in an interactive terminal.');
process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error('Supabase URL or secret key is missing from .env.local.');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: admins, error: adminsError } = await db.from('profiles').select('id').eq('role', 'admin');
if (adminsError) throw adminsError;
if (admins.length !== 1) throw new Error(`Expected exactly one admin, found ${admins.length}.`);
const { data, error: userError } = await db.auth.admin.getUserById(admins[0].id);
if (userError) throw userError;

process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');

const ask = (label) => new Promise((resolve) => {
  let value = '';
  process.stdout.write(`${label}: `);
  const onData = (chunk) => {
    // Terminals may wrap pasted text in escape markers.
    for (const ch of chunk.replace(/\u001b\[20[01]~/g, '')) {
      if (ch === '\u0003') process.exit(1);
      if (ch === '\r' || ch === '\n') {
        process.stdin.off('data', onData);
        process.stdout.write('\n');
        return resolve(value);
      }
      if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
      else if (ch >= ' ') value += ch;
    }
  };
  process.stdin.on('data', onData);
  process.stdin.resume();
});

console.log(`\nSign-in email: ${data.user.email}\nNothing appears while you type. That is normal.\n`);
let password;
for (;;) {
  password = await ask('New password (12 characters or more)');
  if (password.length < 12) console.log('Too short. Try again.\n');
  else if (password !== (await ask('Type it again'))) console.log('Those did not match. Try again.\n');
  else break;
}

const { error } = await db.auth.admin.updateUserById(admins[0].id, { password });
if (error) {
  console.log(`\nNot changed: ${error.message}`);
  process.exit(1);
}
console.log('\nPassword updated. Sign in at http://localhost:3000/admin/login');
process.exit(0);
