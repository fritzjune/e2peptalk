// Abstract light, glass and water. It deliberately shows no bottle or product, so it implies nothing about what is sold.
export default function ShopHero() {
  return (
    <section className="relative isolate overflow-hidden bg-cream">
      <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full">
        <defs>
          <radialGradient id="hero-wash" cx=".75" cy=".35" r=".7"><stop stopColor="#43c6d9" stopOpacity=".45" /><stop offset="1" stopColor="#43c6d9" stopOpacity="0" /></radialGradient>
          <radialGradient id="hero-drop" cx=".34" cy=".28" r=".8"><stop stopColor="#fff" /><stop offset=".45" stopColor="#e4f8fb" /><stop offset=".82" stopColor="#8fdce8" /><stop offset="1" stopColor="#43c6d9" /></radialGradient>
          <linearGradient id="hero-gold" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#d6b16d" stopOpacity="0" /><stop offset=".55" stopColor="#d6b16d" stopOpacity=".8" /><stop offset="1" stopColor="#d6b16d" stopOpacity=".1" /></linearGradient>
        </defs>
        <rect width="1200" height="600" fill="url(#hero-wash)" />
        <path d="M-50 500C250 380 520 640 830 440S1130 230 1260 270" fill="none" stroke="url(#hero-gold)" strokeWidth="3" />
        <path d="M-50 540C280 430 540 660 870 480S1150 300 1260 330" fill="none" stroke="url(#hero-gold)" strokeWidth="1" />
        <g className="float max-sm:opacity-30" style={{ transformOrigin: 'center' }}>
          {[[890, 250, 150], [1075, 430, 62], [730, 440, 34], [1040, 110, 26]].map(([x, y, r]) => (
            <g key={x}>
              <ellipse cx={x + r * 0.18} cy={y + r * 1.08} rx={r * 0.8} ry={r * 0.14} fill="#0c6c7b" opacity=".12" />
              <circle cx={x} cy={y} r={r} fill="url(#hero-drop)" opacity=".85" />
              <ellipse cx={x - r * 0.38} cy={y - r * 0.42} rx={r * 0.24} ry={r * 0.14} fill="#fff" transform={`rotate(-38 ${x - r * 0.38} ${y - r * 0.42})`} />
            </g>
          ))}
        </g>
      </svg>
      <div className="wrap py-20 sm:py-28">
        <div className="rise max-w-2xl">
          <p className="eyebrow">THE BEAUTY EDIT</p>
          <h1 className="mt-5 text-4xl sm:text-6xl">A LITTLE <span className="whitespace-nowrap">SELF-CARE.</span> A LOT TO DISCOVER.</h1>
          <div className="mt-6 max-w-md space-y-3 text-lg text-ink/75">
            <p>Discover a collection inspired by the beauty of everyday self-care.</p>
            <p>From thoughtfully selected skincare essentials to little additions to your beauty routine, explore products with details worth knowing.</p>
            <p>Every product has a story. Every ingredient deserves a closer look.</p>
            <p>Explore your next beauty discovery.</p>
          </div>
          <a href="#collection" className="btn-dark mt-8">EXPLORE THE COLLECTION</a>
        </div>
      </div>
    </section>
  );
}
