import React, { useState } from 'react';
import {
  Plus,
  ShoppingCart,
  ShoppingBag,
  ChevronDown,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  Truck,
  FileText,
  PhoneCall,
  Headphones,
} from 'lucide-react';
import { Button } from '../ui/button';
import { useUIStore } from '../../store/ui.store';

export const TopQuickActions: React.FC = () => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { setCurrentRoute } = useUIStore();

  return (
    <div className="h-11 border-b border-border bg-card/60 backdrop-blur-sm px-4 flex items-center justify-between gap-3 select-none">
      <div className="flex items-center gap-2">
        {/* + Add Sale (Alt+S) -> Red Button per Vyapar */}
        <Button
          size="sm"
          className="bg-red-600 hover:bg-red-700 text-white font-semibold shadow-sm h-8 text-xs gap-1.5"
          title="Add New Sale Invoice (Alt+S)"
          onClick={() => setCurrentRoute('sales')}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>+ Add Sale</span>
          <kbd className="ml-1 text-[10px] bg-red-800/80 px-1 py-0.5 rounded font-mono">Alt+S</kbd>
        </Button>

        {/* + Add Purchase (Alt+P) -> Blue Button per Vyapar */}
        <Button
          size="sm"
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm h-8 text-xs gap-1.5"
          title="Add New Purchase Bill (Alt+P)"
          onClick={() => setCurrentRoute('purchases')}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>+ Add Purchase</span>
          <kbd className="ml-1 text-[10px] bg-blue-800/80 px-1 py-0.5 rounded font-mono">Alt+P</kbd>
        </Button>

        {/* + Add More (Alt+M) */}
        <div className="relative">
          <Button
            size="sm"
            variant="outline"
            className="font-medium gap-1 h-8 text-xs border-border"
            onClick={() => setIsMoreOpen(!isMoreOpen)}
          >
            <Plus className="w-3.5 h-3.5 text-primary" />
            <span>Add More</span>
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
          </Button>

          {isMoreOpen && (
            <div
              className="absolute left-0 top-full mt-1 w-52 rounded-lg border border-border bg-card shadow-xl p-1 flex flex-col gap-0.5 z-40 animate-in fade-in zoom-in-95"
              onMouseLeave={() => setIsMoreOpen(false)}
            >
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  setCurrentRoute('sales');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <FileText className="w-3.5 h-3.5 text-amber-500" />
                <span>Estimate / Quotation</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  setCurrentRoute('sales');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <Receipt className="w-3.5 h-3.5 text-cyan-500" />
                <span>Proforma Invoice</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  setCurrentRoute('banking');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                <span>Payment-In (Receipt)</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  setCurrentRoute('banking');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-500" />
                <span>Payment-Out</span>
              </button>
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  setCurrentRoute('sales');
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-secondary text-foreground text-left"
              >
                <Truck className="w-3.5 h-3.5 text-blue-500" />
                <span>Delivery Challan</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Support hotline info badge from Vyapar header */}
      <div className="text-xs text-muted-foreground hidden lg:flex items-center gap-2">
        <Headphones className="w-3.5 h-3.5 text-emerald-600" />
        <span className="text-[11px]">
          Customer Support: <span className="font-semibold text-foreground">+91-9333911911 +917795687633</span>
        </span>
      </div>
    </div>
  );
};
