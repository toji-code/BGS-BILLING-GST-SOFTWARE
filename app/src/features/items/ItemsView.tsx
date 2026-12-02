import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Layers,
  Edit2,
  Trash2,
  SlidersHorizontal,
  Tag,
  Barcode,
  RefreshCw,
  FileText,
  ExternalLink,
  MapPin,
  Printer,
  Warehouse,
  ArrowLeftRight,
} from 'lucide-react';
import { PrintPreviewTarget } from '../../types/print';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';
import { useItemStore } from '../../store/item.store';
import { useInventoryStore } from '../../store/inventory.store';
import { useUIStore } from '../../store/ui.store';
import { Item } from '../../types/item';
import { AdjustStockModal } from './AdjustStockModal';
import { BarcodeLabelModal } from './BarcodeLabelModal';
import { BulkUpdateItemsModal } from './BulkUpdateItemsModal';
import { PartyRatesModal } from './PartyRatesModal';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';

interface ItemTxnRecord {
  lineitem_id: number;
  lineitem_txn_id: number;
  item_id: number;
  item_name: string;
  quantity: number;
  priceperunit: number;
  total_amount: number;
  lineitem_tax_amount: number;
  lineitem_discount_amount: number;
  txn_id: number;
  txn_type: number;
  txn_ref_number_char: string;
  txn_date: string;
  txn_status: number;
  created_at: string;
  party_id: number;
  party_name: string;
  party_phone: string;
}

function getTxnLabel(txnType: number): string {
  switch (txnType) {
    case 1:
    case 101:
      return 'Sale Invoice';
    case 2:
      return 'Purchase Bill';
    case 21:
      return 'Sale Return';
    case 23:
      return 'Purchase Return';
    case 24:
      return 'Sale Order';
    case 27:
      return 'Estimate';
    case 28:
      return 'Purchase Order';
    case 30:
      return 'Delivery Challan';
    default:
      return `Txn #${txnType}`;
  }
}

export const ItemsView: React.FC = () => {
  const { openEditableTransaction, setCurrentRoute } = useUIStore();
  const { openTransferModal, loadStores } = useInventoryStore();
  const [barcodeModalItem, setBarcodeModalItem] = useState<Item | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintPreviewTarget | null>(null);
  const [isBulkUpdateOpen, setIsBulkUpdateOpen] = useState(false);
  const [isPartyRatesOpen, setIsPartyRatesOpen] = useState(false);
  const [itemHistory, setItemHistory] = useState<ItemTxnRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'SALES' | 'PURCHASES'>('ALL');
  const itemRowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleItemSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;
    const selectedId = selectedItem?.item_id || selectedItem?.id;
    const currentIdx = items.findIndex((it) => (it.item_id || it.id) === selectedId);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % items.length;
      selectItem(items[nextIdx]);
      itemRowRefs.current[nextIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = currentIdx <= 0 ? items.length - 1 : currentIdx - 1;
      selectItem(items[prevIdx]);
      itemRowRefs.current[prevIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = currentIdx >= 0 ? items[currentIdx] : items[0];
      if (target) selectItem(target);
    }
  };

  const {
    items,
    categories,
    unitConversions,
    stats,
    selectedItem,
    filter,
    isLoading,
    loadItems,
    loadCategories,
    loadUnits,
    loadUnitConversions,
    loadStats,
    getItemHistory,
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

  useEffect(() => {
    const fetchHistory = () => {
      const id = selectedItem?.item_id || selectedItem?.id || 0;
      if (selectedItem && id) {
        setIsLoadingHistory(true);
        getItemHistory(id, selectedItem.item_name)
          .then((data) => setItemHistory(data || []))
          .finally(() => setIsLoadingHistory(false));
      } else {
        setItemHistory([]);
      }
    };

    fetchHistory();
    const onDataChanged = () => {
      loadItems();
      loadStats();
      fetchHistory();
    };
    window.addEventListener('bgs:data-changed', onDataChanged);
    return () => window.removeEventListener('bgs:data-changed', onDataChanged);
  }, [selectedItem, getItemHistory, loadItems, loadStats]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'SALES') {
      return itemHistory.filter((h) => [1, 21, 24, 27, 30, 83, 101].includes(h.txn_type));
    }
    if (historyFilter === 'PURCHASES') {
      return itemHistory.filter((h) => [2, 23, 28].includes(h.txn_type));
    }
    return itemHistory;
  }, [itemHistory, historyFilter]);

  const historySummary = useMemo(() => {
    let soldQty = 0;
    let purchasedQty = 0;
    for (const h of itemHistory) {
      if (h.txn_type === 1 || h.txn_type === 101) soldQty += h.quantity || 0;
      else if (h.txn_type === 2) purchasedQty += h.quantity || 0;
    }
    return { soldQty, purchasedQty };
  }, [itemHistory]);

  const handleArchive = async (item: Item) => {
    const itemId = item.item_id || item.id;
    if (!itemId) return;
    if (window.confirm(`Are you sure you want to deactivate item "${item.item_name}"?`)) {
      await archiveItem(itemId);
    }
  };

  const getSecondaryUnitDisplay = (item: Item) => {
    if (!item.secondary_unit_id || !item.secondary_unit_name) return null;
    const conv = unitConversions.find(
      (c) => c.base_unit_id === item.base_unit_id && c.secondary_unit_id === item.secondary_unit_id
    );
    if (!conv || conv.conversion_rate <= 0) return null;
    const secondaryQty = item.item_stock_quantity / conv.conversion_rate;
    return `${secondaryQty.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${item.secondary_unit_name}`;
  };

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Compact Top Header & Mini KPI Strip (Freeing Vertical Space like Parties Page) */}
      <div className="px-6 py-2.5 border-b border-border bg-card/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-bold text-foreground">Items & Inventory</h1>
          <Badge variant="outline" className="ml-1 font-mono">
            {stats?.totalItems ?? items.length} Items
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Compact Stock Valuation Pill */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
            <Layers className="w-3.5 h-3.5 text-emerald-500" />
            <div>
              <span className="text-muted-foreground block text-[10px] leading-tight">Stock Value</span>
              <span className="font-semibold font-mono text-emerald-500">
                ₹{(stats?.totalStockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Compact Low Stock Pill */}
          <button
            type="button"
            onClick={() => setFilter({ low_stock: !filter.low_stock })}
            className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-xs transition-colors ${
              filter.low_stock
                ? 'bg-amber-500/20 border-amber-500 text-amber-500'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-500 hover:bg-amber-500/15'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <div className="text-left">
              <span className="text-muted-foreground block text-[10px] leading-tight">Low Stock</span>
              <span className="font-semibold font-mono">{stats?.lowStockCount || 0} Alerts</span>
            </div>
          </button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              loadItems();
              loadStats();
            }}
            className="h-8 px-2.5"
            title="Refresh Items"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setPrintTarget({
                kind: 'report',
                report: {
                  title: 'INVENTORY & STOCK VALUATION REPORT',
                  dateRange: `Generated on ${new Date().toLocaleDateString('en-IN')}`,
                  summaryCards: [
                    { label: 'Total SKUs', value: `${items.length}` },
                    {
                      label: 'Total Stock Value',
                      value: `₹${(stats?.totalStockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                    },
                    { label: 'Low Stock Alerts', value: `${stats?.lowStockCount || 0}` },
                  ],
                  columns: [
                    { key: 'name', label: 'Item Name' },
                    { key: 'hsn', label: 'HSN/SAC', isMono: true },
                    { key: 'mrp', label: 'MRP (₹)', align: 'right', isCurrency: true },
                    { key: 'sale', label: 'Sale Price', align: 'right', isCurrency: true },
                    { key: 'purchase', label: 'Purch. Price', align: 'right', isCurrency: true },
                    { key: 'stock', label: 'Stock Qty', align: 'right', isMono: true },
                    { key: 'value', label: 'Stock Value (₹)', align: 'right', isCurrency: true },
                  ],
                  rows: items.map((it) => ({
                    name: it.item_name,
                    hsn: it.item_hsn_sac_code || '—',
                    mrp: Number(it.item_mrp || 0).toFixed(2),
                    sale: Number(it.item_sale_unit_price || 0).toFixed(2),
                    purchase: Number(it.item_purchase_unit_price || 0).toFixed(2),
                    stock: `${it.item_stock_quantity || 0} ${it.base_unit_name || 'PCS'}`,
                    value: `₹${Number(it.item_stock_value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                  })),
                  totalsRow: {
                    name: 'TOTAL INVENTORY VALUATION',
                    value: `₹${(stats?.totalStockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                  },
                },
              })
            }
            className="h-8 text-xs gap-1"
            title="Print Stock Valuation Report"
          >
            <Printer className="w-3.5 h-3.5 text-primary" />
            <span>Print Stock</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsPartyRatesOpen(true)}
            className="h-8 text-xs gap-1"
          >
            <Tag className="w-3.5 h-3.5 text-primary" />
            <span>Party Rates</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsBulkUpdateOpen(true)}
            className="h-8 text-xs gap-1"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Bulk Update</span>
          </Button>

          <Button size="sm" onClick={() => openCreateModal()} className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </Button>
        </div>
      </div>

      {/* Main Split-Pane Container (Matching Parties Page Layout) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Master List: Scrolling Item Catalog */}
        <div className="w-80 md:w-96 border-r border-border flex flex-col bg-card/20 shrink-0">
          {/* Search & Filters */}
          <div className="p-3 border-b border-border space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search item, SKU, HSN, MRP..."
                value={filter.search || ''}
                onChange={(e) => setFilter({ search: e.target.value })}
                onKeyDown={handleItemSearchKeyDown}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <div className="grid grid-cols-3 gap-1 p-1 bg-secondary rounded-md text-[11px] font-medium text-center flex-1">
                <button
                  type="button"
                  onClick={() => setFilter({ type: 0, low_stock: false })}
                  className={`py-1 rounded ${
                    (!filter.type || filter.type === 0) && !filter.low_stock
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFilter({ type: 1, low_stock: false })}
                  className={`py-1 rounded ${
                    filter.type === 1 && !filter.low_stock
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Products
                </button>
                <button
                  type="button"
                  onClick={() => setFilter({ type: 2, low_stock: false })}
                  className={`py-1 rounded ${
                    filter.type === 2 && !filter.low_stock
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Services
                </button>
              </div>

              <select
                value={filter.category_id || 0}
                onChange={(e) => setFilter({ category_id: Number(e.target.value) })}
                className="w-28 py-1.5 px-2 rounded-md bg-secondary border border-border text-[11px] text-foreground outline-none"
                title="Filter by category"
              >
                <option value={0}>All Cat.</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Left Column Header Labels (including MRP, without Status) */}
          <div className="px-3 py-1.5 bg-secondary/40 border-b border-border/70 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Item / MRP</span>
            <span>Stock Qty</span>
          </div>

          {/* Scrolling Items List */}
          <div className="flex-1 overflow-y-auto divide-y divide-border/50">
            {isLoading && items.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">Loading items...</div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <Package className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                <p className="text-xs text-muted-foreground">No items found</p>
                <Button size="sm" variant="outline" onClick={() => openCreateModal()}>
                  + Add First Item
                </Button>
              </div>
            ) : (
              items.map((item, iIdx) => {
                const itemId = item.item_id || item.id || 0;
                const isSelected = (selectedItem?.item_id || selectedItem?.id) === itemId;
                const isLow =
                  item.item_type === 1 &&
                  item.item_stock_quantity <= (item.item_min_stock_quantity || 0) &&
                  (item.item_min_stock_quantity || 0) > 0;

                return (
                  <div
                    key={itemId}
                    ref={(el) => {
                      itemRowRefs.current[iIdx] = el;
                    }}
                    onClick={() => selectItem(item)}
                    className={`p-3 cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                      isSelected ? 'bg-primary/10 border-l-4 border-primary' : 'hover:bg-secondary/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="font-semibold text-xs text-foreground truncate">
                          {item.item_name}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-medium shrink-0 ${
                            item.item_type === 1
                              ? 'bg-blue-500/10 text-blue-400'
                              : 'bg-purple-500/10 text-purple-400'
                          }`}
                        >
                          {item.item_type === 1 ? 'Product' : 'Service'}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate flex items-center gap-2">
                        <span>MRP: ₹{Number(item.item_mrp || 0).toLocaleString('en-IN')}</span>
                        <span>•</span>
                        <span>Sale: ₹{Number(item.item_sale_unit_price || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {item.item_type === 1 ? (
                        <>
                          <span
                            className={`text-xs font-mono font-bold block ${
                              isLow
                                ? 'text-amber-500'
                                : item.item_stock_quantity > 0
                                  ? 'text-emerald-500'
                                  : 'text-rose-500'
                            }`}
                          >
                            {item.item_stock_quantity} {item.base_unit_name || 'PCS'}
                          </span>
                          {item.item_code && (
                            <span className="text-[10px] font-mono text-muted-foreground/70 block">
                              #{item.item_code}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[10px] font-mono text-muted-foreground">Service</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Details & Item Transaction History Pane */}
        <div className="flex-1 flex flex-col bg-background overflow-hidden">
          {selectedItem ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Top ~1/3 Compact Item Specifications Card */}
              <div className="px-5 py-3 border-b border-border bg-card/30 shrink-0 max-h-[38%] overflow-y-auto space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-foreground truncate">
                        {selectedItem.item_name}
                      </h2>
                      <Badge variant={selectedItem.item_type === 1 ? 'default' : 'outline'} className="text-[10px] py-0 h-5">
                        {selectedItem.item_type === 1 ? 'Goods' : 'Service'}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] py-0 h-5 text-muted-foreground">
                        {selectedItem.category_name || 'General'}
                      </Badge>
                      {selectedItem.item_code && (
                        <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                          <Barcode className="w-3 h-3 text-primary" />
                          {selectedItem.item_code}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground mt-1">
                      <span>HSN / SAC: <strong className="font-mono text-foreground">{selectedItem.item_hsn_sac_code || 'N/A'}</strong></span>
                      <span>Tax Slab: <strong className="font-mono text-foreground">{selectedItem.tax_rate ?? 0}% ({selectedItem.item_tax_type === 2 ? 'Inclusive' : 'Exclusive'})</strong></span>
                      <span>Base Unit: <strong className="text-foreground">{selectedItem.base_unit_name || 'PCS'}</strong></span>
                      {selectedItem.item_location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-primary" />
                          {selectedItem.item_location}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {selectedItem.item_type === 1 && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAdjustStockModal(selectedItem)}
                          className="h-7 px-2.5 text-[11px] gap-1"
                        >
                          <SlidersHorizontal className="w-3 h-3 text-primary" />
                          Adjust Stock
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBarcodeModalItem(selectedItem)}
                          className="h-7 px-2"
                          title="Print Barcode Label"
                        >
                          <Barcode className="w-3.5 h-3.5 text-primary" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(selectedItem)}
                      className="h-7 px-2.5 text-[11px] gap-1"
                    >
                      <Edit2 className="w-3 h-3" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleArchive(selectedItem)}
                      className="h-7 px-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      title="Deactivate Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Compact 5-Column Pricing & Inventory Specs Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="px-3 py-2 rounded-lg bg-secondary/40 border border-border">
                    <span className="text-[10px] text-muted-foreground block">MRP</span>
                    <span className="text-sm font-bold font-mono text-foreground">
                      ₹{Number(selectedItem.item_mrp || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-secondary/40 border border-border">
                    <span className="text-[10px] text-muted-foreground block">Sale Price</span>
                    <span className="text-sm font-bold font-mono text-blue-600 dark:text-blue-400">
                      ₹{Number(selectedItem.item_sale_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-secondary/40 border border-border">
                    <span className="text-[10px] text-muted-foreground block">Purchase Price</span>
                    <span className="text-sm font-bold font-mono text-foreground">
                      ₹{Number(selectedItem.item_purchase_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-secondary/40 border border-border">
                    <span className="text-[10px] text-muted-foreground block">Wholesale Rate</span>
                    <span className="text-sm font-bold font-mono text-foreground block">
                      ₹{Number(selectedItem.item_wholesale_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                    {selectedItem.item_min_wholesale_qty > 0 && (
                      <span className="text-[10px] text-muted-foreground font-mono">
                        Min {selectedItem.item_min_wholesale_qty} {selectedItem.base_unit_name || ''}
                      </span>
                    )}
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-secondary/40 border border-border">
                    <span className="text-[10px] text-muted-foreground block">Stock Qty & Value</span>
                    {selectedItem.item_type === 1 ? (
                      <>
                        <span
                          className={`text-sm font-bold font-mono block ${
                            selectedItem.item_stock_quantity > 0 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {selectedItem.item_stock_quantity} {selectedItem.base_unit_name || 'PCS'}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          Val ₹{Number(
                            selectedItem.item_stock_value ||
                              selectedItem.item_stock_quantity * selectedItem.item_purchase_unit_price
                          ).toLocaleString('en-IN')}
                          {getSecondaryUnitDisplay(selectedItem) ? ` • ${getSecondaryUnitDisplay(selectedItem)}` : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-mono text-muted-foreground">N/A (Service)</span>
                    )}
                  </div>
                </div>

                {/* Per-Godown / Warehouse Stock Breakdown Card */}
                {selectedItem.item_type === 1 && (
                  <div className="rounded-xl border border-border bg-secondary/20 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Warehouse className="w-3.5 h-3.5 text-primary" />
                        <span>Godown / Warehouse Stock Breakdown</span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {(selectedItem.warehouse_breakdown || []).length || 1} Locations
                        </Badge>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          loadStores();
                          const defaultFrom =
                            selectedItem.warehouse_breakdown?.find((b) => b.quantity > 0)?.store_id ||
                            selectedItem.warehouse_breakdown?.[0]?.store_id ||
                            1;
                          openTransferModal({
                            fromStoreId: defaultFrom,
                            itemId: selectedItem.item_id || selectedItem.id,
                          });
                          setCurrentRoute('warehouses');
                        }}
                        className="h-6 px-2 text-[11px] gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-primary" />
                        Transfer Stock
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {(selectedItem.warehouse_breakdown && selectedItem.warehouse_breakdown.length > 0
                        ? selectedItem.warehouse_breakdown
                        : [
                            {
                              store_id: 1,
                              store_name: selectedItem.godown_name || 'Main Warehouse / Store',
                              store_code: 'MAIN',
                              quantity: selectedItem.item_stock_quantity || 0,
                              rack_bin_location: selectedItem.item_location || '',
                            },
                          ]
                      ).map((wb) => (
                        <div
                          key={wb.store_id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-card border border-border/80 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{wb.store_name}</div>
                            <div className="text-[10px] text-muted-foreground font-mono truncate">
                              {wb.store_code}
                              {wb.rack_bin_location ? ` • Rack: ${wb.rack_bin_location}` : ''}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className={`font-mono font-bold ${
                                wb.quantity > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
                              }`}
                            >
                              {wb.quantity} {selectedItem.base_unit_short_name || 'PCS'}
                            </div>
                            <div className="text-[10px] font-mono text-muted-foreground">
                              ₹{Math.round(wb.quantity * (selectedItem.item_purchase_unit_price || 0)).toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom ~2/3 Dedicated Item Transaction Ledger */}
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 border-b border-border bg-card/20 shrink-0">
                  <div className="flex items-center gap-2 text-xs font-bold text-primary">
                    <FileText className="w-4 h-4" />
                    <span>Item Transactions</span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      Sold: {historySummary.soldQty} • Inward: {historySummary.purchasedQty}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center bg-secondary/60 p-0.5 rounded-lg border border-border text-[10px] font-semibold">
                      {(['ALL', 'SALES', 'PURCHASES'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setHistoryFilter(tab)}
                          className={`px-2 py-0.5 rounded transition-colors ${
                            historyFilter === tab
                              ? 'bg-card text-primary shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tab === 'ALL' ? `All (${itemHistory.length})` : tab === 'SALES' ? 'Sales' : 'Purchases'}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-muted-foreground hidden sm:inline">
                      Click any row to open invoice / bill
                    </span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {isLoadingHistory ? (
                    <div className="py-12 text-center text-xs text-muted-foreground">
                      Loading item transaction history...
                    </div>
                  ) : filteredHistory.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-border rounded-xl space-y-2">
                      <Package className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                      <h3 className="text-xs font-semibold text-foreground">No Transactions Found</h3>
                      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                        Bills, purchase invoices, and orders containing {selectedItem.item_name} will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="border border-border rounded-xl overflow-hidden shadow-xs bg-card">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold tracking-wider border-b border-border">
                          <tr>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 font-mono">Reference ID</th>
                            <th className="py-2.5 px-3">Party Name</th>
                            <th className="py-2.5 px-3 text-right font-mono">Qty</th>
                            <th className="py-2.5 px-3 text-right font-mono">Price / Unit</th>
                            <th className="py-2.5 px-3 text-right font-mono">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {filteredHistory.map((h) => {
                            const isSale = h.txn_type === 1 || h.txn_type === 101;
                            const isPurchase = h.txn_type === 2;
                            return (
                              <tr
                                key={`${h.txn_id}-${h.lineitem_id}`}
                                onClick={() => h.txn_id && openEditableTransaction(h.txn_id, h.txn_type)}
                                className="hover:bg-primary/5 cursor-pointer transition-colors group"
                                title="Click to open editable bill / invoice"
                              >
                                <td className="py-2.5 px-3 font-mono text-muted-foreground whitespace-nowrap">
                                  {h.txn_date}
                                </td>
                                <td className="py-2.5 px-3">
                                  <Badge
                                    variant={isSale ? 'default' : isPurchase ? 'secondary' : 'outline'}
                                    className="text-[10px] font-medium"
                                  >
                                    {getTxnLabel(h.txn_type)}
                                  </Badge>
                                </td>
                                <td className="py-2.5 px-3 font-mono font-semibold text-foreground">
                                  <span className="inline-flex items-center gap-1 group-hover:text-primary transition-colors">
                                    <span>{h.txn_ref_number_char || `TXN-${h.txn_id}`}</span>
                                    <ExternalLink className="w-3 h-3 opacity-50 group-hover:opacity-100 text-primary" />
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-foreground truncate max-w-xs">
                                  {h.party_name || 'Cash / Direct'}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono font-bold ${
                                    isSale ? 'text-rose-500' : isPurchase ? 'text-emerald-500' : 'text-foreground'
                                  }`}
                                >
                                  {isSale ? `-${h.quantity}` : isPurchase ? `+${h.quantity}` : h.quantity}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                                  ₹{Number(h.priceperunit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                                  ₹{Number(h.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Package className="w-12 h-12 text-muted-foreground/30" />
              <h3 className="text-sm font-semibold text-foreground">Select an Item</h3>
              <p className="text-xs text-muted-foreground max-w-xs">
                Choose an item from the catalog on the left to view MRP, pricing, stock valuation, and full transaction history.
              </p>
            </div>
          )}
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

      <UniversalPrintPreviewModal
        target={printTarget}
        isOpen={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
      />
    </div>
  );
};
