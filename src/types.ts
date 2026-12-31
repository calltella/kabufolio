import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'JPY' | 'USD';
export type AccountType = 'NISA' | 'iDeCo' | '特定' | '一般' | 'その他';
export type AssetType = 'stock' | 'fund';
export type ChartRange = '5d' | '1mo' | '3mo' | '6mo' | '1y';

export interface Holding {
  id: string;
  ownerId: string;
  symbol: string;
  name: string;
  assetType: AssetType;
  shares: number;
  avgCost: number;
  currency: CurrencyCode;
  accountType: AccountType;
  memo?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface HoldingInput {
  symbol: string;
  name: string;
  assetType: AssetType;
  shares: number;
  avgCost: number;
  currency: CurrencyCode;
  accountType: AccountType;
  memo?: string;
}

export interface WatchlistItem {
  id: string;
  ownerId: string;
  symbol: string;
  name: string;
  assetType: AssetType;
  currency: CurrencyCode;
  memo?: string;
  createdAt?: Timestamp | null;
}

export interface MarketIndexItem {
  symbol: string;
  label: string;
  unit: string;
  price: number | null;
  change: number;
  changePercent: number;
  marketTime: number | null;
}

export interface MarketOverview {
  items: MarketIndexItem[];
  usdJpyRate: number;
  fetchedAt: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  assetType?: AssetType;
  price: number | null;
  previousClose: number | null;
  change: number;
  changePercent: number;
  volume?: number | null;
  marketTime: number | null;
  sparkline: number[];
}

export interface FundMeta {
  netAssetsMillion?: number | null;
  trustFee?: string | null;
  totalReturn1y?: number | null;
  latestDividend?: number | null;
  settlementFrequency?: string | null;
}

export interface ChartPoint {
  time: number;
  close: number;
}

export interface StockChartData {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  assetType?: AssetType;
  price: number | null;
  previousClose: number | null;
  change: number;
  changePercent: number;
  dayHigh: number | null;
  dayLow: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  volume: number | null;
  marketTime: number | null;
  points: ChartPoint[];
  fundMeta?: FundMeta;
  range: ChartRange;
  fetchedAt: number;
}

export interface SearchResult {
  symbol: string;
  name: string;
  exchange: string;
  currency: CurrencyCode;
  assetType?: AssetType;
}
