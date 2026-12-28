// Asks for the two Supabase keys with hidden input and writes them to .env.local.
//   node scripts/set-keys.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env.local', import.meta.url));
if (!existsSync(file)) throw new Error('.env.local not found. Copy .env.example to .env.local first.');
if (!process.stdin.isTTY) throw new Error('Run this in an interactive terminal.');

process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');

const ask = (label) => new Promise((resolve) => {
  let value = '';
  process.stdout.write(`\n${label}\nPaste it, then press Enter: `);
  const onData = (chunk) => {
    // Terminals may wrap pasted text in escape markers.
    for (const ch of chunk.replace(/\u001b\[20[01]~/g, '')) {
      if (ch === '\u0003') process.exit(1);
      if (ch === '\r' || ch === '\n') {
        process.stdin.off('data', onData);
        process.stdout.write('\n');
        return resolve(value.trim());
      }
      if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
      else if (ch >= ' ') value += ch;
    }
    process.stdout.write(`\r(received ${value.length} characters) `);
  };
  process.stdin.on('data', onData);
  process.stdin.resume();
});

async function askKey(label, prefix) {
  for (;;) {
    const value = await ask(label);
    if (new RegExp(`^${prefix}[A-Za-z0-9_-]{10,}$`).test(value)) return value;
    console.log(`That is not a full key starting with ${prefix}. Use the copy icon and try again.`);
  }
}

const anon = await askKey('1 of 2: PUBLISHABLE key', 'sb_publishable_');
const secret = await askKey('2 of 2: SECRET key', 'sb_secret_');

let text = readFileSync(file, 'utf8');
for (const [name, value] of [['NEXT_PUBLIC_SUPABASE_ANON_KEY', anon], ['SUPABASE_SERVICE_ROLE_KEY', secret]]) {
  const line = new RegExp(`^${name}=[^\\r\\n]*`, 'm');
  text = line.test(text) ? text.replace(line, () => `${name}=${value}`) : `${text.trimEnd()}\n${name}=${value}\n`;
}
writeFileSync(file, text);
console.log('\nBoth keys saved to .env.local. You can close Notepad without saving.');
process.exit(0);
