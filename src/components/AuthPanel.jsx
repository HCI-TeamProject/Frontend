// Decorative green panel beside the login form: three tiles in fixed places
// (flowing type on top, horizontal lines bottom left, columns bottom right).
// Every few seconds the borders between them drift and the shapes resize with
// them. The lines and columns are an abstract nod to contribution bars and the
// activity timeline, not real data. Pointing at a tile jumps to the layout in
// which that tile is the big one, so it grows exactly as much as it does on its
// own (scaling it would cover its neighbours and clip at the panel's edge). The
// drift waits until the pointer leaves and carries on from there.
// Still for people who ask for reduced motion.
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
// The layout in which each tile is the big one: the shortest bottom row gives
// the type the most room; the other two give the bottom row more height and
// most of its width to the lines or the columns.
const FOCUS = { type: 0, lines: 1, columns: 2 };
const INTERVAL = 5500;
const EASE = 'ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none';
// The slow drift, and a quicker move that answers the pointer.
const MOVE = `duration-[1100ms] ${EASE}`;
const QUICK = `duration-500 ${EASE}`;
const TILE = 'relative min-h-0 min-w-0 overflow-hidden rounded-xl bg-primary-foreground/12 transition-colors duration-300';
const TILE_ON = 'bg-primary-foreground/18';

export function AuthPanel({ className }) {
  const [step, setStep] = useState(0);
  // The tile under the pointer, and whether the last change came from the pointer.
  const [focus, setFocus] = useState(null);
  const [quick, setQuick] = useState(false);

  useEffect(() => {
    if (focus || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => { setQuick(false); setStep(s => (s + 1) % LAYOUTS.length); }, INTERVAL);
    return () => clearInterval(timer);
  }, [focus]);

  const point = tile => ({
    onMouseEnter: () => { setQuick(true); setFocus(tile); setStep(FOCUS[tile]); },
    onMouseLeave: () => { setQuick(true); setFocus(f => (f === tile ? null : f)); },
  });
  const { bottom, cap, left } = LAYOUTS[step];
  const move = quick ? QUICK : MOVE;
  return (
    <div
      aria-hidden="true"
      // On narrow screens the panel is a short band and shows the type alone.
      className={cn('grid grid-rows-1 gap-2 bg-primary p-3 transition-[grid-template-rows] md:[grid-template-rows:var(--rows)]', move, className)}
      style={{ '--rows': `minmax(0, 1fr) min(${bottom}vw, ${cap}%)` }}
    >
      <div className={cn(TILE, focus === 'type' && TILE_ON)} {...point('type')}>
        <TypeBackdrop className="[--type-bg:transparent] [--type-opacity:0.6] [--type-size:min(8vw,2.25rem)] [--type-stroke:var(--primary-foreground)] md:[--type-size:4.4vw]" />
      </div>

      <div
        className={cn('hidden min-h-0 gap-2 transition-[grid-template-columns] md:grid', move)}
        style={{ gridTemplateColumns: `minmax(0, ${left}fr) minmax(0, ${100 - left}fr)` }}
      >
        <div className={cn(TILE, 'flex flex-col gap-2 p-4', focus === 'lines' && TILE_ON)} {...point('lines')}>
          {LINES.map((widths, i) => (
            <div key={i}
              className={cn('min-h-0 flex-1 rounded-full transition-[width]', move, i === 0 ? 'bg-primary-foreground' : 'bg-primary-foreground/50')}
              style={{ width: `${widths[step]}%` }} />
          ))}
        </div>
        <div className={cn(TILE, focus === 'columns' && TILE_ON)} {...point('columns')}>
          {/* A fixed number of columns share the tile's width, each half as
              thick as its share, so thickness and spacing change together
              and evenly as the tile widens or narrows. */}
          <div className="absolute inset-4 flex flex-row-reverse items-end">
            {COLUMNS.map((_, i) => (
              <div key={i} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <div
                  className={cn('w-1/2 rounded-full transition-[height]', move, i === 0 ? 'bg-primary-foreground' : 'bg-primary-foreground/50')}
                  style={{ height: `${height(i, step)}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
