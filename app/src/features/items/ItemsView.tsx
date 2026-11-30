import React, { useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Layers,
  Edit2,
  Trash2,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  Tag,
  Barcode,
  RefreshCw,
} from 'lucide-react';
import { useItemStore } from '../../store/item.store';
import { Item } from '../../types/item';
import { AdjustStockModal } from './AdjustStockModal';
import { BarcodeLabelModal } from './BarcodeLabelModal';
import { BulkUpdateItemsModal } from './BulkUpdateItemsModal';
import { PartyRatesModal } from './PartyRatesModal';
import { ItemHistoryDrawer } from './ItemHistoryDrawer';

export const ItemsView: React.FC = () => {
  const [barcodeModalItem, setBarcodeModalItem] = React.useState<Item | null>(null);
  const [isBulkUpdateOpen, setIsBulkUpdateOpen] = React.useState(false);
  const [isPartyRatesOpen, setIsPartyRatesOpen] = React.useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = React.useState(false);
  const [drawerItem, setDrawerItem] = React.useState<Item | null>(null);
  const {
    items,
    categories,
    unitConversions,
    stats,
    selectedItem,
    filter,
    loadItems,
    loadCategories,
    loadUnits,
    loadUnitConversions,
    loadStats,
    setFilter,
    selectItem,
    openCreateModal,
    openEditModal,
    openAdjustStockModal,
    archiveItem,
  } = useItemStore();

  useEffect(() => {
    loadItems();
    loadCategories();
    loadUnits();
    loadUnitConversions();
    loadStats();
  }, [loadItems, loadCategories, loadUnits, loadUnitConversions, loadStats]);

  const handleOpenEdit = (item: Item, e: React.MouseEvent) => {
    e.stopPropagation();
    openEditModal(item);
  };

  const handleOpenAdjust = (item: Item, e: React.MouseEvent) => {
    e.stopPropagation();
    openAdjustStockModal(item);
  };

  const handleArchive = async (item: Item, e: React.MouseEvent) => {
    e.stopPropagation();
    const itemId = item.item_id || item.id;
    if (!itemId) return;
    if (window.confirm(`Are you sure you want to deactivate item "${item.item_name}"?`)) {
      await archiveItem(itemId);
    }
  };

  // Helper to format secondary unit conversion display
  const getSecondaryUnitDisplay = (item: Item) => {
    if (!item.secondary_unit_id || !item.secondary_unit_name) return null;
    const conv = unitConversions.find(
      (c) => c.base_unit_id === item.base_unit_id && c.secondary_unit_id === item.secondary_unit_id
    );
    if (!conv || conv.conversion_rate <= 0) return null;

    const secondaryQty = item.item_stock_quantity / conv.conversion_rate;
    return `(${secondaryQty.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${item.secondary_unit_name})`;
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-10">
      {/* Top Header & Summary Stats */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Package className="w-6 h-6 text-primary" />
            Items & Inventory Catalog
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage goods, services, multi-unit conversions, wholesale pricing, and track live stock valuation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              loadItems();
              loadStats();
            }}
            className="p-2 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh Catalog"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsPartyRatesOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl text-xs border border-border shadow-sm transition-all"
            title="Party-Wise Custom Pricing"
          >
            <Tag className="w-3.5 h-3.5 text-primary" />
            <span>Party Rates</span>
          </button>
          <button
            onClick={() => setIsBulkUpdateOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl text-xs border border-border shadow-sm transition-all"
            title="Bulk Update Item Taxes, Categories, Prices"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Bulk Update</span>
          </button>
          <button
            onClick={() => openCreateModal()}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs shadow-md shadow-emerald-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Stock Valuation</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              ₹
              {(stats?.totalStockValue || 0).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Based on purchase cost</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Catalog Items</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              {stats?.totalItems || items.length}
            </h3>
            <span className="text-[10px] text-muted-foreground">
              {stats?.goodsCount || 0} Goods &bull; {stats?.servicesCount || 0} Services
            </span>
          </div>
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Low Stock Alerts</p>
            <h3 className="text-xl font-bold font-mono text-amber-500 mt-1">
              {stats?.lowStockCount || 0}
            </h3>
            <span className="text-[10px] text-muted-foreground">Items below minimum stock</span>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Active Categories</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              {categories.length}
            </h3>
            <span className="text-[10px] text-muted-foreground">Classification groups</span>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-500 rounded-xl">
            <Tag className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search, Filter Bar & View Controls */}
      <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              value={filter.search || ''}
              onChange={(e) => setFilter({ search: e.target.value })}
              placeholder="Search by Item Name, Barcode / SKU, HSN / SAC code..."
              className="w-full bg-secondary/30 border border-border rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Category Dropdown */}
          <div className="w-full sm:w-56">
            <select
              value={filter.category_id || 0}
              onChange={(e) => setFilter({ category_id: Number(e.target.value) })}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value={0}>All Categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilter({ type: 0, low_stock: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${(!filter.type || filter.type === 0) && !filter.low_stock
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
            >
              All Items ({items.length})
            </button>

            <button
              onClick={() => setFilter({ type: 1, low_stock: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter.type === 1 && !filter.low_stock
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
            >
              Goods Only
            </button>

            <button
              onClick={() => setFilter({ type: 2, low_stock: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter.type === 2 && !filter.low_stock
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
            >
              Services Only
            </button>

            <button
              onClick={() => setFilter({ low_stock: !filter.low_stock })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter.low_stock
                ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                : 'bg-secondary/40 text-amber-500 hover:bg-secondary'
                }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Low Stock Alerts</span>
              {stats && stats.lowStockCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-600/30 text-white rounded-full text-[10px] font-mono">
                  {stats.lowStockCount}
                </span>
              )}
            </button>
          </div>

          <span className="text-[11px] text-muted-foreground font-mono">
            Showing {items.length} items
          </span>
        </div>
      </div>

      {/* Main Items Table */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/60 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
              <tr>
                <th className="py-3 px-4">Item Name & SKU</th>
                <th className="py-3 px-4">Category / HSN</th>
                <th className="py-3 px-4 text-right">Sale Price</th>
                <th className="py-3 px-4 text-right">Purchase Price</th>
                <th className="py-3 px-4 text-right">Stock In Hand</th>
                <th className="py-3 px-4 text-right">Stock Valuation</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium text-xs">No items found matching your filters</p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Click "+ Add Item / Service" above to add products to your catalog
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const itemId = item.item_id || item.id || 0;
                  const isLow =
                    item.item_type === 1 &&
                    item.item_stock_quantity <= (item.item_min_stock_quantity || 0) &&
                    (item.item_min_stock_quantity || 0) > 0;
                  const isSelected = (selectedItem?.item_id || selectedItem?.id) === itemId;
                  const isSearchMatch = Boolean(filter.search && filter.search.trim().length > 0);
                  const secondaryDisplay = getSecondaryUnitDisplay(item);

                  return (
                    <tr
                      key={itemId}
                      onClick={() => {
                        selectItem(item);
                        setDrawerItem(item);
                        setIsHistoryDrawerOpen(true);
                      }}
                      className={`hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer ${isSearchMatch ? 'bg-slate-100 dark:bg-slate-800/80 font-medium' : isSelected ? 'bg-primary/5' : ''
                        }`}
                    >
                      {/* Name & SKU */}
                      <td className="py-3 px-4">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${item.item_type === 1
                              ? 'bg-blue-500/10 text-blue-500'
                              : 'bg-purple-500/10 text-purple-500'
                              }`}
                          >
                            <Package className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-foreground text-xs">
                                {item.item_name}
                              </span>
                              <span
                                className={`text-[9px] px-1.5 py-0.2 rounded font-medium ${item.item_type === 1
                                  ? 'bg-blue-500/10 text-blue-500'
                                  : 'bg-purple-500/10 text-purple-500'
                                  }`}
                              >
                                {item.item_type === 1 ? 'Goods' : 'Service'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                              {item.item_code && (
                                <span className="flex items-center gap-0.5 font-mono">
                                  <Barcode className="w-3 h-3" />
                                  {item.item_code}
                                </span>
                              )}
                              {item.item_location && (
                                <span>&bull; Loc: {item.item_location}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category & HSN */}
                      <td className="py-3 px-4">
                        <div className="text-foreground font-medium">
                          {item.category_name || '-'}
                        </div>
                        {item.item_hsn_sac_code && (
                          <div className="text-[10px] text-muted-foreground font-mono">
                            HSN: {item.item_hsn_sac_code}
                          </div>
                        )}
                      </td>

                      {/* Sale Price */}
                      <td className="py-3 px-4 text-right">
                        <div className="font-mono font-semibold text-foreground">
                          ₹
                          {item.item_sale_unit_price.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-medium ${item.item_tax_type === 2
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'bg-secondary text-muted-foreground'
                            }`}
                        >
                          {item.item_tax_type === 2 ? 'Tax Incl.' : 'Tax Excl.'}
                        </span>
                      </td>

                      {/* Purchase Price */}
                      <td className="py-3 px-4 text-right font-mono text-muted-foreground">
                        ₹
                        {item.item_purchase_unit_price.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>

                      {/* Current Stock */}
                      <td className="py-3 px-4 text-right">
                        {item.item_type === 1 ? (
                          <div>
                            <div className="flex items-center justify-end gap-1.5">
                              <span
                                className={`font-mono font-bold ${isLow ? 'text-amber-500' : 'text-foreground'
                                  }`}
                              >
                                {item.item_stock_quantity}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {item.base_unit_name || 'Units'}
                              </span>
                            </div>
                            {secondaryDisplay && (
                              <div className="text-[10px] text-muted-foreground font-mono">
                                {secondaryDisplay}
                              </div>
                            )}
                            {isLow && (
                              <span className="inline-block text-[9px] px-1 py-0.2 bg-amber-500/10 text-amber-500 rounded font-semibold mt-0.5">
                                Low Stock
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground font-mono text-[10px]">N/A (Service)</span>
                        )}
                      </td>

                      {/* Stock Valuation */}
                      <td className="py-3 px-4 text-right font-mono font-semibold text-foreground">
                        {item.item_type === 1 ? (
                          `₹${(
                            item.item_stock_value ||
                            item.item_stock_quantity * item.item_purchase_unit_price
                          ).toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        ) : (
                          '-'
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        {item.item_is_active === 1 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-500">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                            <XCircle className="w-3 h-3" /> Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.item_type === 1 && (
                            <button
                              onClick={(e) => handleOpenAdjust(item, e)}
                              className="px-2 py-1 bg-secondary/80 hover:bg-secondary text-foreground rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors"
                              title="Adjust Stock"
                            >
                              <SlidersHorizontal className="w-3 h-3 text-primary" />
                              <span>Adjust</span>
                            </button>
                          )}
                          {item.item_type === 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setBarcodeModalItem(item);
                              }}
                              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                              title="Print Barcode Label"
                            >
                              <Barcode className="w-3.5 h-3.5 text-primary" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleOpenEdit(item, e)}
                            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                            title="Edit Item"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleArchive(item, e)}
                            className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Deactivate Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <AdjustStockModal />
      <BarcodeLabelModal
        item={barcodeModalItem}
        isOpen={Boolean(barcodeModalItem)}
        onClose={() => setBarcodeModalItem(null)}
      />
      <BulkUpdateItemsModal
        isOpen={isBulkUpdateOpen}
        onClose={() => setIsBulkUpdateOpen(false)}
        items={items}
        categories={categories}
        taxes={[]}
        onUpdated={() => {
          loadItems();
          loadStats();
        }}
      />
      <PartyRatesModal
        isOpen={isPartyRatesOpen}
        onClose={() => setIsPartyRatesOpen(false)}
        items={items}
      />
      <ItemHistoryDrawer
        item={drawerItem}
        isOpen={isHistoryDrawerOpen}
        onClose={() => {
          setIsHistoryDrawerOpen(false);
          setDrawerItem(null);
        }}
      />
    </div>
  );
};
