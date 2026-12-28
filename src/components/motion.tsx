'use client';
import { motion, MotionConfig, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useRef, useSyncExternalStore } from 'react';

const noop = () => () => {};

export const MotionRoot = ({ children }: { children: React.ReactNode }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;

export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

export function Parallax({ children, className = '', amount = 40 }: { children: React.ReactNode; className?: string; amount?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // Scroll position is unknown on the server, so move only after hydration.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [amount, -amount]);
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div className="relative h-full w-full scale-[1.14]" style={hydrated && !reduce ? { y } : undefined}>{children}</motion.div>
    </div>
  );
}
