import React from 'react';
import { Plus, Package } from 'lucide-react';
import { Item } from '../../types/item';

interface ItemSearchDropdownProps {
  items: Item[];
  query: string;
  mode: 'sale' | 'purchase';
  onSelectItem: (item: Item) => void;
  onCreateNewItem: (prefillName: string) => void;
}

export const ItemSearchDropdown: React.FC<ItemSearchDropdownProps> = ({
  items,
  query,
  mode,
  onSelectItem,
  onCreateNewItem,
}) => {
  const cleanQuery = (query || '').trim();
  const qLower = cleanQuery.toLowerCase();

  const filteredItems = items
    .filter(
      (it) =>
        !qLower ||
        it.item_name.toLowerCase().includes(qLower) ||
        (it.item_code && it.item_code.toLowerCase().includes(qLower)) ||
        (it.item_hsn_sac_code && it.item_hsn_sac_code.toLowerCase().includes(qLower))
    )
    .slice(0, 40);

  const exactExists =
    cleanQuery.length > 0 &&
    items.some((it) => it.item_name.toLowerCase() === qLower);

  return (
    <div
      className="fixed sm:absolute left-4 sm:left-0 top-auto sm:top-full mt-1 w-[860px] max-w-[90vw] bg-slate-50/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 shadow-2xl rounded-xl z-[70] overflow-hidden animate-in fade-in duration-100 backdrop-blur-sm"
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Top Action Bar */}
      <div className="px-3.5 py-2 bg-white dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onCreateNewItem(cleanQuery)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/80 text-blue-700 dark:text-blue-300 font-bold text-xs border border-blue-200 dark:border-blue-800 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{cleanQuery && !exactExists ? `Add New Item "${cleanQuery}"` : 'Add New Item'}</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-700 dark:text-slate-200">{filteredItems.length}</strong>{' '}
            {filteredItems.length === 1 ? 'item' : 'items'}
          </span>
          {cleanQuery && !exactExists && (
            <span className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
              Press Enter ↵ to create
            </span>
          )}
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-12 gap-2 px-3.5 py-2 bg-slate-100/90 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
        <div className="col-span-3">ITEM NAME / CODE</div>
        <div className="col-span-2 text-right">MRP</div>
        <div className="col-span-2 text-right">SALE PRICE</div>
        <div className="col-span-2 text-right">PURCHASE PRICE</div>
        <div className="col-span-2 text-right">WHOLESALE (MIN QTY)</div>
        <div className="col-span-1 text-right">STOCK</div>
      </div>

      {/* Items List */}
      <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800 bg-white/80 dark:bg-slate-900/80">
        {filteredItems.map((item) => {
          const stock = item.item_stock_quantity || 0;
          const mrp = Number(item.item_mrp || 0);
          const salePrice = Number(item.item_sale_unit_price || 0);
          const purchasePrice = Number(item.item_purchase_unit_price || 0);
          const wholesalePrice = Number(item.item_wholesale_price || 0);
          const minWholesaleQty = Number(item.item_min_wholesale_qty || 0);

          return (
            <div
              key={item.item_id || item.id}
              onClick={() => onSelectItem(item)}
              className="grid grid-cols-12 gap-2 px-3.5 py-2.5 hover:bg-blue-50/90 dark:hover:bg-slate-800 cursor-pointer items-center text-xs transition-colors group"
            >
              {/* Item Name, SKU & Category */}
              <div className="col-span-3 min-w-0 pr-1">
                <div className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                  {item.item_name}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono truncate mt-0.5">
                  <span>{item.category_name || 'General'}</span>
                  {item.item_code && <span>• #{item.item_code}</span>}
                </div>
              </div>

              {/* MRP */}
              <div className="col-span-2 text-right font-mono text-slate-600 dark:text-slate-300">
                {mrp > 0 ? `₹${mrp.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
              </div>

              {/* Sale Price */}
              <div
                className={`col-span-2 text-right font-mono ${
                  mode === 'sale'
                    ? 'font-bold text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                ₹{salePrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>

              {/* Purchase Price */}
              <div
                className={`col-span-2 text-right font-mono ${
                  mode === 'purchase'
                    ? 'font-bold text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                ₹{purchasePrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>

              {/* Wholesale Price & Min Qty */}
              <div className="col-span-2 text-right font-mono">
                {wholesalePrice > 0 ? (
                  <div>
                    <div className="text-slate-700 dark:text-slate-200 font-semibold">
                      ₹{wholesalePrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Min {minWholesaleQty > 0 ? minWholesaleQty : 1} {item.base_unit_name || ''}
                    </div>
                  </div>
                ) : (
                  <span className="text-slate-400">-</span>
                )}
              </div>

              {/* Stock Qty */}
              <div
                className={`col-span-1 text-right font-mono font-bold ${
                  stock > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                }`}
              >
                <div>{stock}</div>
                {item.base_unit_name && (
                  <div className="text-[9px] font-normal text-slate-400">{item.base_unit_name}</div>
                )}
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs space-y-2">
            <Package className="w-6 h-6 mx-auto text-slate-400 opacity-60" />
            <div>No matching items found in catalog.</div>
          </div>
        )}
      </div>
    </div>
  );
};
