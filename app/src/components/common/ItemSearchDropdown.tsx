import React, { useEffect, useMemo, useRef } from 'react';
import { Package, Plus } from 'lucide-react';
import { Item } from '../../types/item';
import { cn } from '../ui/button';

export function filterItemsForDropdown(items: Item[], query: string): Item[] {
  const q = (query || '').trim().toLowerCase();
  const active = items.filter((it) => it.item_is_active !== 0);
  if (!q) return active.slice(0, 40);
  return active
    .filter(
      (it) =>
        it.item_name.toLowerCase().includes(q) ||
        (it.item_code && it.item_code.toLowerCase().includes(q)) ||
        (it.item_hsn_sac_code && it.item_hsn_sac_code.toLowerCase().includes(q))
    )
    .slice(0, 40);
}

interface ItemSearchDropdownProps {
  items: Item[];
  query: string;
  mode: 'sale' | 'purchase';
  onSelectItem: (item: Item) => void;
  onCreateNewItem: (prefillName: string) => void;
  highlightedIndex?: number;
  onHoverIndex?: (index: number) => void;
}

export const ItemSearchDropdown: React.FC<ItemSearchDropdownProps> = ({
  items,
  query,
  mode,
  onSelectItem,
  onCreateNewItem,
  highlightedIndex = -1,
  onHoverIndex,
}) => {
  const filtered = useMemo(() => filterItemsForDropdown(items, query), [items, query]);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (highlightedIndex >= 0) {
      rowRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  const trimmedQuery = query.trim();

  return (
    <div className="absolute left-0 top-full mt-1 z-50 w-[440px] max-w-[90vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden">
      <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <span>Items ({filtered.length}) • ↑↓ to navigate, Enter to select</span>
        <span>{mode === 'sale' ? 'Sale Rate / Stock' : 'Purchase Rate / Stock'}</span>
      </div>

      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
            No matching items found.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isHighlighted = idx === highlightedIndex;
            const rate =
              mode === 'sale'
                ? item.item_sale_unit_price || item.item_mrp || 0
                : item.item_purchase_unit_price || 0;

            return (
              <button
                key={item.item_id || item.id}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                type="button"
                onMouseEnter={() => onHoverIndex?.(idx)}
                onMouseDown={(e) => {
                  // Prevent input blur before selection completes
                  e.preventDefault();
                  onSelectItem(item);
                }}
                className={cn(
                  'w-full px-3.5 py-2 text-left flex items-center justify-between gap-3 transition-colors',
                  isHighlighted
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Package className={cn('w-3.5 h-3.5 shrink-0', isHighlighted ? 'text-primary-foreground' : 'text-slate-400')} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.item_name}</div>
                    <div className={cn('text-[10px] flex items-center gap-2', isHighlighted ? 'opacity-85' : 'text-slate-500')}>
                      {item.item_code && <span className="font-mono">SKU: {item.item_code}</span>}
                      {item.item_hsn_sac_code && <span className="font-mono">HSN: {item.item_hsn_sac_code}</span>}
                      {item.item_mrp > 0 && <span>MRP ₹{item.item_mrp.toFixed(0)}</span>}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-bold">₹{rate.toFixed(2)}</div>
                  <div
                    className={cn(
                      'text-[10px] font-mono',
                      isHighlighted
                        ? 'opacity-90'
                        : item.item_stock_quantity > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                    )}
                  >
                    Stock: {item.item_stock_quantity} {item.base_unit_short_name || ''}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {trimmedQuery && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onCreateNewItem(trimmedQuery);
          }}
          className="w-full px-3.5 py-2 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-primary/10 text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Item "{trimmedQuery}"</span>
        </button>
      )}
    </div>
  );
};
