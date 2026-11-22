import React, { useState, useEffect } from 'react';
import {
  X,
  PlusCircle,
  MinusCircle,
  Calendar,
  AlertCircle,
  FileText,
  DollarSign,
  Package,
} from 'lucide-react';
import { Item, StockAdjustmentInput } from '../../types/item';
import { useItemStore } from '../../store/item.store';

interface AdjustStockModalProps {
  item?: Item | null;
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: () => void;
}

const PRESET_REASONS = [
  'Stock Count Correction / Audit',
  'Damaged / Expired Goods',
  'Theft / Lost in Transit',
  'Marketing Sample / Promotion',
  'Internal Store Consumption',
  'Opening Balance Reconciliation',
  'Other',
];

export const AdjustStockModal: React.FC<AdjustStockModalProps> = ({
  item: propItem,
  isOpen: propIsOpen,
  onClose: propOnClose,
  onSuccess,
}) => {
  const {
    isAdjustStockModalOpen: storeIsOpen,
    closeAdjustStockModal,
    adjustingItem: storeItem,
    adjustStock,
    isLoading,
    error: storeError,
  } = useItemStore();

  const isOpen = propIsOpen !== undefined ? propIsOpen : storeIsOpen;
  const item = propItem !== undefined ? propItem : storeItem;
  const handleClose = propOnClose || closeAdjustStockModal;

  const [adjustmentType, setAdjustmentType] = useState<'add' | 'reduce'>('add');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState<string>('1');
  const [unitPrice, setUnitPrice] = useState<string>('0');
  const [reason, setReason] = useState<string>(PRESET_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setUnitPrice(item.item_purchase_unit_price ? String(item.item_purchase_unit_price) : '0');
      setQuantity('1');
      setFormError(null);
    }
  }, [item]);

  if (!isOpen || !item) return null;

  const numQty = parseFloat(quantity) || 0;
  const numPrice = parseFloat(unitPrice) || 0;
  const totalValuationImpact = numQty * numPrice;
  const currentStock = item.item_stock_quantity || 0;
  const newProjectedStock =
    adjustmentType === 'add' ? currentStock + numQty : currentStock - numQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (numQty <= 0) {
      setFormError('Please enter a valid quantity greater than zero');
      return;
    }

    const finalReason = reason === 'Other' && customReason.trim() ? customReason.trim() : reason;
    const itemId = item.item_id || item.id || 0;

    const payload: StockAdjustmentInput = {
      item_id: itemId,
      adjustment_type: adjustmentType,
      adjustment_date: date,
      quantity: numQty,
      unit_price: numPrice,
      total_value: totalValuationImpact,
      adjustment_reason: finalReason,
      reason: finalReason,
      notes: notes.trim() || undefined,
    };

    const success = await adjustStock(payload);
    if (success) {
      if (onSuccess) onSuccess();
      handleClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-card border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-secondary/30">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl ${
                adjustmentType === 'add'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-rose-500/10 text-rose-500'
              }`}
            >
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Stock Adjustment</h2>
              <p className="text-xs text-muted-foreground">
                Item: <span className="font-semibold text-foreground">{item.item_name}</span> (Current:{' '}
                <span className="font-mono font-bold text-foreground">
                  {currentStock} {item.base_unit_name || 'Units'}
                </span>
                )
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {(formError || storeError) && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError || storeError}</span>
            </div>
          )}

          {/* Type Toggle: Add vs Reduce */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Adjustment Type *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAdjustmentType('add')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-sm font-semibold transition-all ${
                  adjustmentType === 'add'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500 shadow-sm shadow-emerald-500/20'
                    : 'border-border bg-secondary/20 text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Stock (+)</span>
              </button>

              <button
                type="button"
                onClick={() => setAdjustmentType('reduce')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-sm font-semibold transition-all ${
                  adjustmentType === 'reduce'
                    ? 'border-rose-500 bg-rose-500/10 text-rose-500 shadow-sm shadow-rose-500/20'
                    : 'border-border bg-secondary/20 text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                <MinusCircle className="w-4 h-4" />
                <span>Reduce Stock (-)</span>
              </button>
            </div>
          </div>

          {/* Date & Quantity */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Adjustment Date *
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  required
                />
                <Calendar className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Quantity ({item.base_unit_name || 'Units'}) *
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                required
              />
            </div>
          </div>

          {/* Unit Cost & Total Value */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Unit Cost (₹)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <DollarSign className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Default purchase unit price
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Valuation Impact
              </label>
              <div className="h-9.5 px-3 py-2 rounded-xl bg-secondary/40 border border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Total:</span>
                <span
                  className={`font-mono text-sm font-bold ${
                    adjustmentType === 'add' ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {adjustmentType === 'add' ? '+' : '-'} ₹
                  {totalValuationImpact.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Projected Stock Preview */}
          <div className="p-3 bg-secondary/30 rounded-xl border border-border/80 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Projected Stock Level:</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-muted-foreground">
                {currentStock} &rarr;
              </span>
              <span
                className={`font-mono font-bold ${
                  newProjectedStock < 0
                    ? 'text-rose-500'
                    : newProjectedStock <= (item.item_min_stock_quantity || 0)
                    ? 'text-amber-500'
                    : 'text-foreground'
                }`}
              >
                {newProjectedStock} {item.base_unit_name || 'Units'}
              </span>
              {newProjectedStock <= (item.item_min_stock_quantity || 0) && (
                <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/10 text-amber-500 rounded border border-amber-500/20 font-semibold">
                  Low Stock
                </span>
              )}
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Reason / Category *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {PRESET_REASONS.map((r) => (
                <option key={r} value={r} className="bg-card">
                  {r}
                </option>
              ))}
            </select>
          </div>

          {reason === 'Other' && (
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Specify Reason *
              </label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter adjustment reason"
                className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                required
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Remarks / Internal Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Audit conducted by store manager"
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={handleClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-md flex items-center gap-1.5 ${
                adjustmentType === 'add'
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                  : 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
              } disabled:opacity-50`}
            >
              {isLoading ? (
                'Processing...'
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Apply Stock Adjustment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
