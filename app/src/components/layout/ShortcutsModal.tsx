import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { Modal } from '../ui/modal';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const VOUCHER_SHORTCUTS = [
  { keys: 'Alt + S', label: 'New Sale Invoice (Direct)' },
  { keys: 'Alt + Z', label: 'Open High-Speed POS Billing' },
  { keys: 'Alt + P', label: 'New Purchase Bill (Direct)' },
  { keys: 'Alt + I', label: 'Record Payment-In' },
  { keys: 'Alt + O', label: 'Record Payment-Out' },
  { keys: 'Alt + E', label: 'Record Expense' },
  { keys: 'Alt + N', label: 'Add New Party' },
  { keys: 'Alt + A', label: 'Add New Item' },
  { keys: 'Alt + M', label: 'New Estimate / Quotation' },
  { keys: 'Alt + F', label: 'New Proforma Invoice' },
  { keys: 'Alt + G', label: 'New Sale Order' },
  { keys: 'Alt + D', label: 'New Delivery Challan' },
  { keys: 'Alt + R', label: 'New Sale Return (Credit Note)' },
  { keys: 'Alt + K', label: 'New Purchase Order' },
  { keys: 'Alt + L', label: 'New Purchase Return (Debit Note)' },
  { keys: 'Alt + B', label: 'Add Bank Account' },
  { keys: 'Alt + C', label: 'Create New Company' },
];

const NAVIGATION_SHORTCUTS = [
  { keys: 'Shift + H', label: 'Home / Dashboard' },
  { keys: 'Shift + P', label: 'Parties Directory' },
  { keys: 'Shift + I', label: 'Items Inventory' },
  { keys: 'Shift + S', label: 'Sale Invoices Register' },
  { keys: 'Shift + U', label: 'Purchase Bills Register' },
  { keys: 'Shift + R', label: 'Reports & Statements' },
  { keys: 'Shift + B', label: 'Cash & Bank Overview' },
  { keys: 'Shift + C', label: 'Accounting & Daybook' },
  { keys: 'Shift + E', label: 'Expenses Register' },
  { keys: 'Shift + 1', label: 'Application Settings' },
  { keys: 'Shift + ?', label: 'Show Keyboard Shortcuts' },
];

const FORM_AND_SEARCH_SHORTCUTS = [
  { keys: 'Ctrl + F / Ctrl + K', label: 'Open Anything / Global Search' },
  { keys: '↑ / ↓ + Enter', label: 'Navigate & Select Any Search Dropdown / List' },
  { keys: 'Ctrl + S', label: 'Save Active Bill / Voucher' },
  { keys: 'Ctrl + P', label: 'Save & Print (Sale / Purchase Form)' },
  { keys: 'Ctrl + W', label: 'Close Active Form' },
  { keys: 'POS: F1 / F2 / F3', label: 'Customer Modal / Catalog Grid / Focus Scanner' },
  { keys: 'POS: F8 / F9 / F12', label: 'Hold Bill / Recall Held / Cash Tendered' },
  { keys: 'POS: Ctrl + Enter', label: 'Complete & Print POS Receipt' },
  { keys: 'Esc', label: 'Close Dropdown, Modal or Active Overlay' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Keyboard Shortcuts & Fast Navigation" size="lg">
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground bg-secondary/40 px-3.5 py-2.5 rounded-xl border border-border">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-primary" />
            <span>
              All <kbd className="px-1.5 py-0.5 rounded bg-background border border-border font-mono">Alt + Key</kbd>{' '}
              shortcuts open forms directly. Use{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-background border border-border font-mono">↑</kbd>{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-background border border-border font-mono">↓</kbd>{' '}
              in every search bar.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1"
            aria-label="Close shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Voucher & Record Actions */}
          <div className="border border-border rounded-xl p-3 bg-card space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary border-b border-border pb-1.5">
              Direct Voucher Actions
            </h4>
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {VOUCHER_SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-foreground/90 truncate">{s.label}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-secondary border border-border font-mono text-[10px] font-semibold text-foreground shrink-0">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          {/* Screen Navigation */}
          <div className="border border-border rounded-xl p-3 bg-card space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-500 border-b border-border pb-1.5">
              Workspace Navigation
            </h4>
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {NAVIGATION_SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-foreground/90 truncate">{s.label}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-secondary border border-border font-mono text-[10px] font-semibold text-foreground shrink-0">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          {/* Forms, Search & POS */}
          <div className="border border-border rounded-xl p-3 bg-card space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500 border-b border-border pb-1.5">
              Forms, Search & POS
            </h4>
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {FORM_AND_SEARCH_SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-foreground/90 leading-snug">{s.label}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-secondary border border-border font-mono text-[10px] font-semibold text-foreground shrink-0">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
