import React, { useState } from 'react';
import type { CurrencyCode } from '../types';
import { ALLOCATION_COLORS, formatMoney } from '../utils/format';

export interface AllocationSlice {
  id: string;
  symbol: string;
  name: string;
  value: number;
  weight: number;
  currency: CurrencyCode;
  accountType: string;
  category: 'jp_stock' | 'us_stock' | 'fund';
}

export interface BreakdownItem {
  key: string;
  label: string;
  value: number;
  ratio: number;
  color: string;
  count: number;
}

interface AllocationChartProps {
  slices: AllocationSlice[];
  totalValue: number;
  displayCurrency: CurrencyCode;
  jpyRatio: number;
  usdRatio: number;
  categoryBreakdown: BreakdownItem[];
  accountBreakdown: BreakdownItem[];
  onSelectSymbol?: (symbol: string) => void;
}

export const AllocationChart: React.FC<AllocationChartProps> = ({
  slices,
  totalValue,
  displayCurrency,
  jpyRatio,
  usdRatio,
  categoryBreakdown,
  accountBreakdown,
  onSelectSymbol,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (slices.length === 0 || totalValue <= 0) {
    return (
      <div className="empty-portfolio">
        <h3>資産配分データがありません</h3>
        <p>
          「保有銘柄」ページから日本株・米株・投資信託を登録すると、銘柄別の構成比ドーナツチャート、カテゴリー比率、口座区分別の内訳が自動表示されます。
        </p>
      </div>
    );
  }

  const sorted = [...slices].sort((a, b) => b.value - a.value);
  const grouped =
    sorted.length > 10
      ? [
          ...sorted.slice(0, 9),
          {
            id: '__other__',
            symbol: 'その他',
            name: `他 ${sorted.length - 9} 銘柄`,
            value: sorted.slice(9).reduce((s, x) => s + x.value, 0),
            weight: sorted.slice(9).reduce((s, x) => s + x.weight, 0),
            currency: displayCurrency,
            accountType: 'その他',
            category: 'fund' as const,
          },
        ]
      : sorted;

  const size = 240;
  const strokeWidth = 34;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;
  const segments = grouped.map((item, idx) => {
    const pct = item.weight / 100;
    const dashLen = pct * circumference;
    const dashOffset = -cumulativePct * circumference;
    cumulativePct += pct;
    return {
      ...item,
      color: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
      dashLen,
      dashOffset,
    };
  });

  const active = segments.find((s) => s.id === hoveredId) || null;

  return (
    <div className="allocation-page-grid">
      {/* Left: Holdings Composition Donut + Legend */}
      <section className="surface-card" aria-label="銘柄別の構成比">
        <div className="card-header">
          <h2 className="card-title">銘柄別ポートフォリオ構成比</h2>
          <span className="card-meta tabular">全 {slices.length} 銘柄</span>
        </div>

        <div className="allocation-donut-layout">
          <div className="donut-wrap donut-wrap-lg">
            <svg
              viewBox={`0 0 ${size} ${size}`}
              className="donut-svg"
              role="img"
              aria-label="銘柄別資産配分チャート"
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#ECEEEB"
                strokeWidth={strokeWidth}
              />
              {segments.map((seg) => (
                <circle
                  key={seg.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredId === seg.id ? strokeWidth + 5 : strokeWidth}
                  strokeDasharray={`${Math.max(seg.dashLen - 1.5, 0)} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  className="donut-segment"
                  onMouseEnter={() => setHoveredId(seg.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              ))}
            </svg>

            <div className="donut-center">
              <span className="donut-center-label">{active ? active.symbol : '総評価額'}</span>
              <strong className="donut-center-val donut-center-val-lg tabular">
                {active
                  ? `${active.weight.toFixed(1)}%`
                  : formatMoney(totalValue, displayCurrency, { compact: true })}
              </strong>
              {active && (
                <span className="donut-center-sub tabular">
                  {formatMoney(active.value, displayCurrency, { compact: true })}
                </span>
              )}
            </div>
          </div>

          <ul className="allocation-legend allocation-legend-full">
            {segments.map((seg) => (
              <li
                key={seg.id}
                className={`legend-row ${hoveredId === seg.id ? 'active' : ''}`}
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (seg.id !== '__other__' && onSelectSymbol) {
                    onSelectSymbol(seg.symbol);
                  }
                }}
              >
                <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                <span className="legend-name" title={seg.name}>
                  <strong className="tabular">{seg.symbol}</strong>
                  <small>{seg.name}</small>
                </span>
                <span className="legend-val tabular">
                  {formatMoney(seg.value, displayCurrency)}
                </span>
                <span className="legend-pct tabular">{seg.weight.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Right: Category, Account, and Currency Breakdown Cards */}
      <div className="allocation-side-stack">
        <section className="surface-card" aria-label="資産カテゴリー別配分">
          <div className="card-header">
            <h2 className="card-title">カテゴリー別（日本株・米株・投資信託）</h2>
          </div>
          <div className="breakdown-body">
            <div className="currency-bar bar-lg">
              {categoryBreakdown.map((item) => (
                <div
                  key={item.key}
                  style={{ width: `${item.ratio}%`, backgroundColor: item.color }}
                  title={`${item.label}: ${item.ratio.toFixed(1)}%`}
                />
              ))}
            </div>
            <ul className="breakdown-list">
              {categoryBreakdown.map((item) => (
                <li key={item.key} className="breakdown-item">
                  <div className="breakdown-item-left">
                    <span className="legend-dot" style={{ backgroundColor: item.color }} />
                    <strong>{item.label}</strong>
                    <small>{item.count} 銘柄</small>
                  </div>
                  <div className="breakdown-item-right tabular">
                    <span>{formatMoney(item.value, displayCurrency)}</span>
                    <strong>{item.ratio.toFixed(1)}%</strong>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="surface-card" aria-label="口座区分別配分">
          <div className="card-header">
            <h2 className="card-title">口座区分別（NISA・iDeCo・特定・一般）</h2>
          </div>
          <div className="breakdown-body">
            <div className="currency-bar bar-lg">
              {accountBreakdown.map((item) => (
                <div
                  key={item.key}
                  style={{ width: `${item.ratio}%`, backgroundColor: item.color }}
                  title={`${item.label}: ${item.ratio.toFixed(1)}%`}
                />
              ))}
            </div>
            <ul className="breakdown-list">
              {accountBreakdown.map((item) => (
                <li key={item.key} className="breakdown-item">
                  <div className="breakdown-item-left">
                    <span className="legend-dot" style={{ backgroundColor: item.color }} />
                    <strong>{item.label}</strong>
                    <small>{item.count} 銘柄</small>
                  </div>
                  <div className="breakdown-item-right tabular">
                    <span>{formatMoney(item.value, displayCurrency)}</span>
                    <strong>{item.ratio.toFixed(1)}%</strong>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="surface-card" aria-label="通貨別比率">
          <div className="card-header">
            <h2 className="card-title">通貨別比率</h2>
          </div>
          <div className="breakdown-body">
            <div className="currency-mix-header">
              <span>日本円 (JPY) / 米ドル (USD)</span>
              <span className="tabular">
                {jpyRatio.toFixed(1)}% / {usdRatio.toFixed(1)}%
              </span>
            </div>
            <div className="currency-bar bar-lg">
              <div className="currency-bar-jpy" style={{ width: `${jpyRatio}%` }} />
              <div className="currency-bar-usd" style={{ width: `${usdRatio}%` }} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
