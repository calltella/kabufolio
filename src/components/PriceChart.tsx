import React, { useMemo, useState } from 'react';
import type { ChartPoint, ChartRange } from '../types';
import { formatChartDate, formatMoney, formatPercent } from '../utils/format';

interface PriceChartProps {
  points: ChartPoint[];
  currency: string;
  range: ChartRange;
  onRangeChange: (r: ChartRange) => void;
  loading?: boolean;
}

const RANGES: { key: ChartRange; label: string }[] = [
  { key: '5d', label: '5日' },
  { key: '1mo', label: '1ヶ月' },
  { key: '3mo', label: '3ヶ月' },
  { key: '6mo', label: '6ヶ月' },
  { key: '1y', label: '1年' },
];

export const PriceChart: React.FC<PriceChartProps> = ({
  points,
  currency,
  range,
  onRangeChange,
  loading = false,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const height = 240;
  const padTop = 18;
  const padRight = 14;
  const padBottom = 28;
  const padLeft = 64;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const chartCalc = useMemo(() => {
    if (!points || points.length < 2) return null;

    const closes = points.map((p) => p.close);
    const rawMin = Math.min(...closes);
    const rawMax = Math.max(...closes);
    const spread = rawMax - rawMin || rawMax * 0.02 || 1;
    const minVal = rawMin - spread * 0.08;
    const maxVal = rawMax + spread * 0.08;
    const rangeVal = maxVal - minVal;

    const coords = points.map((p, idx) => {
      const x = padLeft + (idx / (points.length - 1)) * innerW;
      const y = padTop + innerH - ((p.close - minVal) / rangeVal) * innerH;
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(2)},${c.y.toFixed(2)}`)
      .join(' ');

    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(2)},${(
      padTop + innerH
    ).toFixed(2)} L${coords[0].x.toFixed(2)},${(padTop + innerH).toFixed(2)} Z`;

    const firstClose = points[0].close;
    const lastClose = points[points.length - 1].close;
    const periodDiff = lastClose - firstClose;
    const periodPct = firstClose ? (periodDiff / firstClose) * 100 : 0;
    const isUp = periodDiff >= 0;

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const val = maxVal - ratio * rangeVal;
      const y = padTop + ratio * innerH;
      return { val, y };
    });

    const xTickIndices = [
      0,
      Math.floor((points.length - 1) * 0.33),
      Math.floor((points.length - 1) * 0.66),
      points.length - 1,
    ];
    const xTicks = Array.from(new Set(xTickIndices)).map((i) => ({
      x: coords[i].x,
      label: formatChartDate(points[i].time, range),
    }));

    return {
      coords,
      linePath,
      areaPath,
      periodDiff,
      periodPct,
      isUp,
      yTicks,
      xTicks,
    };
  }, [points, innerW, innerH, range]);

  const activeCoord =
    chartCalc && hoverIdx !== null && chartCalc.coords[hoverIdx]
      ? chartCalc.coords[hoverIdx]
      : null;

  const strokeColor = chartCalc?.isUp ? '#0D9488' : '#E11D48';

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!chartCalc) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(padLeft + innerW, relX));
    const ratio = (clamped - padLeft) / innerW;
    const idx = Math.round(ratio * (chartCalc.coords.length - 1));
    setHoverIdx(idx);
  };

  return (
    <div className="price-chart-wrapper">
      <div className="chart-toolbar">
        <div className="chart-range-tabs" role="tablist" aria-label="チャート期間">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              role="tab"
              aria-selected={range === r.key}
              className={`range-tab ${range === r.key ? 'active' : ''}`}
              onClick={() => onRangeChange(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="chart-hover-readout">
          {activeCoord ? (
            <>
              <span className="readout-date">
                {formatChartDate(activeCoord.point.time, range)}
              </span>
              <strong className="readout-price tabular">
                {formatMoney(activeCoord.point.close, currency)}
              </strong>
            </>
          ) : chartCalc ? (
            <span
              className={`period-return-badge tabular ${
                chartCalc.isUp ? 'is-up' : 'is-down'
              }`}
            >
              期間騰落 {formatMoney(chartCalc.periodDiff, currency, { signed: true })} (
              {formatPercent(chartCalc.periodPct)})
            </span>
          ) : null}
        </div>
      </div>

      <div className={`chart-canvas ${loading ? 'is-loading' : ''}`}>
        {chartCalc ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="chart-svg"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label="株価推移チャート"
          >
            <defs>
              <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {chartCalc.yTicks.map((tick, i) => (
              <g key={i}>
                <line
                  x1={padLeft}
                  x2={padLeft + innerW}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="#E5E7EB"
                  strokeDasharray={i === chartCalc.yTicks.length - 1 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="chart-axis-label tabular"
                >
                  {formatMoney(tick.val, currency)}
                </text>
              </g>
            ))}

            {chartCalc.xTicks.map((tick, i) => (
              <text
                key={i}
                x={tick.x}
                y={height - 6}
                textAnchor={
                  i === 0 ? 'start' : i === chartCalc.xTicks.length - 1 ? 'end' : 'middle'
                }
                className="chart-axis-label"
              >
                {tick.label}
              </text>
            ))}

            <path d={chartCalc.areaPath} fill="url(#priceAreaGrad)" />
            <path
              d={chartCalc.linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {activeCoord && (
              <g>
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={padTop}
                  y2={padTop + innerH}
                  stroke="#94A3B8"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="5"
                  fill="#FFFFFF"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                />
              </g>
            )}
          </svg>
        ) : (
          <div className="chart-empty">チャートデータを読み込み中...</div>
        )}
      </div>
    </div>
  );
};
