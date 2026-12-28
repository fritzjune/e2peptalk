export function Notice({ saved, error }: { saved?: string; error?: string }) {
  if (error) return <p role="alert" className="mb-6 rounded-xl border border-red-300 bg-red-50 p-4 text-red-800">{error}</p>;
  return saved ? <p role="status" className="mb-6 rounded-xl border border-aqua bg-mist p-4">{saved}</p> : null;
}
export const card = 'rounded-2xl border border-ink/10 bg-white p-5';
export type Flash = Promise<{ saved?: string; error?: string }>;
