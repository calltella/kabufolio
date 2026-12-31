import type { AssetType, CurrencyCode } from '../types';

export const ALLOCATION_COLORS = [
  '#0B5D4B',
  '#1D4ED8',
  '#A15C07',
  '#0369A1',
  '#4338CA',
  '#BE185D',
  '#4D7C0F',
  '#C2410C',
  '#58605C',
];

export const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,20}$/;
const JP_FUND_CODE_RE = /^(?=(?:.*\d){4,})[0-9A-Z]{8}$/;

export function isJapaneseFundCode(symbol: string): boolean {
  return JP_FUND_CODE_RE.test(symbol.trim().toUpperCase());
}

export function normalizeSymbol(raw: string, assetType?: AssetType): string {
  const trimmed = raw.trim().toUpperCase();
  if (assetType === 'fund' || isJapaneseFundCode(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}$/.test(trimmed)) {
    return `${trimmed}.T`;
  }
  return trimmed;
}

/**
 * Japanese mutual fund NAV (基準価額) is quoted per 10,000 units (1万口あたり).
 * Stocks/ETFs are quoted per 1 share.
 */
export function calcPositionAmount(
  unitPrice: number,
  quantity: number,
  assetType: AssetType
): number {
  const divisor = assetType === 'fund' ? 10000 : 1;
  return (unitPrice * quantity) / divisor;
}

export function convertCurrency(
  amount: number,
  from: string,
  to: CurrencyCode,
  usdJpyRate: number
): number {
  const src = from === 'JPY' ? 'JPY' : 'USD';
  if (src === to) return amount;
  if (src === 'USD' && to === 'JPY') return amount * usdJpyRate;
  if (src === 'JPY' && to === 'USD') return amount / usdJpyRate;
  return amount;
}

export function formatMoney(
  value: number | null | undefined,
  currency: string = 'JPY',
  options?: { signed?: boolean; compact?: boolean; decimals?: number }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const isJpy = currency === 'JPY';
  const sign = options?.signed ? (value > 0 ? '+' : value < 0 ? '-' : '') : value < 0 ? '-' : '';
  const abs = Math.abs(value);

  if (options?.compact && isJpy && abs >= 100000000) {
    return `${sign}¥${(abs / 100000000).toFixed(2)}億`;
  }

  const maxDecimals =
    options?.decimals !== undefined
      ? options.decimals
      : isJpy
      ? abs < 100
        ? 1
        : 0
      : 2;

  const formatted = abs.toLocaleString('ja-JP', {
    minimumFractionDigits: isJpy ? 0 : Math.min(2, maxDecimals),
    maximumFractionDigits: maxDecimals,
  });

  return `${sign}${isJpy ? '¥' : '$'}${formatted}`;
}

export function formatPriceRaw(value: number | null | undefined, currency: string = 'JPY'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const isJpy = currency === 'JPY';
  return value.toLocaleString('ja-JP', {
    minimumFractionDigits: isJpy ? (Number.isInteger(value) ? 0 : 1) : 2,
    maximumFractionDigits: isJpy ? 1 : 2,
  });
}

export function formatPercent(value: number | null | undefined, signed = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = signed ? (value > 0 ? '+' : value < 0 ? '-' : '') : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatShares(shares: number): string {
  if (!Number.isFinite(shares)) return '—';
  return shares.toLocaleString('ja-JP', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

export function formatQuantity(quantity: number, assetType: AssetType): string {
  return `${formatShares(quantity)} ${assetType === 'fund' ? '口' : '株'}`;
}

export function formatNetAssets(netAssetsMillion: number | null | undefined): string {
  if (netAssetsMillion === null || netAssetsMillion === undefined || !Number.isFinite(netAssetsMillion)) {
    return '—';
  }
  // netAssetsMillion is in 百万円 (1億円 = 100百万円, 1兆円 = 1,000,000百万円)
  const oku = Math.round(netAssetsMillion / 100);
  if (oku >= 10000) {
    const cho = Math.floor(oku / 10000);
    const remOku = oku % 10000;
    return `${cho}兆${remOku.toLocaleString('ja-JP')}億円`;
  }
  if (oku >= 1) {
    return `${oku.toLocaleString('ja-JP')}億円`;
  }
  return `${netAssetsMillion.toLocaleString('ja-JP')}百万円`;
}

export function formatVolume(volume: number | null | undefined): string {
  if (volume === null || volume === undefined || !Number.isFinite(volume)) return '—';
  if (volume >= 100_000_000) return `${(volume / 100_000_000).toFixed(2)}億`;
  if (volume >= 10_000) {
    return `${(volume / 10_000).toLocaleString('ja-JP', {
      maximumFractionDigits: volume >= 1_000_000 ? 0 : 1,
    })}万`;
  }
  if (volume >= 1_000) return `${(volume / 1_000).toFixed(1)}千`;
  return volume.toLocaleString('ja-JP');
}

export function formatDateTime(ts: number | null | undefined): string {
  if (!ts) return '';
  return new Date(ts).toLocaleString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatChartDate(ts: number, range: string): string {
  const d = new Date(ts);
  if (range === '5d') {
    return d.toLocaleDateString('ja-JP', {
      month: 'numeric',
      day: 'numeric',
    });
  }
  return d.toLocaleDateString('ja-JP', {
    year: range === '1y' ? 'numeric' : undefined,
    month: 'numeric',
    day: 'numeric',
  });
}
