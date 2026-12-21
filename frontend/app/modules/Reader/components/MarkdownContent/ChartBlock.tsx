import {BarChart3} from 'lucide-react';
import {useMemo, useState} from 'react';
import {cn} from 'tailwind-variants';

import {toFaNumber} from '@utils/number';

import type {ThemeTokens} from './InteractiveBlocks';
import type {ParsedChart} from './interactiveParsers';

const DEFAULT_PALETTE = [
  '#2563eb', // blue
  '#ea580c', // orange
  '#0d9488', // teal
  '#7c3aed', // violet
  '#e11d48', // rose
  '#ca8a04' // amber
];

function formatValue(v: number, unit?: string): string {
  const rounded = Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100;
  const str = toFaNumber(rounded);
  return unit ? `${str} ${unit}` : str;
}

function niceTicks(maxVal: number, minVal: number): {min: number; max: number; ticks: number[]} {
  const lo = Math.min(0, minVal);
  const hi = maxVal <= lo ? lo + 10 : maxVal;
  const span = hi - lo;
  const stepCount = 4;
  const rawStep = span / stepCount;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = niceMin; t <= niceMax + step * 0.001; t += step) {
    ticks.push(Math.round(t * 1000) / 1000);
  }
  return {min: niceMin, max: niceMax, ticks};
}

/**
 * Interactive pure-SVG chart renderer for fenced ` ```chart ` JSON blocks.
 * Supports bar, line, and area charts with hover/tap tooltips and toggleable legend series.
 */
export function ChartBlock({chart, tokens}: {chart: ParsedChart; tokens: ThemeTokens}) {
  const [hidden, setHidden] = useState<Set<number>>(() => new Set());
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const visibleSeries = useMemo(
    () =>
      chart.series
        .map((s, idx) => ({
          ...s,
          idx,
          color: s.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]
        }))
        .filter((s) => !hidden.has(s.idx)),
    [chart.series, hidden]
  );

  const toggleSeries = (idx: number) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else if (next.size < chart.series.length - 1) {
        next.add(idx);
      }
      return next;
    });
  };

  const {minVal, maxVal, ticks} = useMemo(() => {
    let minV = 0;
    let maxV = 0;
    for (const s of visibleSeries) {
      for (const v of s.values) {
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    if (maxV === minV) maxV = minV + 10;
    const computed = niceTicks(maxV * 1.05, minV);
    return {minVal: computed.min, maxVal: computed.max, ticks: computed.ticks};
  }, [visibleSeries]);

  const W = 680;
  const H = 300;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 52;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = chart.labels.length;

  const yPos = (v: number) => padT + plotH - ((v - minVal) / (maxVal - minVal || 1)) * plotH;
  const zeroY = yPos(0);

  const xCenter = (i: number) => {
    if (chart.type === 'bar') return padL + (i + 0.5) * (plotW / n);
    return n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW;
  };

  const groupW = plotW / n;
  const innerGroupW = Math.min(groupW * 0.72, 64);
  const barW = Math.max(
    6,
    (innerGroupW - (visibleSeries.length - 1) * 4) / Math.max(1, visibleSeries.length)
  );

  const labelStep = n > 12 ? Math.ceil(n / 8) : 1;

  return (
    <figure
      dir="rtl"
      className={cn(
        'my-7 overflow-hidden rounded-2xl border p-4 shadow-xs sm:p-5',
        tokens.lineBorder,
        tokens.surfaceBg
      )}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={cn('mb-1 flex items-center gap-1.5 text-xs font-bold', tokens.accentText)}>
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>نمودار تعاملی</span>
          </div>
          {chart.title && (
            <h4 className={cn('text-base font-bold leading-snug', tokens.textColor)}>{chart.title}</h4>
          )}
          {chart.subtitle && <p className={cn('mt-0.5 text-xs', tokens.mutedColor)}>{chart.subtitle}</p>}
        </div>
        {chart.series.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chart.series.map((s, idx) => {
              const color = s.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              const isHidden = hidden.has(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleSeries(idx)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition',
                    tokens.lineBorder,
                    isHidden ? 'opacity-40 line-through' : tokens.textColor
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{backgroundColor: color}}
                    aria-hidden="true"
                  />
                  <span>{s.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div dir="ltr" className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[420px] select-none"
          role="img"
          aria-label={chart.title ?? 'نمودار داده'}
          onMouseLeave={() => setActiveIdx(null)}
        >
          {/* Horizontal gridlines & Y ticks */}
          {ticks.map((t) => {
            const y = yPos(t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={t === 0 ? 0.25 : 0.1}
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                  className={tokens.mutedColor}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.75}
                  className={tokens.mutedColor}
                >
                  {toFaNumber(t)}
                </text>
              </g>
            );
          })}

          {/* Hover vertical guide */}
          {activeIdx !== null && (
            <rect
              x={
                chart.type === 'bar'
                  ? padL + activeIdx * groupW
                  : xCenter(activeIdx) - Math.max(12, groupW / 2)
              }
              y={padT}
              width={chart.type === 'bar' ? groupW : Math.max(24, groupW)}
              height={plotH}
              fill="currentColor"
              fillOpacity={0.05}
              className={tokens.textColor}
            />
          )}

          {/* Bars */}
          {chart.type === 'bar' &&
            chart.labels.map((_, i) => {
              const groupStart =
                xCenter(i) - (visibleSeries.length * barW + (visibleSeries.length - 1) * 4) / 2;
              return (
                <g key={i}>
                  {visibleSeries.map((s, si) => {
                    const v = s.values[i] ?? 0;
                    const yVal = yPos(v);
                    const y = Math.min(yVal, zeroY);
                    const h = Math.max(2, Math.abs(zeroY - yVal));
                    const x = groupStart + si * (barW + 4);
                    const isActive = activeIdx === i;
                    return (
                      <rect
                        key={s.idx}
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx={4}
                        fill={s.color}
                        fillOpacity={activeIdx === null || isActive ? 0.9 : 0.45}
                        className="transition-all duration-150"
                      />
                    );
                  })}
                </g>
              );
            })}

          {/* Lines & Areas */}
          {(chart.type === 'line' || chart.type === 'area') &&
            visibleSeries.map((s) => {
              const pts = s.values.map((v, i) => ({x: xCenter(i), y: yPos(v)}));
              const linePath = pts
                .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                .join(' ');
              const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
              return (
                <g key={s.idx}>
                  {chart.type === 'area' && <path d={areaPath} fill={s.color} fillOpacity={0.14} />}
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {pts.map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={activeIdx === i ? 5.5 : 3.5}
                      fill={s.color}
                      stroke="var(--reader-surface, var(--color-surface, #fff))"
                      strokeWidth={1.8}
                      className="transition-all duration-150"
                    />
                  ))}
                </g>
              );
            })}

          {/* X-axis labels */}
          {chart.labels.map((lbl, i) => {
            if (i % labelStep !== 0 && i !== n - 1) return null;
            return (
              <text
                key={i}
                x={xCenter(i)}
                y={padT + plotH + 18}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                fillOpacity={activeIdx === i ? 1 : 0.78}
                fontWeight={activeIdx === i ? 700 : 400}
                className={tokens.textColor}
              >
                {lbl.length > 16 ? `${lbl.slice(0, 15)}…` : lbl}
              </text>
            );
          })}

          {/* Axis titles */}
          {chart.xLabel && (
            <text
              x={padL + plotW / 2}
              y={H - 10}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight={600}
              fill="currentColor"
              fillOpacity={0.75}
              className={tokens.mutedColor}
            >
              {chart.xLabel}
            </text>
          )}
          {chart.yLabel && (
            <text
              x={14}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="11"
              fontWeight={600}
              fill="currentColor"
              fillOpacity={0.75}
              className={tokens.mutedColor}
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              {chart.yLabel}
            </text>
          )}

          {/* Invisible interactive hit columns */}
          {chart.labels.map((_, i) => (
            <rect
              key={i}
              x={chart.type === 'bar' ? padL + i * groupW : xCenter(i) - groupW / 2}
              y={padT}
              width={groupW}
              height={plotH + 24}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => setActiveIdx((prev) => (prev === i ? null : i))}
            />
          ))}
        </svg>
      </div>

      {/* Interactive readout bar (works nicely on both desktop hover & mobile tap) */}
      <div
        className={cn(
          'mt-2 flex min-h-9 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs',
          tokens.lineBorder,
          tokens.readerMode ? 'bg-[var(--reader-bg)]/60' : 'bg-paper/60'
        )}
      >
        {activeIdx === null ? (
          <span className={tokens.mutedColor}>
            برای دیدن مقدار دقیق هر نقطه، نشانگر را روی نمودار ببر یا روی آن لمس کن.
          </span>
        ) : (
          <>
            <span className={cn('font-bold', tokens.textColor)}>{chart.labels[activeIdx]}</span>
            <div className="flex flex-wrap items-center gap-3">
              {visibleSeries.map((s) => (
                <span key={s.idx} className={cn('inline-flex items-center gap-1.5', tokens.textColor)}>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{backgroundColor: s.color}}
                    aria-hidden="true"
                  />
                  <span className={tokens.mutedColor}>{s.name}:</span>
                  <strong className="font-bold">{formatValue(s.values[activeIdx] ?? 0, chart.unit)}</strong>
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </figure>
  );
}
