// Finds your Telegram chat ID, sends a test alert and saves both values to .env.local.
// Run: node scripts/telegram-setup.mjs   The token is typed hidden and never printed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

const envFile = process.env.ENV_FILE ?? new URL('../.env.local', import.meta.url);
let hidden = false;
const output = new Writable({ write(chunk, _encoding, done) { if (!hidden) process.stdout.write(chunk); done(); } });
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();
async function ask(question, secret = false) {
  process.stdout.write(question);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value.trim();
}
const stop = (message) => { console.error(message); rl.close(); process.exit(1); };

// A token already saved in .env.local is used as is; otherwise ask for it.
const saved = existsSync(envFile) ? readFileSync(envFile, 'utf8').match(/^TELEGRAM_BOT_TOKEN=([^\r\n]+)/m)?.[1].trim() : '';
const token = saved || await ask('Paste the bot token from @BotFather, then press Enter (it stays hidden): ', true);
if (!/^\d+:[\w-]{30,}$/.test(token)) stop('That does not look like a bot token. Copy the whole line BotFather gave you.');

async function telegram(method, body) {
  let result;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}), signal: AbortSignal.timeout(35_000),
    });
    result = await res.json();
  } catch (e) {
    // Never print the error itself: it can contain the URL, which contains the token.
    stop(`Could not reach Telegram (${e.name}). Check your connection and run this again.`);
  }
  if (!result.ok) stop(`Telegram refused ${method}: ${result.description ?? 'unknown reason'}`);
  return result.result;
}

const bot = await telegram('getMe');
console.log(`Token accepted: @${bot.username}`);
console.log(`Now open https://t.me/${bot.username}, press Start (or send "hi"). Waiting up to 3 minutes...`);

let chat;
for (const deadline = Date.now() + 180_000; !chat && Date.now() < deadline;) {
  const updates = await telegram('getUpdates', { timeout: 25 });
  chat = updates.map((u) => u.message?.chat).filter((c) => c?.type === 'private').at(-1);
}
if (!chat) stop('No message arrived. Send your bot a message, then run this again.');

const who = [chat.first_name, chat.last_name, chat.username && `(@${chat.username})`].filter(Boolean).join(' ');
console.log(`Message received from ${who}. Chat ID: ${chat.id}`);
if (!/^y/i.test(await ask('Is that you? Order alerts with customer details will go there. (y/n) '))) stop('Nothing saved.');

await telegram('sendMessage', { chat_id: chat.id, text: 'E2 Peptalk test: order alerts are connected.' });

let env = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
for (const [key, value] of [['TELEGRAM_BOT_TOKEN', token], ['TELEGRAM_CHAT_ID', String(chat.id)]]) {
  const line = new RegExp(`^${key}=[^\\r\\n]*`, 'm');
  env = line.test(env) ? env.replace(line, () => `${key}=${value}`) : `${env}${env && !env.endsWith('\n') ? '\n' : ''}${key}=${value}\n`;
}
writeFileSync(envFile, env);
console.log('Done. Check Telegram for the test message. Both values are saved in .env.local for step 4.');
rl.close();
