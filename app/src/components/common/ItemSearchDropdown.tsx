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
        (it.item_hsn_sac_code && it.item_hsn_sac_code.toLowerCase().includes(q)) ||
        (it.godown_name && it.godown_name.toLowerCase().includes(q)) ||
        (it.purchased_from && it.purchased_from.toLowerCase().includes(q))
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
  const columnGridTemplate =
    'minmax(230px, 2.5fr) 82px 92px 106px 88px minmax(125px, 1.15fr) minmax(125px, 1.15fr)';

  return (
    <div
      className="absolute left-0 top-full mt-1 z-50 w-[950px] xl:w-[1025px] max-w-[94vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Multi-Column Header (125% wide, ordered & proportioned by column) */}
      <div
        style={{ gridTemplateColumns: columnGridTemplate }}
        className="grid gap-3 px-4 py-2 bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 items-center"
      >
        <div>Item Name ({filtered.length})</div>
        <div className="text-right">MRP</div>
        <div className="text-right">Sale Price</div>
        <div className="text-right">Purchase Price</div>
        <div className="text-right">Stock</div>
        <div className="pl-2">Warehouse Name</div>
        <div>Purchased From</div>
      </div>

      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No matching items found.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isHighlighted = idx === highlightedIndex;
            const godownLabel = item.godown_name || item.item_location || 'Main Warehouse';
            const supplierLabel = item.purchased_from || '—';

            return (
              <button
                key={item.item_id || item.id}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                type="button"
                onMouseEnter={() => onHoverIndex?.(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelectItem(item);
                }}
                style={{ gridTemplateColumns: columnGridTemplate }}
                className={cn(
                  'w-full grid gap-3 px-4 py-2.5 text-left items-center transition-colors text-xs',
                  isHighlighted
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                )}
              >
                {/* 1. Item Name & Code (largest column) */}
                <div className="flex items-center gap-2 min-w-0">
                  <Package
                    className={cn(
                      'w-3.5 h-3.5 shrink-0',
                      isHighlighted ? 'text-white' : 'text-blue-500'
                    )}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold truncate leading-tight" title={item.item_name}>
                      {item.item_name}
                    </div>
                    {(item.item_code || item.item_hsn_sac_code) && (
                      <div
                        className={cn(
                          'text-[10px] font-mono truncate mt-0.5',
                          isHighlighted ? 'text-blue-100' : 'text-slate-400'
                        )}
                      >
                        {item.item_code ? `SKU: ${item.item_code}` : ''}
                        {item.item_code && item.item_hsn_sac_code ? ' • ' : ''}
                        {item.item_hsn_sac_code ? `HSN: ${item.item_hsn_sac_code}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. MRP */}
                <div
                  className={cn(
                    'text-right font-mono text-[11px] tabular-nums',
                    isHighlighted ? 'text-blue-50' : 'text-slate-600 dark:text-slate-300'
                  )}
                >
                  ₹{(item.item_mrp || 0).toFixed(2)}
                </div>

                {/* 3. Sale Price */}
                <div
                  className={cn(
                    'text-right font-mono font-bold text-[11px] tabular-nums',
                    isHighlighted
                      ? 'text-white'
                      : mode === 'sale'
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-200'
                  )}
                >
                  ₹{(item.item_sale_unit_price || 0).toFixed(2)}
                </div>

                {/* 4. Purchase Price */}
                <div
                  className={cn(
                    'text-right font-mono text-[11px] tabular-nums',
                    isHighlighted
                      ? 'text-white font-bold'
                      : mode === 'purchase'
                        ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                        : 'text-slate-600 dark:text-slate-300'
                  )}
                >
                  ₹{(item.item_purchase_unit_price || 0).toFixed(2)}
                </div>

                {/* 5. Stock */}
                <div
                  className={cn(
                    'text-right font-mono font-semibold text-[11px] whitespace-nowrap tabular-nums',
                    isHighlighted
                      ? 'text-white'
                      : item.item_stock_quantity > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                  )}
                >
                  {item.item_stock_quantity} {item.base_unit_short_name || ''}
                </div>

                {/* 6. Warehouse Name */}
                <div
                  className={cn(
                    'pl-2 text-[11px] truncate',
                    isHighlighted ? 'text-blue-50' : 'text-slate-600 dark:text-slate-300'
                  )}
                  title={godownLabel}
                >
                  {godownLabel}
                </div>

                {/* 7. Purchased From */}
                <div
                  className={cn(
                    'text-[11px] truncate',
                    isHighlighted ? 'text-blue-50' : 'text-slate-500 dark:text-slate-400'
                  )}
                  title={supplierLabel}
                >
                  {supplierLabel}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Footer: Hints & Quick New Item */}
      <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between gap-3">
        <span className="text-[10px] text-slate-500 dark:text-slate-400">
          Use ↑ / ↓ arrows to browse and Enter to select item
        </span>
        {trimmedQuery && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onCreateNewItem(trimmedQuery);
            }}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Item &quot;{trimmedQuery}&quot;</span>
          </button>
        )}
      </div>
    </div>
  );
};
