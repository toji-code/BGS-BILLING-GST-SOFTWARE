import React, { useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Search,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  DollarSign,
  User,
  CreditCard,
  QrCode,
  Banknote,
  Receipt,
  RotateCcw,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  X,
  Check,
  ShoppingBag,
} from 'lucide-react';
import { usePOSStore } from '../../store/pos.store';
import { useItemStore } from '../../store/item.store';
import { usePartyStore } from '../../store/party.store';
import { useUIStore } from '../../store/ui.store';
import { Item } from '../../types/item';
import { InvoicePrintPreviewModal } from '../sales/InvoicePrintPreviewModal';

export const POSBillingView: React.FC = () => {
  const {
    cartItems,
    customerName,
    customerPhone,
    paymentModeId,
    tenderedCash,
    heldBills,
    isHeldBillsModalOpen,
    isCustomerModalOpen,
    lastCompletedTxn,
    isReceiptModalOpen,
    searchQuery,
    isProcessing,
    error,
    setSearchQuery,
    addItemByBarcodeOrItem,
    updateItemQty,
    updateItemPrice,
    updateItemDiscount,
    removeItem,
    clearCart,
    setCustomer,
    setPaymentMode,
    setTenderedCash,
    holdCurrentBill,
    recallHeldBill,
    deleteHeldBill,
    toggleHeldBillsModal,
    toggleCustomerModal,
    closeReceiptModal,
    completePOSCheckout,
    getTotals,
  } = usePOSStore();

  const { items, loadItems } = useItemStore();
  const { parties, loadParties } = usePartyStore();
  const { setCurrentRoute } = useUIStore();

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const tenderedInputRef = useRef<HTMLInputElement>(null);
  const [itemSearchResults, setItemSearchResults] = useState<Item[]>([]);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);

  // New quick customer state in customer modal
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustPhone, setQuickCustPhone] = useState('');
  const [partySearch, setPartySearch] = useState('');

  // Load items and parties on mount
  useEffect(() => {
    loadItems();
    loadParties();
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  }, [loadItems, loadParties]);

  // Totals
  const totals = getTotals();

  // Search filter
  useEffect(() => {
    if (!searchQuery.trim()) {
      setItemSearchResults([]);
      setIsSearchDropdownOpen(false);
      return;
    }

    const q = searchQuery.toLowerCase().trim();
    const matched = items.filter(
      (item) =>
        item.item_name.toLowerCase().includes(q) ||
        (item.item_code && item.item_code.toLowerCase().includes(q)) ||
        (item.item_hsn_sac_code && item.item_hsn_sac_code.includes(q))
    );
    setItemSearchResults(matched.slice(0, 10));
    setIsSearchDropdownOpen(matched.length > 0);
    setSelectedSearchIndex(0);
  }, [searchQuery, items]);

  // Barcode / Item submit
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;

    // 1. Direct exact barcode / code match
    const exactMatch = items.find(
      (it) =>
        it.item_code?.toLowerCase() === query.toLowerCase() ||
        it.item_name.toLowerCase() === query.toLowerCase()
    );

    if (exactMatch) {
      addItemByBarcodeOrItem(exactMatch, 1);
      setSearchQuery('');
      setIsSearchDropdownOpen(false);
      if (barcodeInputRef.current) barcodeInputRef.current.focus();
      return;
    }

    // 2. If dropdown has items, pick the selected one
    if (itemSearchResults.length > 0) {
      const selectedItem = itemSearchResults[selectedSearchIndex] || itemSearchResults[0];
      addItemByBarcodeOrItem(selectedItem, 1);
      setSearchQuery('');
      setIsSearchDropdownOpen(false);
      if (barcodeInputRef.current) barcodeInputRef.current.focus();
      return;
    }
  };

  // Keyboard navigation for search dropdown & zero-mouse shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if receipt modal is open
      if (isReceiptModalOpen) return;

      // Ctrl + B: Focus Barcode
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        barcodeInputRef.current?.focus();
        barcodeInputRef.current?.select();
        return;
      }

      // Ctrl + Enter: Complete Checkout
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (cartItems.length > 0 && !isProcessing) {
          completePOSCheckout();
        }
        return;
      }

      // F1: Customer Modal
      if (e.key === 'F1') {
        e.preventDefault();
        toggleCustomerModal(true);
        return;
      }

      // F8: Hold Bill
      if (e.key === 'F8') {
        e.preventDefault();
        if (cartItems.length > 0) {
          holdCurrentBill();
        }
        return;
      }

      // F9: Recall Held Bills
      if (e.key === 'F9') {
        e.preventDefault();
        toggleHeldBillsModal(true);
        return;
      }

      // F12: Focus Tendered Cash
      if (e.key === 'F12') {
        e.preventDefault();
        tenderedInputRef.current?.focus();
        tenderedInputRef.current?.select();
        return;
      }

      // Dropdown navigation
      if (isSearchDropdownOpen) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedSearchIndex((prev) =>
            prev < itemSearchResults.length - 1 ? prev + 1 : 0
          );
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedSearchIndex((prev) =>
            prev > 0 ? prev - 1 : itemSearchResults.length - 1
          );
        } else if (e.key === 'Escape') {
          setIsSearchDropdownOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isReceiptModalOpen,
    isSearchDropdownOpen,
    itemSearchResults,
    selectedSearchIndex,
    cartItems.length,
    isProcessing,
    completePOSCheckout,
    holdCurrentBill,
    toggleCustomerModal,
    toggleHeldBillsModal,
  ]);

  // Denominations for quick cash buttons
  const cashPresets = [
    totals.grandTotal,
    Math.ceil(totals.grandTotal / 50) * 50,
    Math.ceil(totals.grandTotal / 100) * 100,
    Math.ceil(totals.grandTotal / 500) * 500,
  ].filter((v, i, a) => v >= totals.grandTotal && a.indexOf(v) === i);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background text-foreground select-none">
      {/* Top Header Strip */}
      <div className="h-14 border-b border-border bg-card/80 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 bg-primary/10 text-primary rounded-lg border border-primary/20">
            <Barcode className="w-5 h-5" />
            <span className="font-bold text-sm tracking-wide">POS Billing Terminal</span>
          </div>

          {/* Customer Selector Chip */}
          <button
            onClick={() => toggleCustomerModal(true)}
            className="flex items-center gap-2 px-3 py-1 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-xs font-medium transition-colors"
            title="Press F1 to switch customer"
          >
            <User className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-foreground font-semibold">{customerName}</span>
            {customerPhone && <span className="text-muted-foreground">({customerPhone})</span>}
            <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-mono">
              F1
            </span>
          </button>
        </div>

        {/* Action Shortcuts & Links */}
        <div className="flex items-center gap-2">
          {/* Held Bills Badge */}
          <button
            onClick={() => toggleHeldBillsModal(true)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              heldBills.length > 0
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                : 'border-border bg-secondary/30 text-muted-foreground hover:bg-secondary'
            }`}
            title="Recall Held Bills (F9)"
          >
            <PauseCircle className="w-4 h-4" />
            <span>Held Bills ({heldBills.length})</span>
            <span className="text-[10px] bg-card px-1.5 py-0.5 rounded font-mono">F9</span>
          </button>

          {/* Hold Current Bill */}
          <button
            onClick={holdCurrentBill}
            disabled={cartItems.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary text-xs font-medium disabled:opacity-40 transition-colors"
            title="Hold Current Bill (F8)"
          >
            <span>Hold</span>
            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono">F8</span>
          </button>

          {/* Clear Cart */}
          <button
            onClick={clearCart}
            disabled={cartItems.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20 text-xs font-medium disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Cart</span>
          </button>

          {/* Back to High-Speed POS Sales Register */}
          <button
            onClick={() => setCurrentRoute('sales-pos')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-secondary text-xs font-medium text-foreground transition-colors ml-2"
            title="Back to High-Speed POS Sales List"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>POS Sales</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Cart + Right Summary */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Search Bar + Cart Table */}
        <div className="flex-1 flex flex-col border-r border-border overflow-hidden">
          {/* Continuous Barcode & Search Input */}
          <div className="p-3 border-b border-border bg-card/40 relative">
            <form onSubmit={handleBarcodeSubmit} className="relative flex items-center">
              <div className="absolute left-3.5 text-primary flex items-center gap-1 pointer-events-none">
                <Barcode className="w-5 h-5" />
              </div>
              <input
                ref={barcodeInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Scan barcode / enter SKU & press Enter (or search item by name) [Ctrl+B]"
                className="w-full pl-11 pr-24 py-2.5 text-sm font-medium bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
              />
              <div className="absolute right-3 flex items-center gap-2">
                <span className="text-[11px] font-mono bg-secondary px-2 py-0.5 rounded text-muted-foreground">
                  ↵ Enter
                </span>
              </div>
            </form>

            {/* Instant Search Results Dropdown */}
            {isSearchDropdownOpen && itemSearchResults.length > 0 && (
              <div className="absolute left-3 right-3 top-full mt-1 bg-card border border-border rounded-xl shadow-2xl z-30 max-h-72 overflow-y-auto">
                <div className="p-1.5 space-y-0.5">
                  {itemSearchResults.map((item, idx) => {
                    const isSelected = idx === selectedSearchIndex;
                    return (
                      <div
                        key={item.item_id || item.id}
                        onClick={() => {
                          addItemByBarcodeOrItem(item, 1);
                          setSearchQuery('');
                          setIsSearchDropdownOpen(false);
                          barcodeInputRef.current?.focus();
                        }}
                        onMouseEnter={() => setSelectedSearchIndex(idx)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
                          isSelected
                            ? 'bg-primary text-primary-foreground font-medium'
                            : 'hover:bg-secondary text-foreground'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-sm">{item.item_name}</span>
                          <span
                            className={
                              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                            }
                          >
                            Code: {item.item_code || '-'} &bull; HSN:{' '}
                            {item.item_hsn_sac_code || '-'} &bull; Stock: {item.item_stock_quantity ?? 0}{' '}
                            {item.base_unit_name || 'PCS'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-sm">
                            ₹{(item.item_sale_unit_price || 0).toFixed(2)}
                          </span>
                          <span
                            className={`block text-[10px] ${
                              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                            }`}
                          >
                            Tax: {item.tax_rate ?? 0}% (
                            {item.item_tax_type === 2 ? 'Incl' : 'Excl'})
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Cart Items Table */}
          <div className="flex-1 overflow-y-auto">
            {cartItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
                <div className="w-16 h-16 rounded-2xl bg-secondary/60 flex items-center justify-center mb-3 text-muted-foreground/60">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="font-semibold text-foreground text-sm">Cart is currently empty</h3>
                <p className="text-xs text-muted-foreground max-w-sm mt-1">
                  Scan a barcode with your handheld scanner, type SKU/Item Name in the search bar,
                  or press <kbd className="px-1.5 py-0.5 bg-muted rounded font-mono">Ctrl+B</kbd>.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-secondary/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider sticky top-0 border-b border-border z-10">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3 w-28 text-center">Qty</th>
                    <th className="py-2.5 px-3 w-24 text-right">Price (₹)</th>
                    <th className="py-2.5 px-3 w-20 text-center">Disc %</th>
                    <th className="py-2.5 px-3 w-20 text-center">GST %</th>
                    <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                    <th className="py-2.5 px-2 w-10 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-xs font-medium">
                  {cartItems.map((item, index) => (
                    <tr key={item.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="py-2.5 px-3 text-center text-muted-foreground">
                        {index + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-foreground">{item.item_name}</div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {item.item_code ? `Code: ${item.item_code} • ` : ''}
                          {item.hsn_sac_code ? `HSN: ${item.hsn_sac_code} • ` : ''}
                          {item.unit_name || 'PCS'}
                        </div>
                      </td>
                      {/* Quantity Controller */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => updateItemQty(index, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            className="p-1 rounded bg-secondary hover:bg-secondary/80 disabled:opacity-30"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => updateItemQty(index, parseFloat(e.target.value) || 0)}
                            className="w-14 text-center py-1 bg-background border border-border rounded font-bold text-xs"
                          />
                          <button
                            onClick={() => updateItemQty(index, item.quantity + 1)}
                            className="p-1 rounded bg-secondary hover:bg-secondary/80"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      {/* Price input */}
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.priceperunit}
                          onChange={(e) => updateItemPrice(index, parseFloat(e.target.value) || 0)}
                          className="w-20 text-right py-1 px-1.5 bg-background border border-border rounded text-xs"
                        />
                      </td>
                      {/* Discount input */}
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={item.discount_percent}
                          onChange={(e) =>
                            updateItemDiscount(index, parseFloat(e.target.value) || 0)
                          }
                          className="w-14 text-center py-1 bg-background border border-border rounded text-xs"
                        />
                      </td>
                      {/* GST Badge */}
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary">
                          {item.tax_rate}% {item.lineitem_tax_type === 2 ? '(Incl)' : ''}
                        </span>
                      </td>
                      {/* Total */}
                      <td className="py-2.5 px-3 text-right font-bold text-sm text-foreground">
                        ₹{item.lineTotal.toFixed(2)}
                      </td>
                      {/* Delete */}
                      <td className="py-2.5 px-2 text-center">
                        <button
                          onClick={() => removeItem(index)}
                          className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Quick Footer Summary Bar */}
          <div className="h-10 border-t border-border bg-card/60 px-4 flex items-center justify-between text-xs text-muted-foreground shrink-0 font-medium">
            <div className="flex items-center gap-4">
              <span>
                Total Lines: <strong className="text-foreground">{totals.itemCount}</strong>
              </span>
              <span>
                Total Units: <strong className="text-foreground">{totals.totalUnits}</strong>
              </span>
            </div>
            <div>
              <span>Taxable Subtotal: </span>
              <strong className="text-foreground font-mono">₹{totals.subtotalTaxable.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        {/* Right: Checkout & Settlement Panel */}
        <div className="w-96 flex flex-col bg-card/50 overflow-y-auto border-l border-border select-none">
          {/* Grand Total Display */}
          <div className="p-5 border-b border-border bg-gradient-to-b from-primary/10 to-transparent">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider block">
              Total Payable
            </span>
            <div className="text-4xl font-extrabold text-foreground tracking-tight mt-1">
              ₹{totals.grandTotal.toLocaleString('en-IN')}
            </div>
            <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
              <span>Tax Breakdown: ₹{totals.totalTax.toFixed(2)}</span>
              <span>Auto Round-Off Applied</span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="p-4 border-b border-border space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Payment Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode(1)}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  paymentModeId === 1
                    ? 'border-primary bg-primary/10 text-primary shadow-sm'
                    : 'border-border bg-background hover:bg-secondary text-muted-foreground'
                }`}
              >
                <Banknote className="w-5 h-5 mb-1" />
                <span>Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode(4)}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  paymentModeId === 4
                    ? 'border-primary bg-primary/10 text-primary shadow-sm'
                    : 'border-border bg-background hover:bg-secondary text-muted-foreground'
                }`}
              >
                <QrCode className="w-5 h-5 mb-1" />
                <span>UPI / QR</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode(5)}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  paymentModeId === 5
                    ? 'border-primary bg-primary/10 text-primary shadow-sm'
                    : 'border-border bg-background hover:bg-secondary text-muted-foreground'
                }`}
              >
                <CreditCard className="w-5 h-5 mb-1" />
                <span>Card</span>
              </button>
            </div>
          </div>

          {/* Tendered Cash & Change Calculation (Cash Mode) */}
          {paymentModeId === 1 && (
            <div className="p-4 border-b border-border space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Cash Tendered (F12)
                </label>
                <span className="text-[10px] font-mono text-muted-foreground">Shortcut: F12</span>
              </div>

              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground font-bold">₹</span>
                <input
                  ref={tenderedInputRef}
                  type="number"
                  min="0"
                  step="1"
                  value={tenderedCash || ''}
                  onChange={(e) => setTenderedCash(parseFloat(e.target.value) || 0)}
                  placeholder={totals.grandTotal.toString()}
                  className="w-full pl-8 pr-3 py-2 text-base font-bold bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Quick Preset Chips */}
              <div className="flex flex-wrap gap-1.5">
                {cashPresets.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTenderedCash(amt)}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg bg-secondary hover:bg-secondary/80 border border-border transition-colors"
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              {/* Change Due Display */}
              <div
                className={`p-3 rounded-xl border flex items-center justify-between ${
                  totals.changeDue > 0
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                    : 'border-border bg-secondary/30 text-muted-foreground'
                }`}
              >
                <span className="text-xs font-semibold">Change to Return:</span>
                <span className="text-base font-bold font-mono">₹{totals.changeDue.toFixed(2)}</span>
              </div>
            </div>
          )}

          {/* Checkout Error Alert */}
          {error && (
            <div className="p-4 m-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Final Complete POS Checkout Button */}
          <div className="p-4 mt-auto space-y-2">
            <button
              type="button"
              onClick={completePOSCheckout}
              disabled={cartItems.length === 0 || isProcessing}
              className="w-full py-3.5 px-4 rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-lg shadow-primary/25 hover:bg-primary/90 active:scale-[0.99] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Receipt className="w-4 h-4" />
              <span>{isProcessing ? 'Processing Bill...' : 'Complete & Print (Ctrl+Enter)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL 1: Customer Selection & Quick Add (F1) */}
      {isCustomerModalOpen && (
        <div
          onClick={() => toggleCustomerModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-lg p-5 flex flex-col max-h-[85vh]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-base text-foreground">Select Customer</h3>
              </div>
              <button
                onClick={() => toggleCustomerModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Walk-in default */}
            <div className="pt-4 pb-2">
              <button
                type="button"
                onClick={() => {
                  setCustomer(null, 'Walk-in Customer', '');
                  toggleCustomerModal(false);
                }}
                className="w-full py-2.5 px-3 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary font-bold text-xs flex items-center justify-between transition-colors"
              >
                <span>Walk-in Customer (Default)</span>
                <Check className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Manual Customer Name & Phone */}
            <div className="py-2 border-t border-border">
              <span className="text-[11px] font-bold text-muted-foreground uppercase">
                Quick One-Time Customer
              </span>
              <div className="grid grid-cols-2 gap-2 mt-1.5">
                <input
                  type="text"
                  placeholder="Customer Name"
                  value={quickCustName}
                  onChange={(e) => setQuickCustName(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-background border border-border rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Mobile Number"
                  value={quickCustPhone}
                  onChange={(e) => setQuickCustPhone(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-background border border-border rounded-lg"
                />
              </div>
              <button
                type="button"
                disabled={!quickCustName.trim()}
                onClick={() => {
                  if (quickCustName.trim()) {
                    setCustomer(null, quickCustName.trim(), quickCustPhone.trim());
                    setQuickCustName('');
                    setQuickCustPhone('');
                    toggleCustomerModal(false);
                  }
                }}
                className="w-full mt-2 py-1.5 text-xs bg-secondary hover:bg-secondary/80 font-semibold rounded-lg disabled:opacity-40 transition-colors"
              >
                Use Entered Customer
              </button>
            </div>

            {/* Existing Parties List */}
            <div className="pt-2 border-t border-border flex-1 flex flex-col min-h-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase mb-1.5">
                Or Select from Master Parties
              </span>
              <input
                type="text"
                placeholder="Search party by name or phone..."
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                className="px-3 py-1.5 text-xs bg-background border border-border rounded-lg mb-2"
              />
              <div className="flex-1 overflow-y-auto space-y-1">
                {parties
                  .filter(
                    (p) =>
                      p.full_name.toLowerCase().includes(partySearch.toLowerCase()) ||
                      (p.phone_number && p.phone_number.includes(partySearch))
                  )
                  .map((p) => (
                    <div
                      key={p.name_id}
                      onClick={() => {
                        setCustomer(p.name_id ?? null, p.full_name, p.phone_number || '');
                        toggleCustomerModal(false);
                      }}
                      className="p-2 rounded-lg hover:bg-secondary cursor-pointer flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">{p.full_name}</div>
                        <div className="text-[10px] text-muted-foreground">{p.phone_number || 'No phone'}</div>
                      </div>
                      <div className="text-right">
                        <span className={`text-[11px] font-semibold ${p.amount >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                          {p.amount >= 0 ? `+₹${p.amount}` : `-₹${Math.abs(p.amount)}`}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Held Bills Queue (F9) */}
      {isHeldBillsModalOpen && (
        <div
          onClick={() => toggleHeldBillsModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-lg p-5 flex flex-col max-h-[80vh]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <PauseCircle className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-base text-foreground">Held Bills Queue</h3>
              </div>
              <button
                onClick={() => toggleHeldBillsModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {heldBills.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-xs">
                  No bills on hold right now.
                </div>
              ) : (
                heldBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="p-3 border border-border rounded-xl bg-secondary/30 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-foreground">{bill.customerName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        Held at: {bill.heldAt} &bull; {bill.items.length} items
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground mr-2">
                        ₹{bill.grandTotal}
                      </span>
                      <button
                        onClick={() => recallHeldBill(bill.id)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Recall</span>
                      </button>
                      <button
                        onClick={() => deleteHeldBill(bill.id)}
                        className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        title="Delete held bill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Receipt Print & Preview Modal */}
      {isReceiptModalOpen && lastCompletedTxn && (
        <InvoicePrintPreviewModal
          isOpen={isReceiptModalOpen}
          transaction={lastCompletedTxn}
          onClose={closeReceiptModal}
        />
      )}
    </div>
  );
};
