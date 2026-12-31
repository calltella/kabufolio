import React, { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { StockQuote, WatchlistItem } from '../types';

export const DEFAULT_WATCHLIST_GROUP = '未分類';

const JAPANESE_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;

function getDisplayName(item: WatchlistItem, quote?: StockQuote): string {
  if (item.name && JAPANESE_CHAR_RE.test(item.name)) return item.name;
  if (quote?.name && JAPANESE_CHAR_RE.test(quote.name)) return quote.name;
  return item.name || quote?.name || item.symbol;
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
  const [newGroupName, setNewGroupName] = useState('');
  const [saving, setSaving] = useState(false);

  const allGroups = useMemo(() => {
    const set = new Set<string>(customGroups);
    Object.values(assignments).forEach((list) => list.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [assignments, customGroups]);

  const handleAddGroup = () => {
    const name = newGroupName.trim().replace(/[,、]/g, ' ').slice(0, 40);
    if (!name || name === DEFAULT_WATCHLIST_GROUP) return;
    if (!allGroups.includes(name)) {
      setCustomGroups((prev) => [...prev, name]);
    }
    setNewGroupName('');
  };

  const handleToggleGroup = (itemId: string, groupName: string) => {
    setAssignments((prev) => {
      const current = prev[itemId] || [];
      const exists = current.includes(groupName);
      const next = exists
        ? current.filter((g) => g !== groupName)
        : [...current, groupName];
      return { ...prev, [itemId]: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const updates = items
      .map((item) => {
        const nextMemo = serializeWatchlistGroups(assignments[item.id] || []);
        const prevMemo = serializeWatchlistGroups(initialMap[item.id] || []);
        return { id: item.id, group: nextMemo, changed: nextMemo !== prevMemo };
      })
      .filter((u) => u.changed)
      .map(({ id, group }) => ({ id, group }));

    if (updates.length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await onSave(updates);
      onClose();
    } finally {
      setSaving(false);
    }
  };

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
          <h2 id="watchlist-group-modal-title">ウォッチリストのグループ分け</h2>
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
          <div className="group-add-row">
            <input
              type="text"
              className="group-add-input"
              placeholder="新しいグループ名（例: 高配当 / 半導体）"
              value={newGroupName}
              maxLength={40}
              onChange={(e) => setNewGroupName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddGroup();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleAddGroup}
              disabled={!newGroupName.trim()}
            >
              <Plus size={14} />
              追加
            </button>
          </div>

          {allGroups.length === 0 ? (
            <p className="group-empty-hint">
              上の入力欄からグループを追加すると、各銘柄を複数のグループに振り分けられます。
            </p>
          ) : null}

          <div className="group-assign-list">
            {items.map((item) => {
              const displayName = getDisplayName(item, quotes[item.symbol]);
              const selected = assignments[item.id] || [];
              return (
                <div key={item.id} className="group-assign-row is-multi">
                  <div className="group-assign-info">
                    <span className="group-assign-name">{displayName}</span>
                    <span className="group-assign-sym tabular">{item.symbol}</span>
                  </div>
                  <div className="group-toggle-chips">
                    {allGroups.length === 0 ? (
                      <span className="group-unassigned-label">{DEFAULT_WATCHLIST_GROUP}</span>
                    ) : (
                      allGroups.map((g) => {
                        const active = selected.includes(g);
                        return (
                          <button
                            key={g}
                            type="button"
                            className={`group-toggle-chip ${active ? 'active' : ''}`}
                            aria-pressed={active}
                            onClick={() => handleToggleGroup(item.id, g)}
                          >
                            {active && <Check size={12} />}
                            {g}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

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
              {saving ? '保存中...' : '保存する'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
