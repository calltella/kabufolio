import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, FolderPlus, Plus, Trash2, X } from 'lucide-react';
import type { StockQuote, WatchlistItem } from '../types';

export const DEFAULT_WATCHLIST_GROUP = '未分類';

const JAPANESE_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;

function getDisplayName(item: WatchlistItem, quote?: StockQuote): string {
  if (item.name && JAPANESE_CHAR_RE.test(item.name)) return item.name;
  if (quote?.name && JAPANESE_CHAR_RE.test(quote.name)) return quote.name;
  return item.name || quote?.name || item.symbol;
}

function getItemMarketCategory(item: WatchlistItem): 'jp_stock' | 'us_stock' | 'fund' {
  if (item.assetType === 'fund') return 'fund';
  if (item.currency === 'JPY' || item.symbol.endsWith('.T')) return 'jp_stock';
  return 'us_stock';
}

function getCategoryOrder(cat: 'jp_stock' | 'us_stock' | 'fund'): number {
  if (cat === 'jp_stock') return 0;
  if (cat === 'us_stock') return 1;
  return 2;
}

export function parseWatchlistGroups(memo?: string): string[] {
  const parts = String(memo || '')
    .split(/[,、]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== DEFAULT_WATCHLIST_GROUP);
  const unique = Array.from(new Set(parts));
  return unique.length > 0 ? unique : [DEFAULT_WATCHLIST_GROUP];
}

export function serializeWatchlistGroups(groups: string[]): string {
  const cleaned = Array.from(
    new Set(
      groups
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s !== DEFAULT_WATCHLIST_GROUP)
    )
  );
  return cleaned.join(',').slice(0, 200);
}

interface WatchlistGroupModalProps {
  items: WatchlistItem[];
  quotes: Record<string, StockQuote>;
  onClose: () => void;
  onSave: (updates: { id: string; group: string }[]) => Promise<void>;
}

export const WatchlistGroupModal: React.FC<WatchlistGroupModalProps> = ({
  items,
  quotes,
  onClose,
  onSave,
}) => {
  const initialMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    items.forEach((item) => {
      const parsed = parseWatchlistGroups(item.memo).filter(
        (g) => g !== DEFAULT_WATCHLIST_GROUP
      );
      map[item.id] = parsed;
    });
    return map;
  }, [items]);

  const [assignments, setAssignments] = useState<Record<string, string[]>>(initialMap);
  const [customGroups, setCustomGroups] = useState<string[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [filterText, setFilterText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const allGroups = useMemo(() => {
    const set = new Set<string>(customGroups);
    Object.values(assignments).forEach((list) => list.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [assignments, customGroups]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allGroups.forEach((g) => {
      counts[g] = 0;
    });
    items.forEach((item) => {
      (assignments[item.id] || []).forEach((g) => {
        counts[g] = (counts[g] || 0) + 1;
      });
    });
    return counts;
  }, [allGroups, items, assignments]);

  const sortedItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (!q) return true;
        const name = getDisplayName(item, quotes[item.symbol]).toLowerCase();
        return name.includes(q) || item.symbol.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const catDiff =
          getCategoryOrder(getItemMarketCategory(a)) -
          getCategoryOrder(getItemMarketCategory(b));
        if (catDiff !== 0) return catDiff;
        return a.symbol.localeCompare(b.symbol);
      });
  }, [items, quotes, filterText]);

  const pendingUpdates = useMemo(() => {
    return items
      .map((item) => {
        const nextMemo = serializeWatchlistGroups(assignments[item.id] || []);
        const prevMemo = serializeWatchlistGroups(initialMap[item.id] || []);
        return { id: item.id, group: nextMemo, changed: nextMemo !== prevMemo };
      })
      .filter((u) => u.changed)
      .map(({ id, group }) => ({ id, group }));
  }, [items, assignments, initialMap]);

  const handleCreateAndSelectGroup = () => {
    setErrorMsg(null);
    const name = newGroupName.trim().replace(/[,、]/g, ' ').slice(0, 40);
    if (!name) {
      setErrorMsg('グループ名を入力してください。');
      return;
    }
    if (name === DEFAULT_WATCHLIST_GROUP) {
      setErrorMsg(`「${DEFAULT_WATCHLIST_GROUP}」以外のグループ名を入力してください。`);
      return;
    }
    if (!allGroups.includes(name)) {
      setCustomGroups((prev) => [...prev, name]);
    }
    setNewGroupName('');
    setFilterText('');
    setSelectedGroup(name);
  };

  const handleRemoveGroup = (groupName: string) => {
    setErrorMsg(null);
    setCustomGroups((prev) => prev.filter((g) => g !== groupName));
    setAssignments((prev) => {
      const next: Record<string, string[]> = {};
      for (const [id, list] of Object.entries(prev)) {
        next[id] = list.filter((g) => g !== groupName);
      }
      return next;
    });
    if (selectedGroup === groupName) {
      setSelectedGroup(null);
    }
  };

  const handleToggleItemInSelectedGroup = (itemId: string) => {
    if (!selectedGroup) return;
    setErrorMsg(null);
    setAssignments((prev) => {
      const current = prev[itemId] || [];
      const exists = current.includes(selectedGroup);
      const next = exists
        ? current.filter((g) => g !== selectedGroup)
        : [...current, selectedGroup];
      return { ...prev, [itemId]: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      selectedGroup &&
      customGroups.includes(selectedGroup) &&
      (groupCounts[selectedGroup] || 0) === 0 &&
      pendingUpdates.length === 0
    ) {
      setErrorMsg(
        `新しいグループ「${selectedGroup}」を保存するには、下のリストから1銘柄以上を選択してください。`
      );
      return;
    }

    if (pendingUpdates.length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await onSave(pendingUpdates);
      onClose();
    } catch {
      setErrorMsg('グループの保存に失敗しました。通信状況やログイン状態をご確認ください。');
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = selectedGroup ? groupCounts[selectedGroup] || 0 : 0;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watchlist-group-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-card watchlist-group-modal">
        <div className="modal-header">
          <div className="group-modal-header-left">
            {selectedGroup && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setSelectedGroup(null);
                  setFilterText('');
                  setErrorMsg(null);
                }}
                disabled={saving}
                aria-label="グループ選択に戻る"
                title="グループ選択に戻る"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <h2 id="watchlist-group-modal-title">
              {selectedGroup ? `「${selectedGroup}」の銘柄を登録` : 'グループを選択'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="閉じる"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {!selectedGroup ? (
            /* Step 1: Select or Create a Group */
            <>
              <div className="group-add-row">
                <input
                  type="text"
                  className="group-add-input"
                  placeholder="新しいグループ名（例: 高配当）"
                  value={newGroupName}
                  maxLength={40}
                  onChange={(e) => {
                    setNewGroupName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleCreateAndSelectGroup();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm group-add-submit"
                  onClick={handleCreateAndSelectGroup}
                  disabled={!newGroupName.trim()}
                >
                  <Plus size={14} />
                  追加
                </button>
              </div>

              {errorMsg && (
                <div className="form-error" role="alert">
                  {errorMsg}
                </div>
              )}

              {allGroups.length === 0 ? (
                <div className="group-step-empty">
                  <FolderPlus size={22} />
                  <p>
                    上の入力欄から新しいグループ名を入力して「追加」を押すと、銘柄選択画面へ進みます。
                  </p>
                </div>
              ) : (
                <div className="group-picker-section">
                  <div className="group-step-caption">
                    編集したいグループをタップしてください（複数グループへの登録も可能です）
                  </div>
                  <div className="group-picker-list">
                    {allGroups.map((g) => (
                      <div key={g} className="group-picker-row">
                        <button
                          type="button"
                          className="group-picker-btn"
                          onClick={() => {
                            setFilterText('');
                            setErrorMsg(null);
                            setSelectedGroup(g);
                          }}
                        >
                          <span className="group-picker-name">{g}</span>
                          <span className="group-picker-right">
                            <span className="group-picker-count tabular">
                              {groupCounts[g] || 0} 銘柄
                            </span>
                            <ChevronRight size={16} />
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => handleRemoveGroup(g)}
                          title={`「${g}」を削除`}
                          aria-label={`「${g}」を削除`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                  disabled={saving}
                >
                  閉じる
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || pendingUpdates.length === 0}
                >
                  {saving
                    ? '保存中...'
                    : pendingUpdates.length > 0
                    ? `変更を保存 (${pendingUpdates.length}件)`
                    : '保存する'}
                </button>
              </div>
            </>
          ) : (
            /* Step 2: Check / Uncheck Stocks for the Selected Group */
            <>
              <div className="group-selected-bar">
                <span className="group-selected-meta">
                  選択中: <strong>{selectedGroup}</strong>（
                  <span className="tabular">
                    {selectedCount} / {items.length}
                  </span>{' '}
                  銘柄）
                </span>
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => {
                    setSelectedGroup(null);
                    setFilterText('');
                    setErrorMsg(null);
                  }}
                >
                  別のグループを選ぶ
                </button>
              </div>

              {selectedCount === 0 && (
                <p className="group-empty-hint">
                  下のリストから「{selectedGroup}」に登録する銘柄を1つ以上選んで「保存する」を押してください。
                </p>
              )}

              {errorMsg && (
                <div className="form-error" role="alert">
                  {errorMsg}
                </div>
              )}

              {items.length >= 6 && (
                <input
                  type="search"
                  className="group-add-input"
                  placeholder="銘柄名・コードで絞り込み..."
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                />
              )}

              <div className="group-assign-list">
                {sortedItems.length === 0 ? (
                  <div className="group-step-empty">
                    <p>該当する銘柄が見つかりません。</p>
                  </div>
                ) : (
                  sortedItems.map((item) => {
                    const displayName = getDisplayName(item, quotes[item.symbol]);
                    const cat = getItemMarketCategory(item);
                    const itemGroups = assignments[item.id] || [];
                    const checked = itemGroups.includes(selectedGroup);
                    const otherGroups = itemGroups.filter((g) => g !== selectedGroup);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`group-stock-check-row ${checked ? 'is-checked' : ''}`}
                        aria-pressed={checked}
                        onClick={() => handleToggleItemInSelectedGroup(item.id)}
                      >
                        <span className={`group-checkbox ${checked ? 'checked' : ''}`}>
                          {checked && <Check size={13} strokeWidth={3} />}
                        </span>
                        <span className="group-stock-check-body">
                          <span className="group-stock-check-top">
                            {cat === 'jp_stock' && (
                              <span className="market-icon is-jp">日</span>
                            )}
                            {cat === 'us_stock' && (
                              <span className="market-icon is-us">米</span>
                            )}
                            {cat === 'fund' && (
                              <span className="badge-asset is-fund">投信</span>
                            )}
                            <span className="group-assign-name">{displayName}</span>
                            <span className="group-assign-sym tabular">{item.symbol}</span>
                          </span>
                          {otherGroups.length > 0 && (
                            <span className="group-other-tags">
                              他: {otherGroups.join(' / ')}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setSelectedGroup(null);
                    setFilterText('');
                    setErrorMsg(null);
                  }}
                  disabled={saving}
                >
                  グループ一覧へ
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? '保存中...' : '保存する'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
