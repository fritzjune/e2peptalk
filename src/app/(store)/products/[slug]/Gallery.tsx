'use client';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { useState } from 'react';
import ProductArt from '@/components/ProductArt';

export default function Gallery({ images, artKey, name }: { images: string[]; artKey: string; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="group relative aspect-square overflow-hidden rounded-[2.5rem] bg-mist">
        {images.length === 0 ? (
          <ProductArt artKey={artKey} float className="h-full w-full" label={`Decorative brand artwork for ${name}`} />
        ) : (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div key={images[active]} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Image src={images[active]} alt={`${name}, image ${active + 1}`} fill priority sizes="(min-width:1024px) 50vw, 100vw" className="bg-white object-contain transition duration-700 ease-out group-hover:scale-105" />
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button key={src} onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-pressed={i === active} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-transparent aria-pressed:border-aqua">
              <Image src={src} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      {images.length === 0 && <p className="mt-2 text-xs text-ink/60">Artwork is decorative and does not show ingredients, packaging or effects.</p>}
    </div>
  );
}
