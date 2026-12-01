// Decorative green panel beside the login form: three tiles in fixed places
// (flowing type on top, horizontal lines bottom left, columns bottom right).
// Every few seconds the borders between them drift and the shapes resize with
// them. The lines and columns are an abstract nod to contribution bars and the
// activity timeline, not real data. Still for people who ask for reduced motion.
import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { TypeBackdrop } from './TypeBackdrop.jsx';

// One entry per layout. `bottom`: height of the bottom row, as a share of the
// viewport's width (the panel is half the viewport wide, so the row keeps its
// proportions and its lines and columns keep a sensible thickness as the
// window narrows; the type tile takes the height that frees up). `cap`: the
// most of the panel's height the row may take, for short or very wide windows.
// `left`: share of the bottom row the lines tile takes; never half, since an
// even split looked static.
const LAYOUTS = [
  { bottom: 19.2, cap: 36, left: 42 },
  { bottom: 25.2, cap: 46, left: 63 },
  { bottom: 23.4, cap: 43, left: 35 },
];
// Width of each line, per layout, in percent.
const LINES = [[94, 100, 86], [72, 84, 62], [58, 70, 74], [46, 52, 42], [30, 44, 52], [18, 26, 22]];
// Column heights in percent, newest (rightmost) first; each layout shifts them a little.
const COLUMNS = [92, 60, 48, 70, 38, 56, 30, 64];
const height = (i, step) => (i === 0 ? [92, 88, 100][step] : COLUMNS[i] + [0, 12, -8][(i + step) % 3]);
const INTERVAL = 5500;
const MOVE = 'duration-[1100ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none';
const TILE = 'relative min-h-0 min-w-0 overflow-hidden rounded-xl bg-primary-foreground/12';

export function AuthPanel({ className }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => setStep(s => (s + 1) % LAYOUTS.length), INTERVAL);
    return () => clearInterval(timer);
  }, []);

  const { bottom, cap, left } = LAYOUTS[step];
  return (
    <div
      aria-hidden="true"
      // On narrow screens the panel is a short band and shows the type alone.
      className={cn('grid grid-rows-1 gap-2 bg-primary p-3 transition-[grid-template-rows] md:[grid-template-rows:var(--rows)]', MOVE, className)}
      style={{ '--rows': `minmax(0, 1fr) min(${bottom}vw, ${cap}%)` }}
    >
      <div className={TILE}>
        <TypeBackdrop className="[--type-bg:transparent] [--type-opacity:0.6] [--type-size:min(8vw,2.25rem)] [--type-stroke:var(--primary-foreground)] md:[--type-size:4.4vw]" />
      </div>

      <div
        className={cn('hidden min-h-0 gap-2 transition-[grid-template-columns] md:grid', MOVE)}
        style={{ gridTemplateColumns: `minmax(0, ${left}fr) minmax(0, ${100 - left}fr)` }}
      >
        <div className={cn(TILE, 'flex flex-col gap-2 p-4')}>
          {LINES.map((widths, i) => (
            <div key={i}
              className={cn('min-h-0 flex-1 rounded-full transition-[width]', MOVE, i === 0 ? 'bg-primary-foreground' : 'bg-primary-foreground/50')}
              style={{ width: `${widths[step]}%` }} />
          ))}
        </div>
        <div className={TILE}>
          {/* A fixed number of columns share the tile's width, each half as
              thick as its share, so thickness and spacing change together
              and evenly as the tile widens or narrows. */}
          <div className="absolute inset-4 flex flex-row-reverse items-end">
            {COLUMNS.map((_, i) => (
              <div key={i} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <div
                  className={cn('w-1/2 rounded-full transition-[height]', MOVE, i === 0 ? 'bg-primary-foreground' : 'bg-primary-foreground/50')}
                  style={{ height: `${height(i, step)}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
