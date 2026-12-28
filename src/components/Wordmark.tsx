/** The product name is the product's visual identity: no photos, art or placeholders. */
export default function Wordmark({ name, category, className = '' }: { name: string; category?: string; className?: string }) {
  return (
    <span className={`relative flex flex-col items-center justify-center overflow-hidden px-6 text-center ${className}`}>
      <span aria-hidden="true" className="absolute inset-x-10 top-6 h-px bg-gold/60" />
      {category && <span className="mb-3 text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-gold-deep">{category}</span>}
      <span className="max-w-full break-words font-display text-4xl font-black leading-[1.02] tracking-tight transition-[letter-spacing] duration-500 group-hover:tracking-wide">{name}</span>
      <span aria-hidden="true" className="mt-4 h-0.5 w-10 bg-aqua transition-all duration-500 group-hover:w-24" />
    </span>
  );
}
