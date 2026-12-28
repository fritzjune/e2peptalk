// Typography only: no product, packaging or illustration.
export default function ShopHero() {
  return (
    <section className="border-b border-gold/40 bg-gradient-to-br from-cream via-white to-mist">
      <div className="wrap py-20 text-center sm:py-28">
        <div className="rise mx-auto max-w-3xl">
          <p className="eyebrow">THE BEAUTY EDIT</p>
          <h1 className="mt-5 text-4xl sm:text-6xl">A LITTLE <span className="whitespace-nowrap">SELF-CARE.</span> A LOT TO DISCOVER.</h1>
          <div className="mx-auto mt-6 max-w-xl space-y-3 text-lg text-ink/75">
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
