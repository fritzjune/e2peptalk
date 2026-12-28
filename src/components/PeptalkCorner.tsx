'use client';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Reply } from '@/lib/chat';

type Msg = Reply & { from: 'bot' | 'me' };
const hello: Msg = { from: 'bot', text: 'Hi mamsh! 💗 I’m the Peptalk Corner — an automated helper, not a real person and not a health professional. I only answer from our approved info.' };
const suggestions = ['What products are listed?', 'Tell me about GLOW', 'How do I pay?', 'Shipping and refunds', 'Talk to a human'];

export const openPeptalk = () => window.dispatchEvent(new Event('peptalk:open'));
export const TalkButton = ({ className = 'btn-line' }: { className?: string }) => (
  <button type="button" className={className} onClick={openPeptalk}>LET’S TALK!</button>
);

export default function PeptalkCorner() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([hello]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('peptalk:open', show);
    return () => window.removeEventListener('peptalk:open', show);
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, open]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true);
    setMessages((m) => [...m, { from: 'me', text }]);
    let reply: Reply = { text: 'Ay, something went wrong. Please try again, pareh.' };
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: text.slice(0, 300) }) });
      const data = await res.json();
      reply = res.ok ? data : { text: data.error ?? reply.text };
    } catch { /* keep the fallback */ }
    setMessages((m) => [...m, { from: 'bot', ...reply }]);
    setBusy(false);
  }

  return (
    <>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="fixed bottom-4 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-aqua px-5 text-sm font-bold shadow-xl shadow-ink/20 transition hover:scale-105">
        {open ? 'Close' : 'Peptalk 💗'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.section role="dialog" aria-label="The Peptalk Corner" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-22 right-4 z-40 flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-2xl">
            <header className="bg-ink p-4 text-white">
              <h2 className="text-lg">THE PEPTALK CORNER 💗</h2>
              <p className="text-xs text-white/70">Automated assistant · not medical advice</p>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-mist p-4" aria-live="polite">
              {messages.map((m, i) => (
                <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.from === 'me' ? 'ml-auto rounded-br-sm bg-ink text-white' : 'rounded-bl-sm bg-white'}`}>
                  {m.text}
                  {m.links?.map((l) => <Link key={l.href + l.label} href={l.href} onClick={() => setOpen(false)} className="mt-2 block font-semibold text-aqua-deep underline">{l.label}</Link>)}
                </div>
              ))}
              {busy && <p className="text-xs text-ink/60">Typing…</p>}
              <div ref={end} />
            </div>
            <div className="flex gap-2 overflow-x-auto px-3 pt-3">
              {suggestions.map((s) => <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-aqua px-3 py-2 text-xs font-semibold hover:bg-mist">{s}</button>)}
            </div>
            <form className="flex gap-2 p-3" onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem('message') as HTMLInputElement;
              send(input.value); input.value = '';
            }}>
              <label htmlFor="chat-input" className="sr-only">Your message</label>
              <input id="chat-input" name="message" maxLength={300} autoComplete="off" autoFocus placeholder="Type your question…" className="field" />
              <button className="btn-dark px-5" disabled={busy}>Send</button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
