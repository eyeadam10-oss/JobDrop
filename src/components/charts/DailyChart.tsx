import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useElementWidth } from '@/hooks/useElementWidth';
import { cx, formatCount, formatDay } from '@/lib/utils';

export interface DailyPoint {
  /** ISO date, e.g. "2026-12-17". */
  day: string;
  value: number;
}

interface Props {
  points: DailyPoint[];
  /** "area" for a trend line, "column" for one bar per day. */
  variant: 'area' | 'column';
  /** What a value counts, plural, e.g. "visits". */
  unit: string;
  /** Read out to screen readers and used as the data table's caption. */
  title: string;
  /** Plays the draw-in animation once true (e.g. when scrolled into view). */
  play?: boolean;
  height?: number;
}

const TOP = 20;
const BOTTOM = 28;
const CHAR_WIDTH = 7; // approximate width of one 11-12px label character
const MAX_BAR = 24;

/** Whole-number axis ticks that cover `max`, e.g. 0 / 5 / 10 / 15. */
function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude);
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) ticks.push(value);
  return ticks;
}

/** A single-series chart of one value per day, with a crosshair tooltip on hover and arrow-key reading. */
export function DailyChart({ points, variant, unit, title, play = true, height = 220 }: Props) {
  const [setContainer, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const count = points.length;
  const values = points.map((point) => point.value);
  const ticks = niceTicks(Math.max(0, ...values));
  const top = ticks[ticks.length - 1];
  const last = points[count - 1];

  const left = Math.max(...ticks.map((tick) => formatCount(tick).length)) * CHAR_WIDTH + 10;
  const right = variant === 'area' && last ? formatCount(last.value).length * CHAR_WIDTH + 14 : 8;
  const plotWidth = Math.max(40, width - left - right);
  const plotHeight = height - TOP - BOTTOM;
  const baseline = TOP + plotHeight;

  const slot = plotWidth / Math.max(1, count);
  const xAt = (index: number) => (variant === 'column' ? left + slot * (index + 0.5) : left + (count > 1 ? (plotWidth * index) / (count - 1) : plotWidth / 2));
  const yAt = (value: number) => TOP + plotHeight - (value / top) * plotHeight;

  // Day labels: as many as fit without crowding, always including today.
  const labelEvery = Math.max(1, Math.ceil(64 / (variant === 'column' ? slot : plotWidth / Math.max(1, count - 1))));
  const labelled = points.map((_, index) => (count - 1 - index) % labelEvery === 0);

  const indexAtPointer = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const raw = variant === 'column' ? Math.floor(x / slot) : Math.round((x / plotWidth) * (count - 1));
    return Math.min(count - 1, Math.max(0, raw));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: Math.min(count - 1, (active ?? -1) + 1),
      ArrowLeft: Math.max(0, (active ?? count) - 1),
      Home: 0,
      End: count - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
    } else if (event.key === 'Escape') {
      setActive(null);
    }
  };

  if (count === 0) return null;

  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${xAt(index).toFixed(1)},${yAt(point.value).toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${xAt(count - 1).toFixed(1)},${baseline} L${xAt(0).toFixed(1)},${baseline} Z`;
  const barWidth = Math.max(2, Math.min(MAX_BAR, slot - 4));
  const activePoint = active === null ? null : points[active];
  const tooltipX = active === null ? 0 : Math.min(width - 72, Math.max(72, xAt(active)));

  return (
    <div
      ref={setContainer}
      tabIndex={0}
      role="group"
      aria-label={`${title}. Use the left and right arrow keys to read each day.`}
      onKeyDown={onKeyDown}
      onFocus={() => setActive((current) => current ?? count - 1)}
      onBlur={() => setActive(null)}
      className="relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60"
    >
      <svg width={width} height={height} aria-hidden="true" className="block overflow-visible">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={left + plotWidth} y1={yAt(tick)} y2={yAt(tick)} className="stroke-ink-200 dark:stroke-ink-800" strokeWidth={1} />
            <text x={left - 8} y={yAt(tick) + 4} textAnchor="end" className="fill-ink-500 text-[11px] tabular-nums dark:fill-ink-400">
              {formatCount(tick)}
            </text>
          </g>
        ))}

        {points.map(
          (point, index) =>
            labelled[index] && (
              <text
                key={point.day}
                x={xAt(index)}
                y={height - 8}
                textAnchor={variant === 'area' && index === 0 ? 'start' : 'middle'}
                className="fill-ink-500 text-[11px] dark:fill-ink-400"
              >
                {formatDay(point.day)}
              </text>
            ),
        )}

        {variant === 'area' ? (
          <>
            <path d={areaPath} className={cx('fill-accent-500/10 transition-opacity duration-1000', play ? 'opacity-100' : 'opacity-0')} />
            <path
              d={linePath}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={play ? 0 : 1}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className="stroke-accent-600 transition-[stroke-dashoffset] duration-[1400ms] ease-out dark:stroke-accent-400"
            />
            {active !== null && <line x1={xAt(active)} x2={xAt(active)} y1={TOP} y2={baseline} strokeWidth={1} className="stroke-ink-400 dark:stroke-ink-500" />}
            {/* End marker with a ring in the card colour, and its value. */}
            <circle
              cx={xAt(active ?? count - 1)}
              cy={yAt(points[active ?? count - 1].value)}
              r={4}
              strokeWidth={2}
              className={cx('fill-accent-600 stroke-white transition-opacity dark:fill-accent-400 dark:stroke-ink-900', play ? 'opacity-100' : 'opacity-0')}
            />
            <text x={xAt(count - 1) + 9} y={yAt(last.value) + 4} className="fill-ink-700 text-xs font-semibold dark:fill-ink-200">
              {formatCount(last.value)}
            </text>
          </>
        ) : (
          points.map((point, index) => {
            if (point.value <= 0) return null;
            const x = xAt(index) - barWidth / 2;
            const y = yAt(point.value);
            const r = Math.min(4, barWidth / 2, baseline - y);
            return (
              <path
                key={point.day}
                d={`M${x},${baseline} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + barWidth - r},${y} Q${x + barWidth},${y} ${x + barWidth},${y + r} L${x + barWidth},${baseline} Z`}
                style={{ transformBox: 'fill-box', transformOrigin: 'bottom', transform: play ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${index * 30}ms` }}
                className={cx(
                  'transition-[transform,fill] duration-700 ease-out',
                  active === index ? 'fill-accent-400 dark:fill-accent-300' : 'fill-accent-600 dark:fill-accent-400',
                )}
              />
            );
          })
        )}

        {/* Hit area: the whole plot, so the pointer only has to be near a day. */}
        <rect
          x={left}
          y={TOP}
          width={plotWidth}
          height={plotHeight}
          fill="transparent"
          onPointerMove={(event) => setActive(indexAtPointer(event))}
          onPointerDown={(event) => setActive(indexAtPointer(event))}
          onPointerLeave={() => setActive(null)}
        />
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-ink-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur dark:border-ink-700 dark:bg-ink-950/95"
          style={{ left: tooltipX }}
          aria-hidden="true"
        >
          <p className="flex items-center gap-2 whitespace-nowrap text-sm">
            <span className="h-0.5 w-3 rounded-full bg-accent-600 dark:bg-accent-400" />
            <strong className="font-semibold text-ink-900 dark:text-white">{formatCount(activePoint.value)}</strong>
            <span className="text-ink-500 dark:text-ink-400">{unit}</span>
          </p>
          <p className="mt-0.5 whitespace-nowrap text-xs text-ink-500 dark:text-ink-400">{formatDay(activePoint.day, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {activePoint ? `${formatDay(activePoint.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${formatCount(activePoint.value)} ${unit}` : ''}
      </p>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.day}>
              <th scope="row">{formatDay(point.day, { weekday: 'long', day: 'numeric', month: 'long' })}</th>
              <td>{point.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
