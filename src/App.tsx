import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LineChart,
  LogIn,
  LogOut,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  AllocationChart,
  type AllocationSlice,
  type BreakdownItem,
} from './components/AllocationChart';
import { HoldingModal } from './components/HoldingModal';
import {
  DEFAULT_WATCHLIST_GROUP,
  parseWatchlistGroups,
  WatchlistGroupModal,
} from './components/WatchlistGroupModal';
import { PriceChart } from './components/PriceChart';
import { Sparkline } from './components/Sparkline';
import type {
  AccountType,
  AssetType,
  ChartRange,
  CurrencyCode,
  Holding,
  HoldingInput,
  MarketOverview,
  SearchResult,
  StockChartData,
  StockQuote,
  WatchlistItem,
} from './types';
import {
  calcPositionAmount,
  convertCurrency,
  formatDateTime,
  formatMoney,
  formatNetAssets,
  formatPercent,
  formatPriceRaw,
  formatQuantity,
  formatVolume,
  isJapaneseFundCode,
} from './utils/format';

type ActiveTab = 'holdings' | 'watchlist' | 'allocation' | 'quote';
type SortField = 'value' | 'pnl' | 'pnlPct' | 'dayChange';
type HoldingCategory = 'jp_stock' | 'us_stock' | 'fund';

const VALID_TABS = new Set<ActiveTab>(['holdings', 'watchlist', 'allocation', 'quote']);

function readTabFromHash(): ActiveTab {
  const raw = window.location.hash.replace(/^#\/?/, '') as ActiveTab;
  return VALID_TABS.has(raw) ? raw : 'holdings';
}

const HOLDING_CATEGORIES: { key: HoldingCategory; label: string; order: number; color: string }[] = [
  { key: 'jp_stock', label: '日本株', order: 0, color: '#0B5D4B' },
  { key: 'us_stock', label: '米株', order: 1, color: '#1D4ED8' },
  { key: 'fund', label: '投資信託', order: 2, color: '#A15C07' },
];

const ACCOUNT_COLORS: Record<AccountType, string> = {
  NISA: '#0B5D4B',
  iDeCo: '#0369A1',
  特定: '#1D4ED8',
  一般: '#0F766E',
  その他: '#58605C',
};

function getHoldingCategory(item: {
  assetType: AssetType;
  currency: CurrencyCode;
  symbol: string;
}): HoldingCategory {
  if (item.assetType === 'fund') return 'fund';
  if (item.currency === 'JPY' || item.symbol.endsWith('.T')) return 'jp_stock';
  return 'us_stock';
}

function getCategoryOrder(cat: HoldingCategory): number {
  if (cat === 'jp_stock') return 0;
  if (cat === 'us_stock') return 1;
  return 2;
}

const JAPANESE_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;

function resolveDisplayName(itemName: string, quoteName: string | undefined, symbol: string): string {
  if (itemName && JAPANESE_CHAR_RE.test(itemName)) return itemName;
  if (quoteName && JAPANESE_CHAR_RE.test(quoteName)) return quoteName;
  return itemName || quoteName || symbol;
}

const FEATURED_FUNDS: { symbol: string; name: string; currency: CurrencyCode; assetType: AssetType }[] = [
  { symbol: '0331418A', name: 'eMAXIS Slim オール・カントリー', currency: 'JPY', assetType: 'fund' },
  { symbol: '03311187', name: 'eMAXIS Slim 米国株式(S&P500)', currency: 'JPY', assetType: 'fund' },
  { symbol: '9I31123A', name: '楽天・プラス・オルカン', currency: 'JPY', assetType: 'fund' },
  { symbol: '89311199', name: 'SBI・V・S&P500', currency: 'JPY', assetType: 'fund' },
  { symbol: '04311181', name: 'iFreeNEXT FANG+', currency: 'JPY', assetType: 'fund' },
];

const FEATURED_STOCKS: { symbol: string; name: string; currency: CurrencyCode; assetType: AssetType }[] = [
  { symbol: '7203.T', name: 'トヨタ自動車', currency: 'JPY', assetType: 'stock' },
  { symbol: '6758.T', name: 'ソニーグループ', currency: 'JPY', assetType: 'stock' },
  { symbol: '8306.T', name: '三菱UFJ', currency: 'JPY', assetType: 'stock' },
  { symbol: '7974.T', name: '任天堂', currency: 'JPY', assetType: 'stock' },
  { symbol: 'AAPL', name: 'アップル', currency: 'USD', assetType: 'stock' },
  { symbol: 'NVDA', name: 'エヌビディア', currency: 'USD', assetType: 'stock' },
  { symbol: 'VOO', name: 'バンガード・S&P500 ETF', currency: 'USD', assetType: 'stock' },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    showStandaloneLink?: boolean;
  } | null>(null);
  const [appError, setAppError] = useState<string | null>(null);

  const [activeTab, setActiveTabState] = useState<ActiveTab>(() => readTabFromHash());
  const setActiveTab = useCallback((tab: ActiveTab) => {
    setActiveTabState(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveTabState(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const displayCurrency: CurrencyCode = 'JPY';

  // Firestore synced state
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [openWatchlistGroups, setOpenWatchlistGroups] = useState<Record<string, boolean>>({});
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [watchlistDeleteMode, setWatchlistDeleteMode] = useState(false);
  const [selectedDeleteIds, setSelectedDeleteIds] = useState<string[]>([]);
  const [deletingWatchlist, setDeletingWatchlist] = useState(false);
  const [savingHolding, setSavingHolding] = useState(false);

  // Market & live quotes state
  const [market, setMarket] = useState<MarketOverview | null>(null);
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [refreshing, setRefreshing] = useState(false);

  // Global search state
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Quote & Chart detail state
  const [selectedSymbol, setSelectedSymbol] = useState<string>('0331418A');
  const [chartRange, setChartRange] = useState<ChartRange>('1mo');
  const [chartData, setChartData] = useState<StockChartData | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  // Portfolio filtering & sorting
  const [assetFilter, setAssetFilter] = useState<'ALL' | HoldingCategory>('ALL');
  const [accountFilter, setAccountFilter] = useState<'ALL' | AccountType>('ALL');
  const [sortField, setSortField] = useState<SortField>('value');
  const [sortDesc, setSortDesc] = useState(true);

  // Holding Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHolding, setEditingHolding] = useState<Holding | null>(null);
  const [modalPrefill, setModalPrefill] = useState<{
    symbol: string;
    name: string;
    assetType?: AssetType;
    currency: CurrencyCode;
    currentPrice?: number | null;
  } | null>(null);

  // Auth listener + gated Firestore realtime subscriptions
  useEffect(() => {
    let unsubHoldings: Unsubscribe | null = null;
    let unsubWatchlist: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubHoldings?.();
      unsubWatchlist?.();
      unsubHoldings = null;
      unsubWatchlist = null;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setHoldings([]);
        setWatchlist([]);
        return;
      }

      setAuthBanner(null);

      const holdingsQuery = query(
        collection(db, 'holdings'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubHoldings = onSnapshot(
        holdingsQuery,
        (snap) => {
          const items: Holding[] = snap.docs.map((d) => {
            const data = d.data();
            const sym = String(data.symbol || '');
            const resolvedAssetType: AssetType =
              data.assetType === 'fund' || data.assetType === 'stock'
                ? data.assetType
                : isJapaneseFundCode(sym)
                ? 'fund'
                : 'stock';
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              symbol: sym,
              name: String(data.name || ''),
              assetType: resolvedAssetType,
              shares: Number(data.shares || 0),
              avgCost: Number(data.avgCost || 0),
              currency: resolvedAssetType === 'fund' ? 'JPY' : data.currency === 'USD' ? 'USD' : 'JPY',
              accountType: (['NISA', 'iDeCo', '特定', '一般', 'その他'].includes(data.accountType)
                ? data.accountType
                : '特定') as AccountType,
              memo: typeof data.memo === 'string' ? data.memo : '',
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          });
          setHoldings(items);
        },
        (err) => {
          setAppError('ポートフォリオの読み込み中にエラーが発生しました。');
          handleFirestoreError(err, OperationType.LIST, 'holdings');
        }
      );

      const watchlistQuery = query(
        collection(db, 'watchlist'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubWatchlist = onSnapshot(
        watchlistQuery,
        (snap) => {
          const items: WatchlistItem[] = snap.docs.map((d) => {
            const data = d.data();
            const sym = String(data.symbol || '');
            const resolvedAssetType: AssetType =
              data.assetType === 'fund' || data.assetType === 'stock'
                ? data.assetType
                : isJapaneseFundCode(sym)
                ? 'fund'
                : 'stock';
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              symbol: sym,
              name: String(data.name || ''),
              assetType: resolvedAssetType,
              currency: resolvedAssetType === 'fund' ? 'JPY' : data.currency === 'USD' ? 'USD' : 'JPY',
              memo: typeof data.memo === 'string' ? data.memo : '',
              createdAt: data.createdAt ?? null,
            };
          });
          setWatchlist(items);
        },
        (err) => {
          setAppError('ウォッチリストの読み込み中にエラーが発生しました。');
          handleFirestoreError(err, OperationType.LIST, 'watchlist');
        }
      );
    });

    return () => {
      unsubHoldings?.();
      unsubWatchlist?.();
      unsubAuth();
    };
  }, []);

  // All tracked symbols for batch quote fetching
  const trackedSymbols = useMemo(() => {
    const set = new Set<string>([
      ...FEATURED_FUNDS.map((f) => f.symbol),
      ...FEATURED_STOCKS.map((s) => s.symbol),
    ]);
    holdings.forEach((h) => set.add(h.symbol));
    watchlist.forEach((w) => set.add(w.symbol));
    return Array.from(set);
  }, [holdings, watchlist]);

  const fetchMarketAndQuotes = useCallback(async (symbols: string[]) => {
    setRefreshing(true);
    try {
      const [marketRes, quotesRes] = await Promise.all([
        fetch('/api/market/overview'),
        symbols.length > 0
          ? fetch(`/api/stocks/quotes?symbols=${encodeURIComponent(symbols.join(','))}`)
          : Promise.resolve(null),
      ]);

      if (marketRes.ok) {
        const mData: MarketOverview = await marketRes.json();
        setMarket(mData);
      }
      if (quotesRes && quotesRes.ok) {
        const qJson = await quotesRes.json();
        if (qJson.quotes) {
          setQuotes((prev) => ({ ...prev, ...qJson.quotes }));
        }
      }
    } catch {
      setAppError('最新価格の取得に失敗しました。更新ボタンで再試行してください。');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMarketAndQuotes(trackedSymbols);
    const interval = window.setInterval(() => {
      fetchMarketAndQuotes(trackedSymbols);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [trackedSymbols, fetchMarketAndQuotes]);

  // Fetch detailed quote/chart when selected symbol or range changes
  const fetchChart = useCallback(async (symbol: string, range: ChartRange) => {
    setChartLoading(true);
    setChartError(null);
    try {
      const res = await fetch(
        `/api/stocks/chart/${encodeURIComponent(symbol)}?range=${encodeURIComponent(range)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setChartError(data.error || '価格データの取得に失敗しました。');
        setChartData(null);
      } else {
        setChartData(data);
      }
    } catch {
      setChartError('通信エラーが発生しました。');
    } finally {
      setChartLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChart(selectedSymbol, chartRange);
  }, [selectedSymbol, chartRange, fetchChart]);

  // Global search autocomplete (stocks + Japanese mutual funds)
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(searchText.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Ensure authenticated helper (Deferred Sign-In on Save)
  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signInWithGoogle();
    if (!res.user) {
      if (res.errorMessage) {
        setAuthBanner({
          message: res.errorMessage,
          showStandaloneLink: res.needsStandaloneTab,
        });
      }
      return null;
    }
    setAuthBanner(null);
    return res.user;
  };

  const handleHeaderSignIn = async () => {
    await ensureSignedIn();
  };

  const handleSaveHolding = async (input: HoldingInput, editingId?: string) => {
    setSavingHolding(true);
    setAppError(null);
    try {
      const currentUser = await ensureSignedIn();
      if (!currentUser) return;

      const payload: Record<string, unknown> = {
        ownerId: currentUser.uid,
        symbol: input.symbol,
        name: input.name,
        assetType: input.assetType,
        shares: input.shares,
        avgCost: input.avgCost,
        currency: input.currency,
        accountType: input.accountType,
        memo: input.memo || '',
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        const ref = doc(db, 'holdings', editingId);
        await updateDoc(ref, {
          symbol: input.symbol,
          name: input.name,
          assetType: input.assetType,
          shares: input.shares,
          avgCost: input.avgCost,
          currency: input.currency,
          accountType: input.accountType,
          memo: input.memo || '',
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `holdings/${editingId}`));
      } else {
        await addDoc(collection(db, 'holdings'), {
          ...payload,
          createdAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'holdings'));
      }

      setModalOpen(false);
      setEditingHolding(null);
      setModalPrefill(null);
      setActiveTab('holdings');
    } catch {
      setAppError('保有銘柄の保存に失敗しました。権限または入力内容をご確認ください。');
    } finally {
      setSavingHolding(false);
    }
  };

  const handleDeleteHolding = async (holding: Holding) => {
    if (!window.confirm(`「${holding.name} (${holding.symbol})」をポートフォリオから削除しますか？`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'holdings', holding.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `holdings/${holding.id}`)
      );
    } catch {
      setAppError('保有銘柄の削除に失敗しました。');
    }
  };

  const handleSaveWatchlistGroups = async (updates: { id: string; group: string }[]) => {
    if (!user) return;
    await Promise.all(
      updates.map((u) =>
        updateDoc(doc(db, 'watchlist', u.id), { memo: u.group }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `watchlist/${u.id}`)
        )
      )
    );
  };

  const toggleWatchlistDeleteId = (id: string) => {
    setSelectedDeleteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const exitWatchlistDeleteMode = () => {
    setWatchlistDeleteMode(false);
    setSelectedDeleteIds([]);
  };

  const handleDeleteSelectedWatchlist = async () => {
    if (!user || selectedDeleteIds.length === 0) return;
    const targetIds = Array.from(new Set(selectedDeleteIds));
    if (
      !window.confirm(
        `選択した ${targetIds.length} 銘柄をウォッチリストから削除しますか？`
      )
    ) {
      return;
    }
    setDeletingWatchlist(true);
    setAppError(null);
    try {
      await Promise.all(
        targetIds.map((id) =>
          deleteDoc(doc(db, 'watchlist', id)).catch((err) =>
            handleFirestoreError(err, OperationType.DELETE, `watchlist/${id}`)
          )
        )
      );
      exitWatchlistDeleteMode();
    } catch {
      setAppError('ウォッチリストの削除に失敗しました。');
    } finally {
      setDeletingWatchlist(false);
    }
  };

  const handleToggleWatchlist = async (item: {
    symbol: string;
    name: string;
    assetType: AssetType;
    currency: CurrencyCode;
  }) => {
    setAppError(null);
    const existing = watchlist.find((w) => w.symbol === item.symbol);
    if (existing) {
      try {
        await deleteDoc(doc(db, 'watchlist', existing.id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `watchlist/${existing.id}`)
        );
      } catch {
        setAppError('ウォッチリストからの削除に失敗しました。');
      }
      return;
    }

    try {
      const currentUser = await ensureSignedIn();
      if (!currentUser) return;
      await addDoc(collection(db, 'watchlist'), {
        ownerId: currentUser.uid,
        symbol: item.symbol,
        name: item.name.slice(0, 120),
        assetType: item.assetType,
        currency: item.assetType === 'fund' || item.currency === 'JPY' ? 'JPY' : 'USD',
        memo: '',
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'watchlist'));
    } catch {
      setAppError('ウォッチリストへの追加に失敗しました。');
    }
  };

  const openQuoteView = (symbol: string) => {
    setSelectedSymbol(symbol);
    setActiveTab('quote');
    setSearchOpen(false);
  };

  const openAddModal = (prefill?: {
    symbol: string;
    name: string;
    assetType?: AssetType;
    currency: CurrencyCode;
    currentPrice?: number | null;
  }) => {
    setEditingHolding(null);
    setModalPrefill(prefill ?? null);
    setModalOpen(true);
  };

  const openEditModal = (holding: Holding) => {
    setModalPrefill(null);
    setEditingHolding(holding);
    setModalOpen(true);
  };

  // Portfolio calculations (accurately handles 10,000-unit NAV for mutual funds & live USD/JPY rate)
  const usdJpyRate = market?.usdJpyRate || 155;

  const enrichedHoldings = useMemo(() => {
    const raw = holdings.map((h) => {
      const q = quotes[h.symbol];
      const livePrice = q?.price ?? h.avgCost;
      const dayChangePerUnit = q?.change ?? 0;
      const dayChangePct = q?.changePercent ?? 0;

      const nativeValue = calcPositionAmount(livePrice, h.shares, h.assetType);
      const nativeCost = calcPositionAmount(h.avgCost, h.shares, h.assetType);
      const nativeDayChange = calcPositionAmount(dayChangePerUnit, h.shares, h.assetType);

      const valueDisplay = convertCurrency(nativeValue, h.currency, displayCurrency, usdJpyRate);
      const costDisplay = convertCurrency(nativeCost, h.currency, displayCurrency, usdJpyRate);
      const pnlDisplay = valueDisplay - costDisplay;
      const pnlPct = costDisplay > 0 ? (pnlDisplay / costDisplay) * 100 : 0;
      const dayChangeDisplay = convertCurrency(
        nativeDayChange,
        h.currency,
        displayCurrency,
        usdJpyRate
      );

      return {
        holding: h,
        category: getHoldingCategory(h),
        quote: q,
        livePrice,
        dayChangePct,
        valueDisplay,
        costDisplay,
        pnlDisplay,
        pnlPct,
        dayChangeDisplay,
      };
    });

    const totalVal = raw.reduce((sum, r) => sum + r.valueDisplay, 0);
    return raw.map((r) => ({
      ...r,
      weight: totalVal > 0 ? (r.valueDisplay / totalVal) * 100 : 0,
    }));
  }, [holdings, quotes, displayCurrency, usdJpyRate]);

  const portfolioSummary = useMemo(() => {
    const totalValue = enrichedHoldings.reduce((s, r) => s + r.valueDisplay, 0);
    const totalCost = enrichedHoldings.reduce((s, r) => s + r.costDisplay, 0);
    const totalPnl = totalValue - totalCost;
    const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    const totalDayChange = enrichedHoldings.reduce((s, r) => s + r.dayChangeDisplay, 0);
    const prevValue = totalValue - totalDayChange;
    const totalDayChangePct = prevValue > 0 ? (totalDayChange / prevValue) * 100 : 0;

    let jpyValue = 0;
    let usdValue = 0;
    let stockValue = 0;
    let fundValue = 0;
    for (const r of enrichedHoldings) {
      if (r.holding.currency === 'JPY') jpyValue += r.valueDisplay;
      else usdValue += r.valueDisplay;
      if (r.holding.assetType === 'fund') fundValue += r.valueDisplay;
      else stockValue += r.valueDisplay;
    }

    return {
      totalValue,
      totalCost,
      totalPnl,
      totalPnlPct,
      totalDayChange,
      totalDayChangePct,
      jpyRatio: totalValue > 0 ? (jpyValue / totalValue) * 100 : 0,
      usdRatio: totalValue > 0 ? (usdValue / totalValue) * 100 : 0,
      stockRatio: totalValue > 0 ? (stockValue / totalValue) * 100 : 0,
      fundRatio: totalValue > 0 ? (fundValue / totalValue) * 100 : 0,
    };
  }, [enrichedHoldings]);

  const visibleHoldings = useMemo(() => {
    const filtered = enrichedHoldings.filter((r) => {
      if (assetFilter !== 'ALL' && r.category !== assetFilter) return false;
      if (accountFilter !== 'ALL' && r.holding.accountType !== accountFilter) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const catDiff = getCategoryOrder(a.category) - getCategoryOrder(b.category);
      if (catDiff !== 0) return catDiff;

      let diff = 0;
      if (sortField === 'value') diff = a.valueDisplay - b.valueDisplay;
      else if (sortField === 'pnl') diff = a.pnlDisplay - b.pnlDisplay;
      else if (sortField === 'pnlPct') diff = a.pnlPct - b.pnlPct;
      else if (sortField === 'dayChange') diff = a.dayChangePct - b.dayChangePct;
      return sortDesc ? -diff : diff;
    });
  }, [enrichedHoldings, assetFilter, accountFilter, sortField, sortDesc]);

  const groupedHoldings = useMemo(() => {
    return HOLDING_CATEGORIES.map((cat) => {
      const rows = visibleHoldings.filter((r) => r.category === cat.key);
      const subtotalValue = rows.reduce((s, r) => s + r.valueDisplay, 0);
      const subtotalPnl = rows.reduce((s, r) => s + r.pnlDisplay, 0);
      return {
        ...cat,
        rows,
        subtotalValue,
        subtotalPnl,
      };
    }).filter((g) => g.rows.length > 0);
  }, [visibleHoldings]);

  const watchlistGroups = useMemo(() => {
    const names = new Set<string>();
    watchlist.forEach((w) => {
      parseWatchlistGroups(w.memo).forEach((g) => names.add(g));
    });
    return Array.from(names).sort((a, b) => {
      if (a === DEFAULT_WATCHLIST_GROUP) return 1;
      if (b === DEFAULT_WATCHLIST_GROUP) return -1;
      return a.localeCompare(b, 'ja');
    });
  }, [watchlist]);

  const groupedWatchlist = useMemo(() => {
    return watchlistGroups
      .map((label) => ({
        key: label,
        label,
        items: watchlist
          .filter((w) => parseWatchlistGroups(w.memo).includes(label))
          .sort((a, b) => a.symbol.localeCompare(b.symbol)),
      }))
      .filter((g) => g.items.length > 0);
  }, [watchlist, watchlistGroups]);

  const allocationSlices: AllocationSlice[] = useMemo(
    () =>
      enrichedHoldings.map((r) => ({
        id: r.holding.id,
        symbol: r.holding.symbol,
        name: r.holding.name,
        value: r.valueDisplay,
        weight: r.weight,
        currency: r.holding.currency,
        accountType: r.holding.accountType,
        category: r.category,
      })),
    [enrichedHoldings]
  );

  const categoryBreakdown: BreakdownItem[] = useMemo(() => {
    const total = portfolioSummary.totalValue;
    return HOLDING_CATEGORIES.map((cat) => {
      const items = enrichedHoldings.filter((r) => r.category === cat.key);
      const value = items.reduce((s, r) => s + r.valueDisplay, 0);
      return {
        key: cat.key,
        label: cat.label,
        value,
        ratio: total > 0 ? (value / total) * 100 : 0,
        color: cat.color,
        count: items.length,
      };
    }).filter((x) => x.count > 0);
  }, [enrichedHoldings, portfolioSummary.totalValue]);

  const accountBreakdown: BreakdownItem[] = useMemo(() => {
    const total = portfolioSummary.totalValue;
    const types: AccountType[] = ['NISA', 'iDeCo', '特定', '一般', 'その他'];
    return types
      .map((t) => {
        const items = enrichedHoldings.filter((r) => r.holding.accountType === t);
        const value = items.reduce((s, r) => s + r.valueDisplay, 0);
        return {
          key: t,
          label: t,
          value,
          ratio: total > 0 ? (value / total) * 100 : 0,
          color: ACCOUNT_COLORS[t],
          count: items.length,
        };
      })
      .filter((x) => x.count > 0);
  }, [enrichedHoldings, portfolioSummary.totalValue]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDesc((prev) => !prev);
    } else {
      setSortField(field);
      setSortDesc(true);
    }
  };

  const isSelectedWatched = watchlist.some((w) => w.symbol === selectedSymbol);
  const isSelectedFund =
    chartData?.assetType === 'fund' || isJapaneseFundCode(selectedSymbol);

  const range52wPct = useMemo(() => {
    if (
      !chartData ||
      chartData.price === null ||
      chartData.fiftyTwoWeekLow === null ||
      chartData.fiftyTwoWeekHigh === null
    ) {
      return null;
    }
    const span = chartData.fiftyTwoWeekHigh - chartData.fiftyTwoWeekLow;
    if (span <= 0) return 50;
    return Math.max(
      0,
      Math.min(100, ((chartData.price - chartData.fiftyTwoWeekLow) / span) * 100)
    );
  }, [chartData]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => setActiveTab('holdings')}
          >
            <span className="brand-icon" aria-hidden="true">
              <TrendingUp size={18} />
            </span>
            <span className="brand-title">KabuFolio</span>
          </button>

          <nav className="primary-nav" role="tablist" aria-label="ページ切替">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'holdings'}
              className={`nav-link ${activeTab === 'holdings' ? 'active' : ''}`}
              onClick={() => setActiveTab('holdings')}
            >
              <Briefcase size={15} />
              <span>保有銘柄</span>
              {holdings.length > 0 && <span className="nav-count tabular">{holdings.length}</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'watchlist'}
              className={`nav-link ${activeTab === 'watchlist' ? 'active' : ''}`}
              onClick={() => setActiveTab('watchlist')}
            >
              <Star size={15} />
              <span className="label-desktop">ウォッチリスト</span>
              <span className="label-mobile">ウォッチ</span>
              {watchlist.length > 0 && (
                <span className="nav-count tabular">{watchlist.length}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'allocation'}
              className={`nav-link ${activeTab === 'allocation' ? 'active' : ''}`}
              onClick={() => setActiveTab('allocation')}
            >
              <PieChart size={15} />
              <span>資産配分</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'quote'}
              className={`nav-link ${activeTab === 'quote' ? 'active' : ''}`}
              onClick={() => setActiveTab('quote')}
            >
              <LineChart size={15} />
              <span className="label-desktop">株価・投信チャート</span>
              <span className="label-mobile">チャート</span>
            </button>
          </nav>

          <div className="header-search" ref={searchBoxRef}>
            <div className="input-with-icon">
              <Search size={16} className="input-icon" />
              <input
                id="global-stock-search"
                type="search"
                value={searchText}
                placeholder="株式・投資信託を検索（例: オルカン, S&P500, トヨタ, AAPL）"
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault();
                    openQuoteView(searchResults[0].symbol);
                  }
                }}
                autoComplete="off"
                aria-label="株式・投資信託検索"
              />
            </div>

            {searchOpen && searchResults.length > 0 && (
              <ul className="search-dropdown" role="listbox">
                {searchResults.map((item) => {
                  const isFund = item.assetType === 'fund' || isJapaneseFundCode(item.symbol);
                  return (
                    <li key={item.symbol}>
                      <button
                        type="button"
                        className="search-option"
                        onClick={() => openQuoteView(item.symbol)}
                      >
                        <span className="search-option-left">
                          <span className="search-option-sym-row">
                            <span className="search-option-sym tabular">{item.symbol}</span>
                            <span className={`badge-asset ${isFund ? 'is-fund' : 'is-stock'}`}>
                              {isFund ? '投信' : '株式'}
                            </span>
                          </span>
                          <span className="search-option-name">{item.name}</span>
                        </span>
                        <span className="search-option-meta">
                          {item.exchange || item.currency}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="header-controls">
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                fetchMarketAndQuotes(trackedSymbols);
                if (activeTab === 'quote') fetchChart(selectedSymbol, chartRange);
              }}
              title="最新価格に更新"
              aria-label="最新価格に更新"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            </button>

            {authReady &&
              (user ? (
                <div className="user-pill">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="user-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="user-avatar-fallback">
                      {(user.displayName || user.email || 'U')[0].toUpperCase()}
                    </span>
                  )}
                  <span className="user-name">{user.displayName || user.email}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => signOutUser()}
                    title="ログアウト"
                    aria-label="ログアウト"
                  >
                    <LogOut size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  id="header-google-signin"
                  className="btn btn-secondary"
                  onClick={handleHeaderSignIn}
                >
                  <LogIn size={15} />
                  Googleでログイン
                </button>
              ))}
          </div>
        </div>
      </header>

      {/* Market Overview Ticker Bar */}
      <section className="market-strip" aria-label="主要マーケット指標">
        <div className="market-strip-inner">
          {(market?.items || [
            { symbol: '^N225', label: '日経平均', unit: '円', price: null, change: 0, changePercent: 0 },
            { symbol: '998405.T', label: 'TOPIX', unit: 'pt', price: null, change: 0, changePercent: 0 },
            { symbol: 'USDJPY=X', label: '米ドル/円', unit: '円', price: null, change: 0, changePercent: 0 },
            { symbol: '^IXIC', label: 'NASDAQ', unit: 'pt', price: null, change: 0, changePercent: 0 },
            { symbol: '^GSPC', label: 'S&P 500', unit: 'pt', price: null, change: 0, changePercent: 0 },
          ]).map((idx) => {
            const isUp = idx.changePercent >= 0;
            return (
              <div key={idx.symbol} className="ticker-item">
                <span className="ticker-label">{idx.label}</span>
                <span className="ticker-price tabular">
                  {idx.price !== null
                    ? idx.symbol === 'USDJPY=X'
                      ? `${idx.price.toFixed(2)}円`
                      : formatPriceRaw(idx.price, idx.symbol === '^N225' ? 'JPY' : 'USD')
                    : '—'}
                </span>
                {idx.price !== null && (
                  <span className={`ticker-delta tabular ${isUp ? 'is-up' : 'is-down'}`}>
                    {formatPercent(idx.changePercent)}
                  </span>
                )}
              </div>
            );
          })}
          {market?.fetchedAt && (
            <span className="market-updated tabular">
              更新 {formatDateTime(market.fetchedAt)}
            </span>
          )}
        </div>
      </section>

      <main className="app-main">
        {authBanner && (
          <div className="banner banner-warn" role="alert">
            <span>{authBanner.message}</span>
            <div className="banner-actions">
              {authBanner.showStandaloneLink && (
                <a
                  href={getStandaloneUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  <ExternalLink size={14} />
                  Open in Browser to Sign In
                </a>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setAuthBanner(null)}
              >
                閉じる
              </button>
            </div>
          </div>
        )}

        {appError && (
          <div className="banner banner-error" role="alert">
            <span>{appError}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setAppError(null)}
            >
              閉じる
            </button>
          </div>
        )}

        <div className="page-top">
          <div>
            <h1 className="page-title">
              {activeTab === 'holdings'
                ? '保有銘柄'
                : activeTab === 'watchlist'
                ? 'ウォッチリスト'
                : activeTab === 'allocation'
                ? '資産配分'
                : '株価・基準価額チャート'}
            </h1>
            {activeTab !== 'watchlist' && (
              <p className="page-subtitle">
                {activeTab === 'holdings'
                  ? `日本株・米株・投資信託を${
                      displayCurrency === 'JPY' ? '円' : '米ドル'
                    }換算でリアルタイム集計（1ドル = ${usdJpyRate.toFixed(2)}円）`
                  : activeTab === 'allocation'
                  ? '銘柄別・カテゴリー別（日本株/米株/投資信託）・口座区分別・通貨別のバランスを可視化'
                  : '日本株・米国株の現在値と、投資信託の最新基準価額（1万口あたり）・推移チャートを確認'}
              </p>
            )}
          </div>
        </div>

        {activeTab === 'holdings' ? (
          <>
            {/* Compact Summary Bar */}
            <section className="summary-bar" aria-label="資産サマリー">
              <div className="summary-item is-primary">
                <span className="summary-label">総評価額</span>
                <span className="summary-value tabular">
                  {formatMoney(portfolioSummary.totalValue, displayCurrency)}
                </span>
              </div>

              <span className="summary-divider" aria-hidden="true" />

              <div className="summary-item">
                <span className="summary-label">評価損益</span>
                <span
                  className={`summary-value tabular ${
                    portfolioSummary.totalPnl >= 0 ? 'is-up' : 'is-down'
                  }`}
                >
                  {formatMoney(portfolioSummary.totalPnl, displayCurrency, { signed: true })}
                </span>
                <span
                  className={`summary-pct tabular ${
                    portfolioSummary.totalPnl >= 0 ? 'is-up' : 'is-down'
                  }`}
                >
                  ({formatPercent(portfolioSummary.totalPnlPct)})
                </span>
              </div>

              <span className="summary-divider" aria-hidden="true" />

              <div className="summary-item">
                <span className="summary-label">前日比</span>
                <span
                  className={`summary-value tabular ${
                    portfolioSummary.totalDayChange >= 0 ? 'is-up' : 'is-down'
                  }`}
                >
                  {formatMoney(portfolioSummary.totalDayChange, displayCurrency, { signed: true })}
                </span>
                <span
                  className={`summary-pct tabular ${
                    portfolioSummary.totalDayChange >= 0 ? 'is-up' : 'is-down'
                  }`}
                >
                  ({formatPercent(portfolioSummary.totalDayChangePct)})
                </span>
              </div>

              <span className="summary-divider" aria-hidden="true" />

              <div className="summary-item">
                <span className="summary-label">取得総額</span>
                <span className="summary-value tabular">
                  {formatMoney(portfolioSummary.totalCost, displayCurrency)}
                </span>
              </div>

              <div className="summary-meta">保有 {holdings.length} 銘柄</div>
            </section>

            <section className="surface-card" aria-label="保有銘柄一覧">
                <div className="card-header">
                  <h2 className="card-title">保有銘柄一覧</h2>
                  <div className="card-header-tools">
                    <div className="filter-pills" role="group" aria-label="資産カテゴリーフィルター">
                      {(
                        [
                          { key: 'ALL', label: '全資産' },
                          { key: 'jp_stock', label: '日本株' },
                          { key: 'us_stock', label: '米株' },
                          { key: 'fund', label: '投資信託' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          className={`filter-pill ${assetFilter === f.key ? 'active' : ''}`}
                          onClick={() => setAssetFilter(f.key)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="filter-pills" role="group" aria-label="口座区分フィルター">
                      {(['ALL', 'NISA', 'iDeCo', '特定', '一般', 'その他'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          className={`filter-pill ${accountFilter === f ? 'active' : ''}`}
                          onClick={() => setAccountFilter(f)}
                        >
                          {f === 'ALL' ? 'すべて' : f}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      id="add-holding-btn"
                      className="btn btn-primary btn-sm"
                      onClick={() => openAddModal()}
                    >
                      <Plus size={15} />
                      銘柄を追加
                    </button>
                  </div>
                </div>

                {holdings.length === 0 ? (
                  <div className="empty-portfolio">
                    <h3>
                      {user
                        ? 'まだ保有銘柄が登録されていません'
                        : '株式・投資信託のポートフォリオを作成しましょう'}
                    </h3>
                    <p>
                      日本株・米国株（株数）や投資信託（保有口数・1万口あたり基準価額）を登録すると、最新の評価額・評価損益・資産配分を自動で算出します。
                    </p>
                    <div className="empty-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => openAddModal()}
                      >
                        <Plus size={16} />
                        最初の保有銘柄を追加
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setActiveTab('quote')}
                      >
                        <LineChart size={16} />
                        株価・投資信託チャートを見る
                      </button>
                    </div>

                    <div className="quick-stocks-strip">
                      <div className="quick-stocks-label">
                        人気の投資信託（最新基準価額・クリックでチャート表示）
                      </div>
                      <div className="quick-chips">
                        {FEATURED_FUNDS.map((f) => {
                          const q = quotes[f.symbol];
                          const isUp = (q?.changePercent ?? 0) >= 0;
                          return (
                            <button
                              key={f.symbol}
                              type="button"
                              className="quick-chip"
                              onClick={() => openQuoteView(f.symbol)}
                            >
                              <span className="badge-asset is-fund">投信</span>
                              <strong>{f.name}</strong>
                              <span className="tabular">
                                {q?.price !== undefined && q?.price !== null
                                  ? formatMoney(q.price, 'JPY')
                                  : f.symbol}
                              </span>
                              {q && (
                                <span className={`tabular ${isUp ? 'is-up' : 'is-down'}`}>
                                  {formatPercent(q.changePercent)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="quick-stocks-strip">
                      <div className="quick-stocks-label">
                        人気の日本株・米国株（クリックでチャート表示）
                      </div>
                      <div className="quick-chips">
                        {FEATURED_STOCKS.map((s) => {
                          const q = quotes[s.symbol];
                          const isUp = (q?.changePercent ?? 0) >= 0;
                          return (
                            <button
                              key={s.symbol}
                              type="button"
                              className="quick-chip"
                              onClick={() => openQuoteView(s.symbol)}
                            >
                              <strong>{s.name}</strong>
                              <span className="tabular">
                                {q?.price !== undefined && q?.price !== null
                                  ? formatMoney(q.price, s.currency)
                                  : s.symbol}
                              </span>
                              {q && (
                                <span className={`tabular ${isUp ? 'is-up' : 'is-down'}`}>
                                  {formatPercent(q.changePercent)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : visibleHoldings.length === 0 ? (
                  <div className="empty-portfolio">
                    <p>選択中のフィルター条件に該当する保有銘柄はありません。</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table className="holdings-table">
                      <thead>
                        <tr>
                          <th>銘柄</th>
                          <th className="num col-hide-mobile">数量 / 取得単価</th>
                          <th className="num">
                            <button
                              type="button"
                              className={`sort-btn ${sortField === 'dayChange' ? 'active' : ''}`}
                              onClick={() => toggleSort('dayChange')}
                            >
                              <span className="label-desktop">現在値・基準価額</span>
                              <span className="label-mobile">現在値</span>
                              {sortField === 'dayChange' &&
                                (sortDesc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                            </button>
                          </th>
                          <th className="num col-hide-mobile">直近推移</th>
                          <th className="num">
                            <button
                              type="button"
                              className={`sort-btn ${sortField === 'value' ? 'active' : ''}`}
                              onClick={() => toggleSort('value')}
                            >
                              <span className="label-desktop">評価額 ({displayCurrency})</span>
                              <span className="label-mobile">評価額/損益</span>
                              {sortField === 'value' &&
                                (sortDesc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                            </button>
                          </th>
                          <th className="num col-hide-mobile">
                            <button
                              type="button"
                              className={`sort-btn ${sortField === 'pnl' ? 'active' : ''}`}
                              onClick={() => toggleSort('pnl')}
                            >
                              評価損益
                              {sortField === 'pnl' &&
                                (sortDesc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                            </button>
                          </th>
                          <th className="num">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedHoldings.map((group) => {
                          const groupPnlUp = group.subtotalPnl >= 0;
                          return (
                            <React.Fragment key={group.key}>
                              <tr className="category-group-row">
                                <td colSpan={7}>
                                  <div className="category-group-header">
                                    <span className="category-group-left">
                                      <span className={`category-pill ${group.key}`}>
                                        {group.label}
                                      </span>
                                      <span className="category-count">
                                        {group.rows.length} 銘柄
                                      </span>
                                    </span>
                                    <span className="category-group-right tabular">
                                      <span>
                                        小計{' '}
                                        <strong>
                                          {formatMoney(group.subtotalValue, displayCurrency)}
                                        </strong>
                                      </span>
                                      <span className={groupPnlUp ? 'is-up' : 'is-down'}>
                                        {formatMoney(group.subtotalPnl, displayCurrency, {
                                          signed: true,
                                        })}
                                      </span>
                                    </span>
                                  </div>
                                </td>
                              </tr>
                              {group.rows.map((row) => {
                                const { holding, quote } = row;
                                const isFund = holding.assetType === 'fund';
                                const dayUp = row.dayChangePct >= 0;
                                const pnlUp = row.pnlDisplay >= 0;
                                return (
                                  <tr key={holding.id}>
                                    <td>
                                      <button
                                        type="button"
                                        className="stock-cell"
                                        onClick={() => openQuoteView(holding.symbol)}
                                      >
                                        <span className="stock-cell-name">
                                          {resolveDisplayName(holding.name, quote?.name, holding.symbol)}
                                        </span>
                                        <span className="stock-cell-top">
                                          <span className="stock-cell-sym tabular">
                                            {holding.symbol}
                                          </span>
                                          {isFund && (
                                            <span className="badge-asset is-fund">投信</span>
                                          )}
                                          <span
                                            className={`tag-account ${
                                              holding.accountType === 'NISA'
                                                ? 'nisa'
                                                : holding.accountType === 'iDeCo'
                                                ? 'ideco'
                                                : ''
                                            }`}
                                          >
                                            {holding.accountType}
                                          </span>
                                          <span className="mobile-only-inline mobile-only-meta tabular">
                                            {formatQuantity(holding.shares, holding.assetType)}
                                          </span>
                                        </span>
                                        {holding.memo && (
                                          <span className="stock-cell-memo">{holding.memo}</span>
                                        )}
                                      </button>
                                    </td>

                                    <td className="num col-hide-mobile">
                                      <div className="cell-main tabular">
                                        {formatQuantity(holding.shares, holding.assetType)}
                                      </div>
                                      <div className="cell-sub tabular">
                                        取得 {formatMoney(holding.avgCost, holding.currency)}
                                        {isFund ? ' /万口' : ''}
                                      </div>
                                    </td>

                                    <td className="num">
                                      <div className="cell-main tabular">
                                        {formatMoney(row.livePrice, holding.currency)}
                                      </div>
                                      <div
                                        className={`cell-sub tabular ${dayUp ? 'is-up' : 'is-down'}`}
                                      >
                                        {quote ? formatPercent(row.dayChangePct) : '取得中'}
                                      </div>
                                    </td>

                                    <td className="num col-hide-mobile">
                                      <Sparkline values={quote?.sparkline} isUp={dayUp} />
                                    </td>

                                    <td className="num">
                                      <div className="cell-main tabular">
                                        {formatMoney(row.valueDisplay, displayCurrency)}
                                      </div>
                                      <div className="cell-sub desktop-only-block tabular">
                                        構成比 {row.weight.toFixed(1)}%
                                      </div>
                                      <div
                                        className={`cell-sub mobile-only-block tabular ${
                                          pnlUp ? 'is-up' : 'is-down'
                                        }`}
                                      >
                                        {formatMoney(row.pnlDisplay, displayCurrency, {
                                          signed: true,
                                        })}
                                      </div>
                                      <div
                                        className={`cell-sub mobile-only-block tabular ${
                                          pnlUp ? 'is-up' : 'is-down'
                                        }`}
                                      >
                                        {formatPercent(row.pnlPct)}
                                      </div>
                                    </td>

                                    <td className="num col-hide-mobile">
                                      <div
                                        className={`cell-main tabular ${pnlUp ? 'is-up' : 'is-down'}`}
                                      >
                                        {formatMoney(row.pnlDisplay, displayCurrency, {
                                          signed: true,
                                        })}
                                      </div>
                                      <div
                                        className={`cell-sub tabular ${pnlUp ? 'is-up' : 'is-down'}`}
                                      >
                                        {formatPercent(row.pnlPct)}
                                      </div>
                                    </td>

                                    <td className="num">
                                      <div className="row-actions">
                                        <button
                                          type="button"
                                          className="icon-btn col-hide-mobile"
                                          onClick={() => openQuoteView(holding.symbol)}
                                          title="チャートを見る"
                                          aria-label={`${holding.name}のチャートを見る`}
                                        >
                                          <LineChart size={15} />
                                        </button>
                                        <button
                                          type="button"
                                          className="icon-btn"
                                          onClick={() => openEditModal(holding)}
                                          title="編集"
                                          aria-label={`${holding.name}を編集`}
                                        >
                                          <Pencil size={15} />
                                        </button>
                                        <button
                                          type="button"
                                          className="icon-btn danger"
                                          onClick={() => handleDeleteHolding(holding)}
                                          title="削除"
                                          aria-label={`${holding.name}を削除`}
                                        >
                                          <Trash2 size={15} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
          </>
        ) : activeTab === 'watchlist' ? (
          /* Dedicated Watchlist Page */
          <section className="surface-card" aria-label="ウォッチリスト">
            <div className="card-header">
              <h2 className="card-title">
                ウォッチリスト（注目銘柄 {watchlist.length} 件）
              </h2>
              <div className="card-header-tools">
                {watchlist.length > 0 && !watchlistDeleteMode && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setGroupModalOpen(true)}
                    >
                      <SlidersHorizontal size={14} />
                      グループ編集
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setSelectedDeleteIds([]);
                        setWatchlistDeleteMode(true);
                      }}
                    >
                      <Trash2 size={14} />
                      削除
                    </button>
                  </>
                )}
                {!watchlistDeleteMode && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveTab('quote')}
                  >
                    <Search size={14} />
                    登録
                  </button>
                )}
              </div>
            </div>

            {watchlistDeleteMode && watchlist.length > 0 && (
              <div className="watchlist-delete-bar" role="region" aria-label="削除対象を選択">
                <span>
                  削除する銘柄を選択してください（
                  <strong className="tabular">{selectedDeleteIds.length}</strong> 件選択中）
                </span>
                <div className="watchlist-delete-bar-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={exitWatchlistDeleteMode}
                    disabled={deletingWatchlist}
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleDeleteSelectedWatchlist}
                    disabled={selectedDeleteIds.length === 0 || deletingWatchlist}
                  >
                    <Trash2 size={14} />
                    {deletingWatchlist
                      ? '削除中...'
                      : `選択した ${selectedDeleteIds.length} 件を削除`}
                  </button>
                </div>
              </div>
            )}

            {watchlist.length === 0 ? (
              <div className="empty-portfolio watchlist-page-empty">
                <h3>ウォッチリストはまだ空です</h3>
                <p>
                  気になる日本株・米株・投資信託（NISA・iDeCo向けファンド含む）を登録しておくと、最新価格や値動きをまとめてチェックできます。
                </p>
                <div className="quick-stocks-strip">
                  <div className="quick-stocks-label">
                    人気銘柄をワンクリックでウォッチリストに追加
                  </div>
                  <div className="quick-chips">
                    {[...FEATURED_STOCKS.slice(0, 4), ...FEATURED_FUNDS.slice(0, 4)].map((item) => {
                      const q = quotes[item.symbol];
                      return (
                        <button
                          key={item.symbol}
                          type="button"
                          className="quick-chip"
                          onClick={() =>
                            handleToggleWatchlist({
                              symbol: item.symbol,
                              name: item.name,
                              assetType: item.assetType,
                              currency: item.currency,
                            })
                          }
                        >
                          <Star size={13} />
                          {item.assetType === 'fund' && (
                            <span className="badge-asset is-fund">投信</span>
                          )}
                          <strong>{item.name}</strong>
                          {q?.price !== undefined && q?.price !== null && (
                            <span className="tabular">{formatMoney(q.price, item.currency)}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="holdings-table watchlist-table">
                  <thead>
                    <tr>
                      <th>銘柄</th>
                      <th className="num">
                        <span className="label-desktop">現在値・基準価額</span>
                        <span className="label-mobile">現在値/前日比</span>
                      </th>
                      <th className="num col-hide-mobile">前日比</th>
                      <th className="num col-hide-mobile">出来高</th>
                      <th className="num col-hide-mobile">直近推移</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedWatchlist.map((group) => {
                      const isOpen = Boolean(openWatchlistGroups[group.key]);
                      const selectedInGroupCount = watchlistDeleteMode
                        ? group.items.filter((it) => selectedDeleteIds.includes(it.id)).length
                        : 0;
                      return (
                        <React.Fragment key={group.key}>
                          <tr className="category-group-row is-accordion">
                            <td colSpan={5}>
                              <button
                                type="button"
                                className="accordion-group-btn"
                                aria-expanded={isOpen}
                                onClick={() =>
                                  setOpenWatchlistGroups((prev) => ({
                                    ...prev,
                                    [group.key]: !prev[group.key],
                                  }))
                                }
                              >
                                <span className="category-group-left">
                                  <span className="accordion-chevron" aria-hidden="true">
                                    {isOpen ? (
                                      <ChevronDown size={16} />
                                    ) : (
                                      <ChevronRight size={16} />
                                    )}
                                  </span>
                                  <span className={`category-pill ${group.key}`}>
                                    {group.label}
                                  </span>
                                  <span className="category-count">
                                    {group.items.length} 銘柄
                                  </span>
                                  {selectedInGroupCount > 0 && (
                                    <span className="accordion-selected-badge tabular">
                                      {selectedInGroupCount} 件選択中
                                    </span>
                                  )}
                                </span>
                                <span className="accordion-group-hint">
                                  {isOpen ? '閉じる' : '開く'}
                                </span>
                              </button>
                            </td>
                          </tr>
                          {isOpen &&
                            group.items.map((item) => {
                              const q = quotes[item.symbol];
                              const isUp = (q?.changePercent ?? 0) >= 0;
                              const isFund = item.assetType === 'fund';
                              const category = getHoldingCategory(item);
                              const isSelectedForDelete = selectedDeleteIds.includes(item.id);
                              const priceJpy =
                                q?.price !== null && q?.price !== undefined
                                  ? convertCurrency(q.price, item.currency, 'JPY', usdJpyRate)
                                  : null;
                              const changeJpy = q
                                ? convertCurrency(q.change, item.currency, 'JPY', usdJpyRate)
                                : 0;
                              return (
                                <tr
                                  key={`${group.key}:${item.id}`}
                                  className={
                                    watchlistDeleteMode
                                      ? `is-select-mode ${
                                          isSelectedForDelete ? 'is-selected-delete' : ''
                                        }`
                                      : undefined
                                  }
                                  onClick={
                                    watchlistDeleteMode
                                      ? () => toggleWatchlistDeleteId(item.id)
                                      : undefined
                                  }
                                >
                                  <td>
                                    <div className="watchlist-row-check-wrap">
                                      {watchlistDeleteMode && (
                                        <span
                                          className={`group-checkbox ${
                                            isSelectedForDelete ? 'delete-checked' : ''
                                          }`}
                                          aria-hidden="true"
                                        >
                                          {isSelectedForDelete && (
                                            <Check size={13} strokeWidth={3} />
                                          )}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        className="stock-cell is-inline"
                                        onClick={(e) => {
                                          if (watchlistDeleteMode) {
                                            e.stopPropagation();
                                            toggleWatchlistDeleteId(item.id);
                                          } else {
                                            openQuoteView(item.symbol);
                                          }
                                        }}
                                      >
                                        <span className="stock-cell-title-row">
                                          {category === 'jp_stock' && (
                                            <span
                                              className="market-icon is-jp"
                                              title="日本株"
                                              aria-label="日本株"
                                            >
                                              日
                                            </span>
                                          )}
                                          {category === 'us_stock' && (
                                            <span
                                              className="market-icon is-us"
                                              title="米株"
                                              aria-label="米株"
                                            >
                                              米
                                            </span>
                                          )}
                                          <span className="stock-cell-name">
                                            {resolveDisplayName(item.name, q?.name, item.symbol)}
                                          </span>
                                        </span>
                                        <span className="stock-cell-top">
                                          <span className="stock-cell-sym tabular">
                                            {item.symbol}
                                          </span>
                                          {isFund && (
                                            <span className="badge-asset is-fund">投信</span>
                                          )}
                                          {!isFund &&
                                            q?.volume !== null &&
                                            q?.volume !== undefined && (
                                              <span className="mobile-only-inline mobile-only-meta tabular">
                                                出来高 {formatVolume(q.volume)}
                                              </span>
                                            )}
                                        </span>
                                      </button>
                                    </div>
                                  </td>

                                  <td className="num">
                                    <div className="cell-main tabular">
                                      {formatMoney(priceJpy, 'JPY')}
                                      {isFund && <small className="nav-unit"> /万口</small>}
                                    </div>
                                    {q && (
                                      <div
                                        className={`cell-sub mobile-only-block tabular ${
                                          isUp ? 'is-up' : 'is-down'
                                        }`}
                                      >
                                        {formatMoney(changeJpy, 'JPY', { signed: true })} (
                                        {formatPercent(q.changePercent)})
                                      </div>
                                    )}
                                  </td>

                                  <td className="num col-hide-mobile">
                                    {q ? (
                                      <div
                                        className={`cell-inline tabular ${
                                          isUp ? 'is-up' : 'is-down'
                                        }`}
                                      >
                                        <span className="cell-main">
                                          {formatMoney(changeJpy, 'JPY', { signed: true })}
                                        </span>
                                        <span className="cell-sub">
                                          ({formatPercent(q.changePercent)})
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="cell-sub">取得中</span>
                                    )}
                                  </td>

                                  <td className="num col-hide-mobile">
                                    <span className="cell-main tabular">
                                      {isFund ? '—' : formatVolume(q?.volume)}
                                    </span>
                                  </td>

                                  <td className="num col-hide-mobile">
                                    <Sparkline values={q?.sparkline} isUp={isUp} />
                                  </td>
                                </tr>
                              );
                            })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : activeTab === 'allocation' ? (
          /* Dedicated Asset Allocation Page */
          <>
            <section className="summary-bar" aria-label="資産配分サマリー">
              <div className="summary-item is-primary">
                <span className="summary-label">総評価額</span>
                <span className="summary-value tabular">
                  {formatMoney(portfolioSummary.totalValue, displayCurrency)}
                </span>
              </div>
              {HOLDING_CATEGORIES.map((cat) => {
                const found = categoryBreakdown.find((c) => c.key === cat.key);
                return (
                  <React.Fragment key={cat.key}>
                    <span className="summary-divider" aria-hidden="true" />
                    <div className="summary-item">
                      <span className="summary-label">{cat.label}</span>
                      <span className="summary-value tabular">
                        {formatMoney(found?.value ?? 0, displayCurrency)}
                      </span>
                      <span className="summary-pct tabular">
                        ({(found?.ratio ?? 0).toFixed(1)}%)
                      </span>
                    </div>
                  </React.Fragment>
                );
              })}
              <div className="summary-meta">保有 {holdings.length} 銘柄</div>
            </section>

            <AllocationChart
              slices={allocationSlices}
              totalValue={portfolioSummary.totalValue}
              displayCurrency={displayCurrency}
              jpyRatio={portfolioSummary.jpyRatio}
              usdRatio={portfolioSummary.usdRatio}
              categoryBreakdown={categoryBreakdown}
              accountBreakdown={accountBreakdown}
              onSelectSymbol={openQuoteView}
            />
          </>
        ) : (
          /* Quote & Interactive Chart Tab (Stocks + Japanese Mutual Funds) */
          <div className="quote-view-grid">
            <section className="surface-card" aria-label="銘柄詳細チャート">
              {chartError ? (
                <div className="empty-portfolio">
                  <h3>価格データを表示できませんでした</h3>
                  <p>{chartError}</p>
                </div>
              ) : (
                <>
                  <div className="quote-hero">
                    <div>
                      <div className="quote-symbol-row">
                        <span className="quote-symbol-badge tabular">
                          {chartData?.symbol || selectedSymbol}
                        </span>
                        <span className={`badge-asset ${isSelectedFund ? 'is-fund' : 'is-stock'}`}>
                          {isSelectedFund ? '投資信託' : '株式・ETF'}
                        </span>
                        {chartData?.exchange && !isSelectedFund && (
                          <span className="quote-exchange">{chartData.exchange}</span>
                        )}
                        {chartData?.currency && (
                          <span className="quote-exchange">通貨: {chartData.currency}</span>
                        )}
                      </div>
                      <h2 className="quote-name">
                        {chartData?.name || '読み込み中...'}
                      </h2>

                      <div className="quote-price-block">
                        <span className="quote-main-price tabular">
                          {formatMoney(chartData?.price, chartData?.currency || 'JPY')}
                        </span>
                        {isSelectedFund && (
                          <span className="quote-nav-label">基準価額（1万口あたり）</span>
                        )}
                        {chartData && chartData.price !== null && (
                          <span
                            className={`quote-change tabular ${
                              chartData.changePercent >= 0 ? 'is-up' : 'is-down'
                            }`}
                          >
                            {formatMoney(chartData.change, chartData.currency, { signed: true })} (
                            {formatPercent(chartData.changePercent)})
                          </span>
                        )}
                      </div>
                    </div>

                    {chartData && (
                      <div className="quote-hero-actions">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() =>
                            handleToggleWatchlist({
                              symbol: chartData.symbol,
                              name: chartData.name,
                              assetType: isSelectedFund ? 'fund' : 'stock',
                              currency:
                                isSelectedFund || chartData.currency === 'JPY' ? 'JPY' : 'USD',
                            })
                          }
                        >
                          <Star
                            size={15}
                            fill={isSelectedWatched ? '#A15C07' : 'none'}
                            color={isSelectedWatched ? '#A15C07' : 'currentColor'}
                          />
                          {isSelectedWatched ? 'ウォッチ中' : 'ウォッチリスト'}
                        </button>

                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() =>
                            openAddModal({
                              symbol: chartData.symbol,
                              name: chartData.name,
                              assetType: isSelectedFund ? 'fund' : 'stock',
                              currency:
                                isSelectedFund || chartData.currency === 'JPY' ? 'JPY' : 'USD',
                              currentPrice: chartData.price,
                            })
                          }
                        >
                          <Plus size={15} />
                          ポートフォリオに追加
                        </button>
                      </div>
                    )}
                  </div>

                  <PriceChart
                    points={chartData?.points || []}
                    currency={chartData?.currency || 'JPY'}
                    range={chartRange}
                    onRangeChange={setChartRange}
                    loading={chartLoading}
                  />
                </>
              )}
            </section>

            {/* Right Sidebar: Key Metrics + Featured Funds & Stocks */}
            <div>
              <section className="surface-card" aria-label="主要指標">
                <div className="card-header">
                  <h2 className="card-title">
                    {isSelectedFund ? 'ファンド情報' : '銘柄サマリー'}
                  </h2>
                </div>
                <div className="stats-list">
                  <div className="stat-row">
                    <span className="stat-label">
                      {isSelectedFund ? '前日基準価額' : '前日終値'}
                    </span>
                    <span className="stat-val tabular">
                      {formatMoney(chartData?.previousClose, chartData?.currency || 'JPY')}
                    </span>
                  </div>

                  {isSelectedFund ? (
                    <>
                      <div className="stat-row">
                        <span className="stat-label">純資産残高</span>
                        <span className="stat-val tabular">
                          {formatNetAssets(chartData?.fundMeta?.netAssetsMillion)}
                        </span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">信託報酬（年率）</span>
                        <span className="stat-val tabular">
                          {chartData?.fundMeta?.trustFee || '—'}
                        </span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">トータルリターン (1年)</span>
                        <span
                          className={`stat-val tabular ${
                            (chartData?.fundMeta?.totalReturn1y ?? 0) >= 0 ? 'is-up' : 'is-down'
                          }`}
                        >
                          {chartData?.fundMeta?.totalReturn1y !== undefined &&
                          chartData?.fundMeta?.totalReturn1y !== null
                            ? formatPercent(chartData.fundMeta.totalReturn1y)
                            : '—'}
                        </span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">直近分配金 / 決算</span>
                        <span className="stat-val tabular">
                          {chartData?.fundMeta?.latestDividend !== undefined &&
                          chartData?.fundMeta?.latestDividend !== null
                            ? `${chartData.fundMeta.latestDividend.toLocaleString('ja-JP')}円`
                            : '—'}
                          {chartData?.fundMeta?.settlementFrequency
                            ? ` (${chartData.fundMeta.settlementFrequency})`
                            : ''}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="stat-row">
                        <span className="stat-label">本日高値 / 安値</span>
                        <span className="stat-val tabular">
                          {formatMoney(chartData?.dayHigh, chartData?.currency || 'JPY')} /{' '}
                          {formatMoney(chartData?.dayLow, chartData?.currency || 'JPY')}
                        </span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-label">出来高</span>
                        <span className="stat-val tabular">{formatVolume(chartData?.volume)}</span>
                      </div>
                    </>
                  )}

                  {chartData?.fiftyTwoWeekLow !== null &&
                    chartData?.fiftyTwoWeekHigh !== null &&
                    range52wPct !== null && (
                      <div className="range-52w">
                        <div className="stat-label">
                          {isSelectedFund ? '期間レンジ' : '52週レンジ'}
                        </div>
                        <div className="range-52w-bar">
                          <div
                            className="range-52w-fill"
                            style={{ width: `${range52wPct}%` }}
                          />
                          <div
                            className="range-52w-marker"
                            style={{ left: `${range52wPct}%` }}
                          />
                        </div>
                        <div className="range-52w-labels tabular">
                          <span>
                            安値 {formatMoney(chartData?.fiftyTwoWeekLow, chartData?.currency)}
                          </span>
                          <span>
                            高値 {formatMoney(chartData?.fiftyTwoWeekHigh, chartData?.currency)}
                          </span>
                        </div>
                      </div>
                    )}
                </div>
              </section>

              <section className="surface-card popular-side-card" aria-label="人気の投資信託">
                <div className="card-header">
                  <h2 className="card-title">人気の投資信託</h2>
                </div>
                <div className="popular-list">
                  {FEATURED_FUNDS.map((f) => {
                    const q = quotes[f.symbol];
                    const isUp = (q?.changePercent ?? 0) >= 0;
                    return (
                      <button
                        key={f.symbol}
                        type="button"
                        className={`popular-item ${selectedSymbol === f.symbol ? 'active' : ''}`}
                        onClick={() => setSelectedSymbol(f.symbol)}
                      >
                        <span className="popular-item-info">
                          <strong className="tabular">{f.symbol}</strong>
                          <span>{f.name}</span>
                        </span>
                        <span className="popular-item-price tabular">
                          <div>{formatMoney(q?.price, 'JPY')}</div>
                          {q && (
                            <small className={isUp ? 'is-up' : 'is-down'}>
                              {formatPercent(q.changePercent)}
                            </small>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="surface-card popular-side-card" aria-label="人気の株式・ETF">
                <div className="card-header">
                  <h2 className="card-title">人気の株式・ETF</h2>
                </div>
                <div className="popular-list">
                  {FEATURED_STOCKS.map((s) => {
                    const q = quotes[s.symbol];
                    const isUp = (q?.changePercent ?? 0) >= 0;
                    return (
                      <button
                        key={s.symbol}
                        type="button"
                        className={`popular-item ${selectedSymbol === s.symbol ? 'active' : ''}`}
                        onClick={() => setSelectedSymbol(s.symbol)}
                      >
                        <span className="popular-item-info">
                          <strong className="tabular">{s.symbol}</strong>
                          <span>{s.name}</span>
                        </span>
                        <span className="popular-item-price tabular">
                          <div>{formatMoney(q?.price, s.currency)}</div>
                          {q && (
                            <small className={isUp ? 'is-up' : 'is-down'}>
                              {formatPercent(q.changePercent)}
                            </small>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {groupModalOpen && (
        <WatchlistGroupModal
          items={watchlist}
          quotes={quotes}
          onClose={() => setGroupModalOpen(false)}
          onSave={handleSaveWatchlistGroups}
        />
      )}

      <HoldingModal
        open={modalOpen}
        editingHolding={editingHolding}
        prefill={modalPrefill}
        isSignedIn={Boolean(user)}
        saving={savingHolding}
        onClose={() => {
          setModalOpen(false);
          setEditingHolding(null);
          setModalPrefill(null);
        }}
        onSubmit={handleSaveHolding}
      />
    </div>
  );
}
