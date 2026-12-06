import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, EASE } from '../ui';
import { HERO_SLIDES } from '../../data/site';

const line = {
  hidden: { opacity: 0, y: 22 },
  show: (i) => ({ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: 0.15 + i * 0.07 } }),
};

export default function HeroSlider() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = HERO_SLIDES.length;
  const go = useCallback((d) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => go(1), 6500);
    return () => clearInterval(t);
  }, [go, paused, i]);

  const s = HERO_SLIDES[i];

  return (
    <section
      className="relative h-[540px] overflow-hidden bg-brand-950 sm:h-[560px] lg:h-[620px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={s.id}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        >
          <motion.img
            src={s.image}
            alt=""
            className="absolute inset-0 size-full object-cover"
            style={{ objectPosition: s.position }}
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 7, ease: 'easeOut' }}
          />
          {/* legibility gradients */}
          <div className="absolute inset-0 bg-gradient-to-t from-brand-950/95 via-brand-950/55 to-brand-950/10 lg:bg-gradient-to-r lg:from-brand-950/95 lg:via-brand-950/70 lg:to-brand-950/5" />
        </motion.div>
      </AnimatePresence>

      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60) go(1);
          else if (info.offset.x > 60) go(-1);
        }}
        className="wrap relative flex h-full touch-pan-y items-end pb-20 lg:items-center lg:pb-0"
      >
        <AnimatePresence mode="wait">
          <motion.div key={s.id} initial="hidden" animate="show" exit={{ opacity: 0, transition: { duration: 0.2 } }} className="max-w-xl text-cream-50">
            <motion.p custom={0} variants={line} className="eyebrow mb-3 text-cream-50/80 lg:mb-4">
              {s.eyebrow}
            </motion.p>
            <motion.h1 custom={1} variants={line} className="text-[38px] font-semibold leading-[1.02] text-cream-50 sm:text-[46px] lg:text-[64px]">
              {s.title}
            </motion.h1>
            <motion.p custom={2} variants={line} className="-mt-1 font-script text-[44px] leading-[1.05] text-leaf-500 sm:text-[52px] lg:-mt-2 lg:text-[76px]">
              {s.script}
            </motion.p>
            <motion.p custom={3} variants={line} className="mt-3 max-w-md text-[14px] text-cream-50/85 lg:mt-5 lg:text-[16px]">
              {s.body}
            </motion.p>
            <motion.div custom={4} variants={line} className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-semibold text-cream-50/90 lg:mt-4 lg:text-[14px]">
              {s.tags.map((t, k) => (
                <span key={t} className="flex items-center gap-2.5">
                  {k > 0 && <span className="h-3.5 w-px bg-cream-50/40" />}
                  {t}
                </span>
              ))}
            </motion.div>
            <motion.div custom={5} variants={line} className="mt-6 lg:mt-8">
              <Button to={s.cta.to} variant="light" size="lg" pill arrow>
                {s.cta.label}
              </Button>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* doodle */}
        <div className="pointer-events-none absolute right-10 top-12 hidden rotate-[8deg] text-right font-script text-[34px] leading-[0.95] text-cream-50/85 xl:block">
          <svg viewBox="0 0 40 40" className="mb-1 ml-auto size-9 opacity-90" aria-hidden="true">
            <path d="M20 4 L36 20 L20 36 L4 20 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M20 12 L28 20 L20 28 L12 20 Z" fill="currentColor" opacity=".5" />
          </svg>
          Clean Sites,
          <br />
          Happy People
          <svg viewBox="0 0 80 24" className="ml-auto mt-1 h-5 w-16" aria-hidden="true">
            <path d="M4 16 C 22 4, 44 26, 72 8 M64 6 l8 2 -3 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      </motion.div>

      {[-1, 1].map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => go(d)}
          aria-label={d < 0 ? 'Previous slide' : 'Next slide'}
          className={clsx(
            'absolute bottom-5 hidden size-11 place-items-center rounded-full bg-white/20 text-cream-50 backdrop-blur transition hover:bg-white/40 md:grid',
            d < 0 ? 'right-[76px] lg:right-[84px]' : 'right-5 lg:right-7',
          )}
        >
          {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </button>
      ))}

      <div className="absolute inset-x-0 bottom-7 flex justify-center gap-2">
        {HERO_SLIDES.map((x, k) => (
          <button
            key={x.id}
            type="button"
            aria-label={`Go to slide ${k + 1}`}
            onClick={() => setI(k)}
            className={clsx('h-1 rounded-full transition-all duration-500', k === i ? 'w-9 bg-cream-50' : 'w-4 bg-cream-50/40 hover:bg-cream-50/70')}
          />
        ))}
      </div>
    </section>
  );
}
