'use client';
import { useActionState } from 'react';
import { enter } from './actions';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function EntryForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(enter, '');
  return (
    <form action={action} className="mt-8 text-left">
      <input type="hidden" name="next" value={next} />
      <fieldset>
        <legend className="label">Your birthday</legend>
        <div className="grid grid-cols-[1.6fr_1fr_1.2fr] gap-2">
          <select className="field" name="month" aria-label="Month" autoComplete="bday-month" defaultValue="" required>
            <option value="" disabled>Month</option>
            {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <input className="field" name="day" aria-label="Day" placeholder="Day" inputMode="numeric" pattern="\d{1,2}" maxLength={2} autoComplete="bday-day" required />
          <input className="field" name="year" aria-label="Year" placeholder="Year" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="bday-year" required />
        </div>
      </fieldset>
      <p role="alert" className="mt-2 min-h-5 text-sm text-red-700">{error}</p>
      <button className="btn-dark mt-2 w-full" disabled={pending}>{pending ? 'Checking…' : 'Come on in ♡'}</button>
      <p className="mt-4 text-center text-xs text-ink/60">We check your birthday once and don’t keep it.</p>
    </form>
  );
}
