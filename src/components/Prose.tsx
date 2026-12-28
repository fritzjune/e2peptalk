export default function Prose({ title, body }: { title: string; body: string }) {
  return (
    <article className="wrap max-w-3xl py-16">
      <h1 className="text-4xl sm:text-6xl">{title}</h1>
      <div className="mt-8 whitespace-pre-line leading-relaxed">{body}</div>
    </article>
  );
}
