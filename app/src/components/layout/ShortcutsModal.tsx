import React from 'react';
import { X, Keyboard } from 'lucide-react';
import { Button } from '../ui/button';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const actions = [
    { label: 'Sale Invoice', key: 'ALT + S' },
    { label: 'Purchase Bill', key: 'ALT + P' },
    { label: 'Payment-In', key: 'ALT + I' },
    { label: 'Payment-Out', key: 'ALT + O' },
    { label: 'Expense', key: 'ALT + E' },
    { label: 'Add Party', key: 'ALT + N' },
    { label: 'Add Item', key: 'ALT + A' },
    { label: 'Sale Order', key: 'ALT + F' },
    { label: 'Purchase Order', key: 'ALT + G' },
    { label: 'Delivery Challan', key: 'ALT + D' },
    { label: 'Estimate / Quote', key: 'ALT + M' },
    { label: 'Proforma Invoice', key: 'ALT + K' },
    { label: 'Credit Note / Return', key: 'ALT + R' },
    { label: 'Debit Note / Return', key: 'ALT + L' },
    { label: 'Add Bank Account', key: 'ALT + B' },
    { label: 'POS Quick Billing', key: 'ALT + Z' },
  ];

  const navigation = [
    { label: 'Home / Dashboard', key: 'SHIFT + H' },
    { label: 'Parties Directory', key: 'SHIFT + P' },
    { label: 'Items & Inventory', key: 'SHIFT + I' },
    { label: 'Reports Hub (51)', key: 'SHIFT + R' },
    { label: 'Bank Accounts', key: 'SHIFT + B' },
    { label: 'Cash In Hand', key: 'SHIFT + C' },
    { label: 'Expenses', key: 'SHIFT + E' },
    { label: 'Settings Suite', key: 'SHIFT + 1' },
    { label: 'View Print Center', key: 'SHIFT + 2' },
  ];

  const activities = [
    { label: 'Universal Search', key: 'CTRL + K' },
    { label: 'Find / Open Anything', key: 'CTRL + F' },
    { label: 'Save Current Voucher', key: 'CTRL + S' },
    { label: 'Save & Create New', key: 'CTRL + N' },
    { label: 'Save & Print Voucher', key: 'CTRL + P' },
    { label: 'Save & Live Preview', key: 'CTRL + R' },
    { label: 'Generate E-Way Bill', key: 'CTRL + E' },
    { label: 'Generate E-Invoice', key: 'CTRL + I' },
    { label: 'Close Active View', key: 'CTRL + W' },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-card text-foreground border border-border rounded-xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-card">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold tracking-tight">KEYBOARD SHORTCUTS REFERENCE</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Columns */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 overflow-y-auto">
          {/* Actions Column (Orange) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-l-4 border-amber-500 pl-2">
              <h3 className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Voucher Actions
              </h3>
            </div>
            <div className="space-y-1.5">
              {actions.map((act) => (
                <div key={act.label} className="flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-secondary/40">
                  <span className="text-foreground">{act.label}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    {act.key}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation Column (Green) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-l-4 border-emerald-500 pl-2">
              <h3 className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                Navigation
              </h3>
            </div>
            <div className="space-y-1.5">
              {navigation.map((nav) => (
                <div key={nav.label} className="flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-secondary/40">
                  <span className="text-foreground">{nav.label}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    {nav.key}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Activities Column (Blue) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-l-4 border-blue-500 pl-2">
              <h3 className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Activities & Forms
              </h3>
            </div>
            <div className="space-y-1.5">
              {activities.map((act) => (
                <div key={act.label} className="flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-secondary/40">
                  <span className="text-foreground">{act.label}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                    {act.key}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-border bg-secondary/20 flex items-center justify-between text-xs text-muted-foreground">
          <span>Press any accelerator key combination anytime on any screen</span>
          <Button size="sm" onClick={onClose} className="h-7 text-xs">
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
};
