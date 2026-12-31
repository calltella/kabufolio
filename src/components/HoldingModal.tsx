import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  AccountType,
  AssetType,
  CurrencyCode,
  Holding,
  HoldingInput,
  SearchResult,
} from '../types';
import {
  calcPositionAmount,
  formatMoney,
  isJapaneseFundCode,
  normalizeSymbol,
  SYMBOL_PATTERN,
} from '../utils/format';

interface HoldingModalProps {
  open: boolean;
  editingHolding: Holding | null;
  prefill?: {
    symbol: string;
    name: string;
    assetType?: AssetType;
    currency: CurrencyCode;
    currentPrice?: number | null;
  } | null;
  isSignedIn: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (data: HoldingInput, editingId?: string) => Promise<void>;
}

const ACCOUNT_TYPES: AccountType[] = ['NISA', 'iDeCo', '特定', '一般', 'その他'];

export const HoldingModal: React.FC<HoldingModalProps> = ({
  open,
  editingHolding,
  prefill,
  isSignedIn,
  saving,
  onClose,
  onSubmit,
}) => {
  const [assetType, setAssetType] = useState<AssetType>('stock');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [shares, setShares] = useState('');
  const [avgCost, setAvgCost] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('JPY');
  const [accountType, setAccountType] = useState<AccountType>('NISA');
  const [memo, setMemo] = useState('');
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchTimeout = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowDropdown(false);

    if (editingHolding) {
      setAssetType(editingHolding.assetType);
      setSymbol(editingHolding.symbol);
      setName(editingHolding.name);
      setShares(String(editingHolding.shares));
      setAvgCost(String(editingHolding.avgCost));
      setCurrency(editingHolding.currency);
      setAccountType(editingHolding.accountType);
      setMemo(editingHolding.memo || '');
      setSearchQuery('');
      setLivePrice(null);
    } else if (prefill) {
      const detectedType: AssetType =
        prefill.assetType || (isJapaneseFundCode(prefill.symbol) ? 'fund' : 'stock');
      setAssetType(detectedType);
      setSymbol(prefill.symbol);
      setName(prefill.name);
      setCurrency(detectedType === 'fund' ? 'JPY' : prefill.currency);
      setShares(detectedType === 'fund' ? '100000' : '100');
      setAvgCost(
        prefill.currentPrice !== null && prefill.currentPrice !== undefined
          ? String(
              detectedType === 'fund' || prefill.currency === 'JPY'
                ? Math.round(prefill.currentPrice)
                : Number(prefill.currentPrice.toFixed(2))
            )
          : ''
      );
      setAccountType('NISA');
      setMemo('');
      setSearchQuery('');
      setLivePrice(prefill.currentPrice ?? null);
    } else {
      setAssetType('stock');
      setSymbol('');
      setName('');
      setShares('');
      setAvgCost('');
      setCurrency('JPY');
      setAccountType('NISA');
      setMemo('');
      setSearchQuery('');
      setLivePrice(null);
    }
  }, [open, editingHolding, prefill]);

  useEffect(() => {
    if (!open || editingHolding) return;
    if (searchTimeout.current) window.clearTimeout(searchTimeout.current);
    searchTimeout.current = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(searchQuery.trim())}&type=${assetType}`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // ignore transient search errors
      }
    }, 220);

    return () => {
      if (searchTimeout.current) window.clearTimeout(searchTimeout.current);
    };
  }, [searchQuery, assetType, open, editingHolding]);

  const handleSelectSuggestion = async (item: SearchResult) => {
    const resolvedType: AssetType =
      item.assetType || (isJapaneseFundCode(item.symbol) ? 'fund' : 'stock');
    setAssetType(resolvedType);
    setSymbol(item.symbol);
    setName(item.name);
    setCurrency(resolvedType === 'fund' || item.currency === 'JPY' ? 'JPY' : 'USD');
    setSearchQuery(`${item.symbol} — ${item.name}`);
    setShowDropdown(false);
    setError(null);

    try {
      const res = await fetch(
        `/api/stocks/quotes?symbols=${encodeURIComponent(item.symbol)}`
      );
      if (res.ok) {
        const json = await res.json();
        const q = json.quotes?.[item.symbol];
        if (q && typeof q.price === 'number') {
          setLivePrice(q.price);
          if (!avgCost) {
            setAvgCost(
              resolvedType === 'fund' || item.currency === 'JPY'
                ? String(Math.round(q.price))
                : String(Number(q.price.toFixed(2)))
            );
          }
        }
      }
    } catch {
      // ignore optional price hint failure
    }
  };

  const estimatedTotalCost = useMemo(() => {
    const q = Number(shares);
    const c = Number(avgCost);
    if (!Number.isFinite(q) || !Number.isFinite(c) || q <= 0 || c < 0) return null;
    return calcPositionAmount(c, q, assetType);
  }, [shares, avgCost, assetType]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedSym = normalizeSymbol(symbol, assetType);
    const resolvedType: AssetType =
      assetType === 'fund' || isJapaneseFundCode(normalizedSym) ? 'fund' : 'stock';
    const trimmedName = name.trim();
    const parsedShares = Number(shares);
    const parsedCost = Number(avgCost);
    const trimmedMemo = memo.trim();

    if (!SYMBOL_PATTERN.test(normalizedSym)) {
      setError(
        resolvedType === 'fund'
          ? '投信協会コード（8桁英数字、例: 0331418A）を入力してください。'
          : '銘柄コードは英数字（例: 7203.T, AAPL）で入力してください。'
      );
      return;
    }
    if (!trimmedName || trimmedName.length > 120) {
      setError('銘柄名を1〜120文字で入力してください。');
      return;
    }
    if (!Number.isFinite(parsedShares) || parsedShares <= 0 || parsedShares > 100_000_000_000) {
      setError(
        resolvedType === 'fund'
          ? '保有口数は0より大きい数値で入力してください。'
          : '保有株数は0より大きい数値で入力してください。'
      );
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0 || parsedCost > 1_000_000_000) {
      setError(
        resolvedType === 'fund'
          ? '平均取得価額（1万口あたり）は0以上の数値で入力してください。'
          : '平均取得単価は0以上の数値で入力してください。'
      );
      return;
    }
    if (trimmedMemo.length > 200) {
      setError('メモは200文字以内で入力してください。');
      return;
    }

    await onSubmit(
      {
        symbol: normalizedSym,
        name: trimmedName,
        assetType: resolvedType,
        shares: parsedShares,
        avgCost: parsedCost,
        currency: resolvedType === 'fund' ? 'JPY' : currency,
        accountType,
        memo: trimmedMemo,
      },
      editingHolding?.id
    );
  };

  if (!open) return null;

  const isFund = assetType === 'fund';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="holding-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="holding-modal-title">
            {editingHolding ? '保有銘柄を編集' : '保有銘柄を追加'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="閉じる"
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="modal-form">
          <div className="form-field">
            <label>資産タイプ</label>
            <div className="asset-type-switch" role="group" aria-label="資産タイプ">
              <button
                type="button"
                className={`pill-radio ${!isFund ? 'active' : ''}`}
                onClick={() => {
                  setAssetType('stock');
                  setShowDropdown(false);
                }}
              >
                株式・ETF
              </button>
              <button
                type="button"
                className={`pill-radio ${isFund ? 'active' : ''}`}
                onClick={() => {
                  setAssetType('fund');
                  setCurrency('JPY');
                  setShowDropdown(false);
                }}
              >
                投資信託
              </button>
            </div>
          </div>

          {!editingHolding && (
            <div className="form-field autocomplete-field">
              <label htmlFor="modal-stock-search">
                {isFund ? '投資信託を検索して入力' : '株式・ETFを検索して入力'}
              </label>
              <div className="input-with-icon">
                <Search size={16} className="input-icon" />
                <input
                  id="modal-stock-search"
                  type="text"
                  value={searchQuery}
                  placeholder={
                    isFund
                      ? '例: オルカン、S&P500、イデコ、DC、たわら、0331418A...'
                      : '例: トヨタ、7203、AAPL、NVDA、VOO...'
                  }
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  autoComplete="off"
                />
              </div>
              {showDropdown && suggestions.length > 0 && (
                <ul className="autocomplete-list" role="listbox">
                  {suggestions.map((item) => (
                    <li key={item.symbol}>
                      <button
                        type="button"
                        className="autocomplete-item"
                        onClick={() => handleSelectSuggestion(item)}
                      >
                        <div>
                          <div className="autocomplete-sym-row">
                            <strong className="tabular">{item.symbol}</strong>
                            <span
                              className={`badge-asset ${
                                item.assetType === 'fund' ? 'is-fund' : 'is-stock'
                              }`}
                            >
                              {item.assetType === 'fund' ? '投信' : '株式'}
                            </span>
                          </div>
                          <span>{item.name}</span>
                        </div>
                        <small>{item.exchange || item.currency}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="holding-symbol">
                {isFund ? '投信協会コード (8桁) *' : '銘柄コード *'}
              </label>
              <input
                id="holding-symbol"
                type="text"
                value={symbol}
                onChange={(e) => {
                  const v = e.target.value;
                  setSymbol(v);
                  if (isJapaneseFundCode(v)) {
                    setAssetType('fund');
                    setCurrency('JPY');
                  }
                }}
                placeholder={isFund ? '0331418A' : '7203.T / AAPL'}
                maxLength={20}
                required
              />
              <small className="field-hint">
                {isFund
                  ? '例: 0331418A（オルカン）, 03311187（S&P500）'
                  : '日本株は4桁コードまたは .T（例: 7203.T）'}
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="holding-currency">取引通貨 *</label>
              <select
                id="holding-currency"
                value={isFund ? 'JPY' : currency}
                disabled={isFund}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                <option value="JPY">日本円 (JPY)</option>
                <option value="USD">米ドル (USD)</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="holding-name">銘柄名 *</label>
            <input
              id="holding-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isFund
                  ? 'eMAXIS Slim 全世界株式（オール・カントリー）'
                  : 'トヨタ自動車 / Apple Inc.'
              }
              maxLength={120}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="holding-shares">
                {isFund ? '保有口数 (口) *' : '保有株数 (株) *'}
              </label>
              <input
                id="holding-shares"
                type="number"
                step="any"
                min="0.0001"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                placeholder={isFund ? '100000' : '100'}
                required
              />
              {isFund && (
                <small className="field-hint">1万口 = 10,000口（証券口座の保有口数を入力）</small>
              )}
            </div>

            <div className="form-field">
              <div className="label-row">
                <label htmlFor="holding-avg-cost">
                  {isFund
                    ? '平均取得価額 (1万口・円) *'
                    : `平均取得単価 (${currency === 'JPY' ? '円' : 'ドル'}) *`}
                </label>
                {livePrice !== null && (
                  <button
                    type="button"
                    className="link-inline-btn"
                    onClick={() =>
                      setAvgCost(
                        isFund || currency === 'JPY'
                          ? String(Math.round(livePrice))
                          : String(Number(livePrice.toFixed(2)))
                      )
                    }
                  >
                    {isFund ? '基準価額' : '現在値'} {formatMoney(livePrice, isFund ? 'JPY' : currency)}
                  </button>
                )}
              </div>
              <input
                id="holding-avg-cost"
                type="number"
                step="any"
                min="0"
                value={avgCost}
                onChange={(e) => setAvgCost(e.target.value)}
                placeholder={isFund ? '25000' : currency === 'JPY' ? '3200' : '185.50'}
                required
              />
            </div>
          </div>

          {estimatedTotalCost !== null && (
            <div className="estimate-box">
              <span>取得総額の目安{isFund ? '（口数 ÷ 10,000 × 取得価額）' : ''}</span>
              <strong className="tabular">
                {formatMoney(estimatedTotalCost, isFund ? 'JPY' : currency)}
              </strong>
            </div>
          )}

          <div className="form-field">
            <label>口座区分</label>
            <div className="pill-radio-group">
              {ACCOUNT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`pill-radio ${accountType === type ? 'active' : ''}`}
                  onClick={() => setAccountType(type)}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="holding-memo">メモ（任意）</label>
            <input
              id="holding-memo"
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder={isFund ? 'つみたて投資枠・毎月積立など' : '長期保有・配当目的など'}
              maxLength={200}
            />
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          {!isSignedIn && (
            <p className="signin-save-note">
              保存時に Google アカウントでログインし、あなたの専用ポートフォリオとして安全に保存されます。
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? '保存中...'
                : editingHolding
                ? '変更を保存'
                : isSignedIn
                ? 'ポートフォリオに追加'
                : 'Googleでログインして保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
