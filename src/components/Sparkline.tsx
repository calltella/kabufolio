import React from 'react';

interface SparklineProps {
  values?: number[];
  isUp: boolean;
}

export const Sparkline: React.FC<SparklineProps> = ({ values, isUp }) => {
  if (!values || values.length < 2) {
    return <span className="sparkline-placeholder">—</span>;
  }

  const w = 68;
  const h = 24;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const d = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="sparkline-svg" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke={isUp ? '#0D9488' : '#E11D48'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
