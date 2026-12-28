'use client';
import { useActionState } from 'react';
import { sendLink } from './actions';

export default function SignIn() {
  const [message, action, pending] = useActionState(sendLink, '');
  return (
    <form action={action} className="mt-8 max-w-sm space-y-3">
      <label className="label" htmlFor="email">Email</label>
      <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      <button className="btn-dark w-full" disabled={pending}>{pending ? 'Sending…' : 'Email me a sign-in link'}</button>
      <p role="status" className="text-sm">{message}</p>
    </form>
  );
}
