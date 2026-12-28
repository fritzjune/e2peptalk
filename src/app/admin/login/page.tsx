import { hasSupabase } from '@/lib/env';
import { login } from '../actions';
import { Notice, type Flash } from '../ui';

export default async function Login({ searchParams }: { searchParams: Flash }) {
  return (
    <main className="mx-auto max-w-sm px-5 py-20">
      <h1 className="mb-8 text-4xl">Admin sign in</h1>
      <Notice {...await searchParams} />
      {!hasSupabase ? (
        <p className="rounded-xl bg-cream p-5">The admin needs Supabase. Follow <strong>“Connect Supabase”</strong> in README.md, then restart the server.</p>
      ) : (
        <form action={login} className="space-y-4">
          <div><label className="label" htmlFor="email">Email</label><input className="field" id="email" name="email" type="email" autoComplete="username" required /></div>
          <div><label className="label" htmlFor="password">Password</label><input className="field" id="password" name="password" type="password" autoComplete="current-password" required /></div>
          <button className="btn-dark w-full">Sign in</button>
        </form>
      )}
    </main>
  );
}
