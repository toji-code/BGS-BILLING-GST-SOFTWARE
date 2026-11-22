import React, { useState } from 'react';
import { Plus, ShoppingCart, ShoppingBag, ChevronDown, Receipt, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Button } from '../ui/button';

export const TopQuickActions: React.FC = () => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  return (
    <div className="h-11 border-b border-border bg-card/30 px-4 flex items-center justify-between gap-3 select-none">
      <div className="flex items-center gap-2">
        {/* + Add Sale (Alt+S) */}
        <Button
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm"
          title="Add New Sale (Alt+S)"
          onClick={() => alert('Add Sale Invoice modal will open (Phase 3)')}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>+ Add Sale</span>
          <kbd className="ml-1 text-[10px] bg-emerald-800/60 px-1 py-0.5 rounded font-mono">Alt+S</kbd>
        </Button>

        {/* + Add Purchase (Alt+P) */}
        <Button
          size="sm"
          variant="secondary"
          className="border border-border font-medium shadow-sm"
          title="Add New Purchase Bill (Alt+P)"
          onClick={() => alert('Add Purchase Bill modal will open (Phase 4)')}
        >
          <ShoppingBag className="w-3.5 h-3.5 text-blue-500" />
          <span>+ Add Purchase</span>
          <kbd className="ml-1 text-[10px] bg-muted px-1 py-0.5 rounded font-mono">Alt+P</kbd>
        </Button>

        {/* + Add More (Alt+M) */}
        <div className="relative">
          <Button
            size="sm"
            variant="outline"
            className="font-medium gap-1"
            onClick={() => setIsMoreOpen(!isMoreOpen)}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add More</span>
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
            <kbd className="ml-1 text-[10px] bg-muted px-1 py-0.5 rounded font-mono">Alt+M</kbd>
          </Button>

          {isMoreOpen && (
            <div
              className="absolute left-0 top-full mt-1 w-48 rounded-lg border border-border bg-card shadow-lg p-1 flex flex-col gap-0.5 z-40 animate-in fade-in zoom-in-95"
              onMouseLeave={() => setIsMoreOpen(false)}
            >
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  alert('Quotation/Estimate form');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <Receipt className="w-3.5 h-3.5 text-amber-500" />
                <span>Estimate / Quotation</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  alert('Payment In Voucher');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                <span>Payment-In</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  alert('Payment Out Voucher');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-500" />
                <span>Payment-Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-muted-foreground hidden sm:flex items-center gap-3">
        <span>High-Speed Keyboard Navigation Enabled</span>
      </div>
    </div>
  );
};
