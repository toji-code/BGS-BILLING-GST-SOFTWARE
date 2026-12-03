import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Barcode,
  CheckCircle2,
  CreditCard,
  Grid,
  History,
  Layers,
  Minus,
  Pause,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Warehouse,
  X,
  MessageSquare,
} from 'lucide-react';
import { usePOSStore } from '../../store/pos.store';
import { useItemStore } from '../../store/item.store';
import { usePartyStore } from '../../store/party.store';
import { useCompanyStore } from '../../store/company.store';
import { useInventoryStore } from '../../store/inventory.store';
import { useUIStore } from '../../store/ui.store';
import { useWhatsAppShareStore } from '../../store/whatsapp-share.store';
import { useAppSettingsStore } from '../../store/settings.store';
import { buildInvoiceAttachmentHtml } from '../marketing/whatsapp-doc-pdf';
import { Item } from '../../types/item';
import { Party } from '../../types/party';
import { Modal } from '../../components/ui/modal';
import { InvoicePrintPreviewModal } from '../sales/InvoicePrintPreviewModal';
import { cn } from '../../components/ui/button';
import {
  CloseVoucherConfirmModal,
  shouldConfirmVoucherClose,
} from '../../components/common/CloseVoucherConfirmModal';

export const POSBillingView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const {
    cartItems,
    selectedCustomerId,
    customerName,
    customerPhone,
    storeId,
    paymentModeId,
    tenderedCash,
    billDiscountPercent,
    billDiscountAmount,
    notes,
    isCreditSale,
    customPaidAmount,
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
    setStoreId,
    salesmanId,
    setSalesmanId,
    setPaymentMode,
    setTenderedCash,
    setBillDiscount,
    setNotes,
    setIsCreditSale,
    setCustomPaidAmount,
    holdCurrentBill,
    recallHeldBill,
    deleteHeldBill,
    toggleHeldBillsModal,
    toggleCustomerModal,
    closeReceiptModal,
    completePOSCheckout,
    getTotals,
  } = usePOSStore();

  const { items, categories, loadItems, loadCategories } = useItemStore();
  const { parties, loadParties, openCreateModal: openPartyCreateModal, lastCreatedParty } = usePartyStore();
  const { activeCompany } = useCompanyStore();
  const { stores, loadStores } = useInventoryStore();
  const posSettings = useAppSettingsStore((s) => s.settings);

  const allowPosPriceEdit = posSettings.pos_allow_price_edit !== '0';
  const maxPosDiscountPct = Math.min(100, Math.max(0, Number(posSettings.pos_max_discount_pct ?? 100)));
  const showQuickTenders = posSettings.pos_show_quick_tenders !== '0';
  const autoPrintOnCheckout = posSettings.pos_auto_print_receipt === '1';
  const autoOpenWhatsAppOnCheckout = posSettings.pos_auto_open_whatsapp === '1';

  // Refs for rapid counter keyboard focus & dropdown scrolling
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const tenderedInputRef = useRef<HTMLInputElement>(null);
  const partyInputRef = useRef<HTMLInputElement>(null);
  const itemDropdownRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const partyDropdownRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const modalPartyRowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const heldBillRowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Local UI state
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [itemHighlightIdx, setItemHighlightIdx] = useState(0);

  const [partySearchQuery, setPartySearchQuery] = useState('');
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState(false);
  const [partyHighlightIdx, setPartyHighlightIdx] = useState(0);

  const [customerSearch, setCustomerSearch] = useState('');
  const [modalCustomerIdx, setModalCustomerIdx] = useState(0);
  const [heldBillIdx, setHeldBillIdx] = useState(0);

  const [showQuickCatalog, setShowQuickCatalog] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [discountMode, setDiscountMode] = useState<'pct' | 'amt'>('pct');
  const [showFullPrintModal, setShowFullPrintModal] = useState(false);
  const [lastSavedToast, setLastSavedToast] = useState<string | null>(null);
  const [awaitingNewParty, setAwaitingNewParty] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [salesmen, setSalesmen] = useState<Array<{ salesman_id: number; name: string }>>([]);

  useEffect(() => {
    loadItems();
    loadCategories();
    loadParties();
    loadStores();
    window.api.listSalesmen?.().then((list) => {
      if (Array.isArray(list)) setSalesmen(list);
    });
    const t = setTimeout(() => barcodeInputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [loadItems, loadCategories, loadParties, loadStores]);

  // If cashier added a new customer inline from POS, auto-select it cleanly
  useEffect(() => {
    if (awaitingNewParty && lastCreatedParty) {
      setCustomer(lastCreatedParty.name_id ?? null, lastCreatedParty.full_name, lastCreatedParty.phone_number || '');
      setPartySearchQuery('');
      setIsPartyDropdownOpen(false);
      setAwaitingNewParty(false);
      barcodeInputRef.current?.focus();
    }
  }, [awaitingNewParty, lastCreatedParty, setCustomer]);

  const totals = getTotals();

  // Filtered items for instant search dropdown
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items.filter((i) => i.item_is_active === 1).slice(0, 12);
    return items
      .filter(
        (i) =>
          i.item_is_active === 1 &&
          (i.item_name.toLowerCase().includes(q) ||
            (i.item_code && i.item_code.toLowerCase().includes(q)) ||
            (i.item_hsn_sac_code && i.item_hsn_sac_code.toLowerCase().includes(q)))
      )
      .slice(0, 20);
  }, [items, searchQuery]);

  // Filtered items for Visual Quick-Add Catalog Grid
  const catalogItems = useMemo(() => {
    return items
      .filter((i) => {
        if (i.item_is_active !== 1) return false;
        if (selectedCategoryId !== 'all' && i.category_id !== selectedCategoryId) return false;
        return true;
      })
      .slice(0, 60);
  }, [items, selectedCategoryId]);

  // Inline customer dropdown list
  const inlineFilteredParties = useMemo(() => {
    const q = partySearchQuery.trim().toLowerCase();
    const list = !q
      ? parties
      : parties.filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          (p.phone_number && p.phone_number.includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q))
      );
    return list.slice(0, 20);
  }, [parties, partySearchQuery]);

  // F1 Customer Modal list
  const modalFilteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return parties.slice(0, 30);
    return parties
      .filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          (p.phone_number && p.phone_number.includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q))
      )
      .slice(0, 30);
  }, [parties, customerSearch]);

  // Reset highlight indexes when lists change
  useEffect(() => {
    setItemHighlightIdx(0);
  }, [searchQuery, showItemDropdown]);

  useEffect(() => {
    setPartyHighlightIdx(0);
  }, [partySearchQuery, isPartyDropdownOpen]);

  useEffect(() => {
    setModalCustomerIdx(0);
  }, [customerSearch, isCustomerModalOpen]);

  useEffect(() => {
    setHeldBillIdx(0);
  }, [isHeldBillsModalOpen, heldBills.length]);

  // Auto-scroll highlighted rows into view
  useEffect(() => {
    if (showItemDropdown) {
      itemDropdownRefs.current[itemHighlightIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }, [itemHighlightIdx, showItemDropdown]);

  useEffect(() => {
    if (isPartyDropdownOpen) {
      partyDropdownRefs.current[partyHighlightIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }, [partyHighlightIdx, isPartyDropdownOpen]);

  useEffect(() => {
    if (isCustomerModalOpen) {
      modalPartyRowRefs.current[modalCustomerIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }, [modalCustomerIdx, isCustomerModalOpen]);

  useEffect(() => {
    if (isHeldBillsModalOpen) {
      heldBillRowRefs.current[heldBillIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }, [heldBillIdx, isHeldBillsModalOpen]);

  const handleSelectItemFromSearch = (item: Item) => {
    addItemByBarcodeOrItem(item, 1);
    setSearchQuery('');
    setShowItemDropdown(false);
    barcodeInputRef.current?.focus();
  };

  const handleSelectCustomer = (party: Party | null) => {
    if (party) {
      setCustomer(party.name_id ?? null, party.full_name, party.phone_number || '');
    } else {
      setCustomer(null, 'Walk-in Customer', '');
    }
    setPartySearchQuery('');
    setIsPartyDropdownOpen(false);
    barcodeInputRef.current?.focus();
  };

  const triggerCheckout = async (andPrint: boolean) => {
    if (cartItems.length === 0 || isProcessing) return;
    const effectivePrint = andPrint || autoPrintOnCheckout;
    const txn = await completePOSCheckout({ openReceipt: effectivePrint });
    if (txn) {
      if (!effectivePrint) {
        setLastSavedToast(`POS Bill ${txn.txn_ref_number_char} saved! Ready for next customer.`);
        setTimeout(() => setLastSavedToast(null), 3500);
      }
      if (autoOpenWhatsAppOnCheckout) {
        useWhatsAppShareStore.getState().openWhatsAppShare({
          documentType: 'POS_RECEIPT',
          title: `Share POS Receipt ${txn.txn_ref_number_char}`,
          refNumber: txn.txn_ref_number_char,
          defaultPartyId: txn.txn_name_id || null,
          defaultPartyName: txn.customer_name || 'Walk-in Customer',
          defaultPhone: txn.customer_phone || '',
          amount: txn.txn_total_amount,
          balanceDue: txn.txn_balance_amount,
          date: txn.txn_date,
          defaultMessage: `Thank you for shopping! Receipt ${txn.txn_ref_number_char} | Total: ₹${txn.txn_total_amount.toFixed(2)}`,
        });
      }
      setTimeout(() => barcodeInputRef.current?.focus(), 80);
    }
  };

  const handleExitPOS = () => {
    if (shouldConfirmVoucherClose()) {
      setShowCloseConfirm(true);
    } else {
      setCurrentRoute('sales-pos');
    }
  };

  // Global POS Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        toggleCustomerModal(true);
      } else if (e.key === 'F2') {
        e.preventDefault();
        setShowQuickCatalog((v) => !v);
      } else if (e.key === 'F3' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b')) {
        e.preventDefault();
        barcodeInputRef.current?.focus();
        barcodeInputRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cartItems.length > 0 && window.confirm('Clear current POS bill cart?')) {
          clearCart();
          barcodeInputRef.current?.focus();
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (cartItems.length > 0) holdCurrentBill();
      } else if (e.key === 'F9') {
        e.preventDefault();
        toggleHeldBillsModal(true);
      } else if (e.key === 'F12') {
        e.preventDefault();
        setPaymentMode(1);
        setTimeout(() => {
          tenderedInputRef.current?.focus();
          tenderedInputRef.current?.select();
        }, 30);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        triggerCheckout(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        triggerCheckout(true);
      } else if (e.key === 'Escape') {
        if (showFullPrintModal) {
          setShowFullPrintModal(false);
          return;
        }
        if (isReceiptModalOpen) {
          closeReceiptModal();
          barcodeInputRef.current?.focus();
          return;
        }
        if (isHeldBillsModalOpen) {
          toggleHeldBillsModal(false);
          barcodeInputRef.current?.focus();
          return;
        }
        if (isCustomerModalOpen) {
          toggleCustomerModal(false);
          barcodeInputRef.current?.focus();
          return;
        }
        if (showItemDropdown) {
          setShowItemDropdown(false);
          return;
        }
        if (isPartyDropdownOpen) {
          setIsPartyDropdownOpen(false);
          return;
        }
        // Only leave POS if not holding active un-cleared text
        handleExitPOS();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    cartItems.length,
    isProcessing,
    showFullPrintModal,
    isReceiptModalOpen,
    isHeldBillsModalOpen,
    isCustomerModalOpen,
    showItemDropdown,
    isPartyDropdownOpen,
  ]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!showItemDropdown) setShowItemDropdown(true);
      if (filteredItems.length > 0) {
        setItemHighlightIdx((prev) => (prev + 1) % filteredItems.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!showItemDropdown) setShowItemDropdown(true);
      if (filteredItems.length > 0) {
        setItemHighlightIdx((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const q = searchQuery.trim().toLowerCase();
      if (!q && !showItemDropdown) return;

      // Exact barcode/SKU scan match takes highest priority when user typed/scanned a code
      if (q) {
        const exactMatch = items.find(
          (i) =>
            i.item_is_active === 1 &&
            ((i.item_code && i.item_code.toLowerCase() === q) || i.item_name.toLowerCase() === q)
        );
        if (exactMatch) {
          handleSelectItemFromSearch(exactMatch);
          return;
        }
      }

      if (filteredItems.length > 0) {
        const targetItem = filteredItems[itemHighlightIdx] || filteredItems[0];
        handleSelectItemFromSearch(targetItem);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.stopPropagation();
      setShowItemDropdown(false);
    }
  };

  const handlePartyInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalOptions = inlineFilteredParties.length + 1; // index 0 = Walk-in Customer
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isPartyDropdownOpen) setIsPartyDropdownOpen(true);
      setPartyHighlightIdx((prev) => (prev + 1) % totalOptions);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isPartyDropdownOpen) setIsPartyDropdownOpen(true);
      setPartyHighlightIdx((prev) => (prev - 1 + totalOptions) % totalOptions);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (partyHighlightIdx === 0) {
        handleSelectCustomer(null);
      } else {
        const chosen = inlineFilteredParties[partyHighlightIdx - 1];
        if (chosen) handleSelectCustomer(chosen);
      }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setIsPartyDropdownOpen(false);
      setPartySearchQuery('');
    }
  };

  const [printModalForceMode, setPrintModalForceMode] = useState<'regular' | 'thermal'>('thermal');

  const handleThermalPrint = () => {
    setPrintModalForceMode('thermal');
    setShowFullPrintModal(true);
  };

  const denominationOptions = [100, 200, 500, 1000, 2000];

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col overflow-hidden select-none">
      {/* Top POS Command Bar */}
      <header className="h-14 border-b border-border bg-card px-4 flex items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={handleExitPOS}
            title="Back to POS Sales Register (Esc)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-foreground text-xs font-semibold transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
              HIGH-SPEED POS
            </span>
            <span className="hidden lg:inline text-xs font-semibold text-muted-foreground truncate max-w-[200px]">
              {activeCompany?.name || 'Counter Billing'}
            </span>
          </div>
        </div>

        {/* Inline Keyboard-Navigable Customer Selector */}
        <div className="relative flex items-center gap-1.5 w-full max-w-sm">
          <div className="relative flex-1">
            <User className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={partyInputRef}
              type="text"
              value={isPartyDropdownOpen ? partySearchQuery : customerName}
              onFocus={() => {
                setIsPartyDropdownOpen(true);
                setPartySearchQuery('');
              }}
              onChange={(e) => {
                setPartySearchQuery(e.target.value);
                if (!isPartyDropdownOpen) setIsPartyDropdownOpen(true);
              }}
              onKeyDown={handlePartyInputKeyDown}
              placeholder="Search customer or Walk-in..."
              className="w-full h-9 pl-8 pr-20 bg-secondary/40 border border-border rounded-lg text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors"
            />
            {selectedCustomerId && (
              <button
                type="button"
                onClick={() => handleSelectCustomer(null)}
                title="Reset to Walk-in Customer"
                className="absolute right-8 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleCustomerModal(true)}
              title="Open Customer Directory (F1)"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono bg-background border border-border px-1.5 py-0.5 rounded text-muted-foreground hover:text-foreground"
            >
              F1
            </button>

            {isPartyDropdownOpen && (
              <div className="absolute left-0 right-0 top-10 z-50 bg-card border border-border rounded-xl shadow-2xl max-h-64 overflow-y-auto py-1">
                <button
                  ref={(el) => {
                    partyDropdownRefs.current[0] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setPartyHighlightIdx(0)}
                  onClick={() => handleSelectCustomer(null)}
                  className={cn(
                    'w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors',
                    partyHighlightIdx === 0 ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary/60 text-foreground'
                  )}
                >
                  <span className="font-semibold">Walk-in Customer</span>
                  <span className="text-[10px] opacity-80">Counter Cash</span>
                </button>
                {inlineFilteredParties.map((p, idx) => {
                  const active = partyHighlightIdx === idx + 1;
                  return (
                    <button
                      key={p.name_id}
                      ref={(el) => {
                        partyDropdownRefs.current[idx + 1] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setPartyHighlightIdx(idx + 1)}
                      onClick={() => handleSelectCustomer(p)}
                      className={cn(
                        'w-full px-3 py-2 text-left text-xs flex items-center justify-between border-t border-border/30 transition-colors',
                        active ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary/60 text-foreground'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{p.full_name}</div>
                        <div className="text-[10px] opacity-80 truncate">
                          {p.phone_number || 'No phone'}
                          {p.address ? ` • ${p.address}` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono font-semibold ml-2 shrink-0">
                        ₹{Math.abs(p.amount || 0).toFixed(0)}
                      </span>
                    </button>
                  );
                })}
                {inlineFilteredParties.length === 0 && (
                  <div className="px-3 py-3 text-center text-xs text-muted-foreground">No matching parties</div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setAwaitingNewParty(true);
              openPartyCreateModal();
            }}
            title="Create New Customer Party"
            className="h-9 px-2.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-foreground text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5 text-primary" />
          </button>
        </div>

        {/* Right Header Utilities */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-secondary/40 text-xs">
            <Warehouse className="w-3.5 h-3.5 text-primary shrink-0" />
            <select
              value={storeId || 1}
              onChange={(e) => setStoreId(Number(e.target.value) || 1)}
              className="bg-transparent text-xs font-semibold text-foreground outline-none cursor-pointer max-w-[140px]"
              title="POS Dispatch Godown / Store"
            >
              {stores.length === 0 ? (
                <option value={1}>Main Warehouse / Store</option>
              ) : (
                stores.map((s) => (
                  <option key={s.store_id} value={s.store_id}>
                    {s.store_name}
                  </option>
                ))
              )}
            </select>
          </div>
          {salesmen.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-secondary/40 text-xs">
              <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <select
                value={salesmanId || ''}
                onChange={(e) => setSalesmanId(e.target.value ? Number(e.target.value) : null)}
                className="bg-transparent text-xs font-semibold text-foreground outline-none cursor-pointer max-w-[130px]"
                title="Salesman / Staff Credited"
              >
                <option value="">Direct Sale</option>
                {salesmen.map((sm) => (
                  <option key={sm.salesman_id} value={sm.salesman_id}>
                    {sm.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowQuickCatalog((v) => !v)}
            className={cn(
              'px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors',
              showQuickCatalog
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-secondary/40 text-foreground hover:bg-secondary'
            )}
            title="Toggle Quick Item Catalog Grid (F2)"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Catalog</span>
            <kbd className="text-[10px] opacity-75">F2</kbd>
          </button>

          <button
            type="button"
            onClick={holdCurrentBill}
            disabled={cartItems.length === 0}
            className="px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Hold Current Bill (F8)"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Hold</span>
            <kbd className="text-[10px] opacity-75">F8</kbd>
          </button>

          <button
            type="button"
            onClick={() => toggleHeldBillsModal(true)}
            className="px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors relative"
            title="Recall Held Bills (F9)"
          >
            <History className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Held</span>
            {heldBills.length > 0 && (
              <span className="bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                {heldBills.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (cartItems.length === 0 || window.confirm('Clear current POS bill cart?')) {
                clearCart();
                barcodeInputRef.current?.focus();
              }
            }}
            disabled={cartItems.length === 0}
            className="px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-40 text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Clear Cart (F4)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExitPOS}
            title="Close POS Billing (Esc)"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Terminal Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left/Center: Barcode Scanner, Cart Table, & Quick-Pick Item Grid */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-3 sm:p-4 gap-3 bg-muted/20">
          {/* Barcode & Item Search Input */}
          <div className="relative z-30">
            <div className="flex items-center bg-card border-2 border-border focus-within:border-primary rounded-xl px-3.5 py-2 shadow-sm transition-colors">
              <Barcode className="w-5 h-5 text-primary mr-2.5 shrink-0" />
              <input
                ref={barcodeInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowItemDropdown(true);
                }}
                onFocus={() => setShowItemDropdown(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan Barcode / Type Item Name, SKU or HSN — ↑↓ to navigate, Enter to add..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    barcodeInputRef.current?.focus();
                  }}
                  className="p-1 text-muted-foreground hover:text-foreground mr-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd className="text-[11px] bg-secondary border border-border px-2 py-0.5 rounded font-mono text-muted-foreground shrink-0">
                Ctrl+B
              </kbd>
            </div>

            {/* Live Item Search Dropdown with Keyboard Arrow Highlight */}
            {showItemDropdown && (searchQuery.trim().length > 0 || filteredItems.length > 0) && (
              <div className="absolute left-0 right-0 mt-1.5 bg-card border border-border rounded-xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-border/40">
                {filteredItems.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                    No active items match "{searchQuery}".
                  </div>
                ) : (
                  filteredItems.map((item, idx) => {
                    const isHighlighted = idx === itemHighlightIdx;
                    return (
                      <button
                        key={item.item_id || item.id}
                        ref={(el) => {
                          itemDropdownRefs.current[idx] = el;
                        }}
                        type="button"
                        onMouseEnter={() => setItemHighlightIdx(idx)}
                        onClick={() => handleSelectItemFromSearch(item)}
                        className={cn(
                          'w-full px-4 py-2.5 flex items-center justify-between text-left transition-colors',
                          isHighlighted ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary/60 text-foreground'
                        )}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="font-semibold text-sm truncate">{item.item_name}</div>
                          <div className="text-[11px] opacity-80 flex items-center gap-2 mt-0.5">
                            {item.item_code && <span className="font-mono">SKU: {item.item_code}</span>}
                            {item.item_hsn_sac_code && <span className="font-mono">HSN: {item.item_hsn_sac_code}</span>}
                            <span>Stock: {item.item_stock_quantity} {item.base_unit_short_name || ''}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-sm">
                            ₹{(item.item_sale_unit_price || 0).toFixed(2)}
                          </div>
                          {item.item_mrp > (item.item_sale_unit_price || 0) && (
                            <div className="text-[10px] line-through opacity-75 font-mono">
                              MRP ₹{item.item_mrp.toFixed(0)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Cart + Visual Catalog Split */}
          <div className="flex-1 flex flex-col xl:flex-row gap-3 min-h-0 overflow-hidden">
            {/* Active Cart Table */}
            <div className="flex-1 bg-card border border-border rounded-xl flex flex-col overflow-hidden shadow-sm min-h-[240px]">
              <div className="px-4 py-2 bg-secondary/40 border-b border-border flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <div className="flex items-center gap-2 text-foreground">
                  <ShoppingCart className="w-4 h-4 text-primary" />
                  <span>Active Cart ({totals.itemCount} items, {totals.totalUnits} qty)</span>
                </div>
                <span className="text-[11px] hidden sm:inline">Press Enter in Qty/Rate to jump back to Scanner</span>
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-auto">
                {cartItems.length === 0 ? (
                  <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
                    <div className="p-3.5 rounded-2xl bg-secondary/50 mb-3">
                      <Barcode className="w-9 h-9 opacity-60" />
                    </div>
                    <p className="text-sm font-semibold text-foreground">Ready for Counter Checkout</p>
                    <p className="text-xs mt-1 max-w-xs">
                      Scan a barcode, search with arrow keys above, or tap items from the Quick Catalog.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-card border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground font-semibold z-10">
                      <tr>
                        <th className="py-2.5 pl-3 pr-2 w-8">#</th>
                        <th className="py-2.5 px-2">Item & Unit</th>
                        <th className="py-2.5 px-2 text-center w-32">Qty</th>
                        <th className="py-2.5 px-2 text-right w-24">Rate (₹)</th>
                        <th className="py-2.5 px-2 text-right w-20">Disc %</th>
                        <th className="py-2.5 px-2 text-right w-20">Tax</th>
                        <th className="py-2.5 px-3 text-right w-28">Total</th>
                        <th className="py-2.5 pr-3 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50 text-xs">
                      {cartItems.map((ci, idx) => (
                        <tr key={ci.id} className="hover:bg-secondary/20 transition-colors">
                          <td className="py-2 pl-3 pr-2 text-muted-foreground font-mono">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <div className="font-semibold text-foreground leading-snug">{ci.item_name}</div>
                            <div className="text-[10px] text-muted-foreground flex items-center gap-2 mt-0.5">
                              {ci.item_code && <span className="font-mono">[{ci.item_code}]</span>}
                              <span>{ci.unit_name || 'PCS'}</span>
                              <span>GST {ci.tax_rate}%</span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  ci.quantity > 1 ? updateItemQty(idx, ci.quantity - 1) : removeItem(idx)
                                }
                                className="w-6 h-6 rounded border border-border bg-secondary/40 hover:bg-secondary flex items-center justify-center text-foreground"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={ci.quantity}
                                onChange={(e) => updateItemQty(idx, parseFloat(e.target.value) || 0.01)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') barcodeInputRef.current?.focus();
                                }}
                                className="w-12 h-6 text-center bg-background border border-border rounded text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                              />
                              <button
                                type="button"
                                onClick={() => updateItemQty(idx, ci.quantity + 1)}
                                className="w-6 h-6 rounded border border-border bg-secondary/40 hover:bg-secondary flex items-center justify-center text-foreground"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              readOnly={!allowPosPriceEdit}
                              title={!allowPosPriceEdit ? 'Price editing disabled in Settings -> POS & Hardware' : undefined}
                              value={ci.priceperunit}
                              onChange={(e) => {
                                if (!allowPosPriceEdit) return;
                                updateItemPrice(idx, parseFloat(e.target.value) || 0);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') barcodeInputRef.current?.focus();
                              }}
                              className={cn(
                                'w-20 h-7 text-right px-1.5 bg-background border border-border rounded text-xs font-mono text-foreground outline-none focus:border-primary',
                                !allowPosPriceEdit && 'opacity-70 cursor-not-allowed bg-secondary/40',
                              )}
                            />
                          </td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              max={maxPosDiscountPct}
                              step="any"
                              value={ci.discount_percent}
                              onChange={(e) => {
                                const raw = parseFloat(e.target.value) || 0;
                                updateItemDiscount(idx, Math.min(maxPosDiscountPct, Math.max(0, raw)));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') barcodeInputRef.current?.focus();
                              }}
                              className="w-14 h-7 text-right px-1.5 bg-background border border-border rounded text-xs font-mono text-foreground outline-none focus:border-primary"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-mono text-[11px] text-muted-foreground">
                            ₹{ci.taxAmount.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-foreground">
                            ₹{ci.lineTotal.toFixed(2)}
                          </td>
                          <td className="py-2 pr-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              className="p-1 text-muted-foreground hover:text-destructive transition-colors"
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
            </div>

            {/* Visual Quick-Pick Catalog Drawer */}
            {showQuickCatalog && (
              <div className="xl:w-[320px] 2xl:w-[360px] h-56 xl:h-auto bg-card border border-border rounded-xl flex flex-col overflow-hidden shadow-sm shrink-0">
                <div className="px-3 py-2 bg-secondary/40 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    <span>Quick Add Catalog</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{catalogItems.length} items</span>
                </div>

                {/* Category Filter Pills */}
                <div className="px-2.5 py-2 border-b border-border/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors',
                      selectedCategoryId === 'all'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    All
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.category_id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.category_id)}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors',
                        selectedCategoryId === cat.category_id
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {cat.category_name}
                    </button>
                  ))}
                </div>

                {/* 1-Tap Item Tiles */}
                <div className="flex-1 overflow-y-auto p-2 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2 content-start">
                  {catalogItems.map((it) => (
                    <button
                      key={it.item_id || it.id}
                      type="button"
                      onClick={() => {
                        addItemByBarcodeOrItem(it, 1);
                        barcodeInputRef.current?.focus();
                      }}
                      className="text-left p-2.5 rounded-lg border border-border/80 bg-background hover:border-primary hover:bg-primary/5 transition-all flex flex-col justify-between gap-1.5"
                    >
                      <div>
                        <div className="text-xs font-semibold text-foreground line-clamp-2 leading-tight">
                          {it.item_name}
                        </div>
                        {it.item_code && (
                          <div className="text-[10px] font-mono text-muted-foreground truncate mt-0.5">
                            {it.item_code}
                          </div>
                        )}
                      </div>
                      <div className="flex items-end justify-between gap-1 pt-1 border-t border-border/40">
                        <div>
                          <div className="text-xs font-mono font-bold text-primary">
                            ₹{(it.item_sale_unit_price || 0).toFixed(0)}
                          </div>
                          {it.item_mrp > (it.item_sale_unit_price || 0) && (
                            <div className="text-[9px] font-mono line-through text-muted-foreground">
                              ₹{it.item_mrp.toFixed(0)}
                            </div>
                          )}
                        </div>
                        <span
                          className={cn(
                            'text-[10px] font-mono px-1.5 py-0.5 rounded',
                            it.item_stock_quantity > 0
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-500'
                          )}
                        >
                          {it.item_stock_quantity}
                        </span>
                      </div>
                    </button>
                  ))}
                  {catalogItems.length === 0 && (
                    <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
                      No active items in this category.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Counter Settlement & Checkout Dock */}
        <aside className="w-full lg:w-[370px] xl:w-[400px] border-t lg:border-t-0 lg:border-l border-border bg-card flex flex-col shrink-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Financial Totals Card */}
            <div className="rounded-xl bg-secondary/40 border border-border p-3.5 space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Subtotal (Taxable)</span>
                <span className="font-mono font-semibold text-foreground">
                  ₹{totals.subtotalTaxable.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>CGST + SGST (GST)</span>
                <span className="font-mono text-foreground">
                  ₹{totals.totalCgst.toFixed(2)} + ₹{totals.totalSgst.toFixed(2)}
                </span>
              </div>
              {totals.billDiscount > 0 && (
                <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
                  <span>Bill Discount</span>
                  <span className="font-mono font-semibold">-₹{totals.billDiscount.toFixed(2)}</span>
                </div>
              )}
              {totals.roundOffAmount !== 0 && (
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Round Off</span>
                  <span className="font-mono">
                    {totals.roundOffAmount > 0 ? '+' : ''}
                    {totals.roundOffAmount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="pt-2.5 border-t border-border flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Net Payable
                </span>
                <span className="text-3xl font-extrabold font-mono text-foreground tracking-tight">
                  ₹{totals.grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Bill-level Discount Control */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground flex items-center gap-1">
                  <Percent className="w-3 h-3" />
                  Bill Discount
                </label>
                <div className="inline-flex rounded-md border border-border overflow-hidden text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('pct');
                      setBillDiscount(billDiscountPercent, 0);
                    }}
                    className={cn(
                      'px-2 py-0.5',
                      discountMode === 'pct' ? 'bg-primary text-primary-foreground' : 'bg-secondary/50 text-muted-foreground'
                    )}
                  >
                    %
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('amt');
                      setBillDiscount(0, billDiscountAmount);
                    }}
                    className={cn(
                      'px-2 py-0.5',
                      discountMode === 'amt' ? 'bg-primary text-primary-foreground' : 'bg-secondary/50 text-muted-foreground'
                    )}
                  >
                    ₹
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="0"
                max={discountMode === 'pct' ? maxPosDiscountPct : undefined}
                step="any"
                value={discountMode === 'pct' ? billDiscountPercent || '' : billDiscountAmount || ''}
                onChange={(e) => {
                  const v = parseFloat(e.target.value) || 0;
                  if (discountMode === 'pct') {
                    setBillDiscount(Math.min(maxPosDiscountPct, Math.max(0, v)), 0);
                  } else {
                    setBillDiscount(0, v);
                  }
                }}
                placeholder={discountMode === 'pct' ? `Discount % (max ${maxPosDiscountPct}%)` : 'Flat Discount ₹'}
                className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs font-mono text-foreground outline-none focus:border-primary"
              />
            </div>

            {/* Payment Mode Tiles */}
            <div className="space-y-2">
              <label className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
                Payment Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 1, label: 'Cash', icon: Banknote },
                  { id: 4, label: 'UPI / QR', icon: Smartphone },
                  { id: 5, label: 'Card', icon: CreditCard },
                ].map((mode) => {
                  const Icon = mode.icon;
                  const active = paymentModeId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPaymentMode(mode.id)}
                      className={cn(
                        'py-2.5 px-2 rounded-xl border flex flex-col items-center gap-1 text-xs font-bold transition-all',
                        active
                          ? 'border-primary bg-primary/10 text-primary shadow-sm'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/40'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Optional Credit / Partial Payment when customer selected */}
              {selectedCustomerId && (
                <div className="p-2.5 rounded-xl border border-border bg-secondary/20 space-y-2">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span className="text-foreground">Allow Credit / Partial Payment</span>
                    <input
                      type="checkbox"
                      checked={isCreditSale}
                      onChange={(e) => setIsCreditSale(e.target.checked)}
                      className="rounded border-border text-primary"
                    />
                  </label>
                  {isCreditSale && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex-1">
                        <span className="text-[10px] text-muted-foreground block">Paid Now (₹)</span>
                        <input
                          type="number"
                          min="0"
                          max={totals.grandTotal}
                          value={customPaidAmount ?? 0}
                          onChange={(e) => setCustomPaidAmount(parseFloat(e.target.value) || 0)}
                          className="w-full h-8 px-2 bg-background border border-border rounded text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                        />
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-muted-foreground block">Balance Due</span>
                        <span className="text-sm font-mono font-bold text-rose-500">
                          ₹{totals.balanceDue.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cash Tendered & Change Return Calculator */}
            {paymentModeId === 1 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
                    Cash Tendered <kbd className="ml-1 text-[10px] bg-secondary px-1 rounded">F12</kbd>
                  </label>
                  <button
                    type="button"
                    onClick={() => setTenderedCash(totals.amountReceived)}
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    Exact (₹{totals.amountReceived})
                  </button>
                </div>
                <input
                  ref={tenderedInputRef}
                  type="number"
                  min="0"
                  value={tenderedCash || ''}
                  onChange={(e) => setTenderedCash(parseFloat(e.target.value) || 0)}
                  placeholder="Enter cash received..."
                  className="w-full h-10 px-3 bg-background border border-border focus:border-primary rounded-lg text-base font-mono font-bold text-foreground outline-none"
                />
                {showQuickTenders && (
                  <div className="flex flex-wrap gap-1.5">
                    {denominationOptions.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTenderedCash(tenderedCash + amt)}
                        className="px-2 py-1 rounded-md border border-border bg-secondary/40 hover:bg-secondary text-[11px] font-mono font-semibold text-foreground"
                      >
                        +₹{amt}
                      </button>
                    ))}
                    {tenderedCash > 0 && (
                      <button
                        type="button"
                        onClick={() => setTenderedCash(0)}
                        className="px-2 py-1 rounded-md border border-border text-[11px] text-muted-foreground hover:text-foreground ml-auto"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}
                {tenderedCash > 0 && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Change Return
                    </span>
                    <span className="text-lg font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      ₹{totals.changeDue.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Bill Remarks */}
            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
                Counter Note / Reference
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note on bill..."
                className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="p-4 border-t border-border bg-card space-y-2.5 shrink-0">
            {error && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-medium">
                {error}
              </div>
            )}
            {lastSavedToast && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{lastSavedToast}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => triggerCheckout(false)}
                disabled={cartItems.length === 0 || isProcessing}
                className="py-3 px-3 rounded-xl border border-border bg-secondary hover:bg-secondary/80 disabled:opacity-40 text-foreground text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>Save Bill</span>
                <kbd className="hidden sm:inline text-[10px] opacity-70 font-mono">Ctrl+S</kbd>
              </button>

              <button
                type="button"
                onClick={() => triggerCheckout(true)}
                disabled={cartItems.length === 0 || isProcessing}
                className="py-3 px-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md transition-all"
              >
                <Printer className="w-4 h-4" />
                <span>{isProcessing ? 'Saving...' : 'Complete & Print'}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* F1 Customer Modal */}
      <Modal
        isOpen={isCustomerModalOpen}
        onClose={() => toggleCustomerModal(false)}
        title="Select POS Customer (↑↓ + Enter)"
        size="md"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              onKeyDown={(e) => {
                const count = modalFilteredCustomers.length + 1;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setModalCustomerIdx((prev) => (prev + 1) % count);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setModalCustomerIdx((prev) => (prev - 1 + count) % count);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (modalCustomerIdx === 0) {
                    setCustomer(null, 'Walk-in Customer', '');
                  } else {
                    const p = modalFilteredCustomers[modalCustomerIdx - 1];
                    if (p) setCustomer(p.name_id ?? null, p.full_name, p.phone_number || '');
                  }
                  toggleCustomerModal(false);
                  setCustomerSearch('');
                  barcodeInputRef.current?.focus();
                } else if (e.key === 'Escape') {
                  e.stopPropagation();
                  toggleCustomerModal(false);
                }
              }}
              placeholder="Search customer by name, phone, or city..."
              className="w-full h-10 pl-9 pr-3 bg-background border border-border rounded-lg text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-border/50 border border-border rounded-xl">
            <button
              ref={(el) => {
                modalPartyRowRefs.current[0] = el;
              }}
              type="button"
              onMouseEnter={() => setModalCustomerIdx(0)}
              onClick={() => {
                setCustomer(null, 'Walk-in Customer', '');
                toggleCustomerModal(false);
                setCustomerSearch('');
                barcodeInputRef.current?.focus();
              }}
              className={cn(
                'w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs transition-colors',
                modalCustomerIdx === 0 ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary/60'
              )}
            >
              <span className="font-bold">Walk-in Customer (Default Cash Counter)</span>
              <span className="text-[10px] opacity-80">Reset</span>
            </button>
            {modalFilteredCustomers.map((p, idx) => {
              const active = modalCustomerIdx === idx + 1;
              return (
                <button
                  key={p.name_id}
                  ref={(el) => {
                    modalPartyRowRefs.current[idx + 1] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setModalCustomerIdx(idx + 1)}
                  onClick={() => {
                    setCustomer(p.name_id ?? null, p.full_name, p.phone_number || '');
                    toggleCustomerModal(false);
                    setCustomerSearch('');
                    barcodeInputRef.current?.focus();
                  }}
                  className={cn(
                    'w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs transition-colors',
                    active ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary/60'
                  )}
                >
                  <div>
                    <div className="font-semibold">{p.full_name}</div>
                    <div className="text-[11px] opacity-80">{p.phone_number || 'No phone'}</div>
                  </div>
                  <div className="text-right font-mono font-bold">
                    ₹{Math.abs(p.amount || 0).toFixed(0)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* F9 Held Bills Modal */}
      <Modal
        isOpen={isHeldBillsModalOpen}
        onClose={() => toggleHeldBillsModal(false)}
        title={`Held Bills Queue (${heldBills.length})`}
        size="md"
      >
        <div
          tabIndex={0}
          onKeyDown={(e) => {
            if (heldBills.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHeldBillIdx((prev) => (prev + 1) % heldBills.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHeldBillIdx((prev) => (prev - 1 + heldBills.length) % heldBills.length);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const chosen = heldBills[heldBillIdx];
              if (chosen) recallHeldBill(chosen.id);
            }
          }}
          className="space-y-2.5 max-h-80 overflow-y-auto outline-none"
        >
          {heldBills.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">No bills currently on hold.</div>
          ) : (
            heldBills.map((hb, idx) => (
              <div
                key={hb.id}
                ref={(el) => {
                  heldBillRowRefs.current[idx] = el;
                }}
                onMouseEnter={() => setHeldBillIdx(idx)}
                className={cn(
                  'p-3 rounded-xl border flex items-center justify-between transition-colors',
                  idx === heldBillIdx
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-secondary/20'
                )}
              >
                <div>
                  <div className="text-xs font-bold text-foreground">{hb.customerName}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {hb.heldAt} • {hb.items.length} items •{' '}
                    <span className="font-mono font-semibold text-foreground">₹{hb.grandTotal.toFixed(0)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => recallHeldBill(hb.id)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold"
                  >
                    Recall
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHeldBill(hb.id)}
                    className="p-1.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Receipt / Print Preview Modal after Complete & Print */}
      <Modal
        isOpen={isReceiptModalOpen && Boolean(lastCompletedTxn)}
        onClose={() => {
          closeReceiptModal();
          barcodeInputRef.current?.focus();
        }}
        title="POS Receipt Ready"
        size="sm"
      >
        {lastCompletedTxn && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white text-slate-900 border border-slate-200 font-mono text-xs space-y-2 shadow-inner">
              <div className="text-center border-b border-dashed border-slate-300 pb-2">
                <div className="font-bold text-sm uppercase">{activeCompany?.name || 'Tax Invoice'}</div>
                <div>{lastCompletedTxn.txn_ref_number_char}</div>
                <div className="text-[10px] text-slate-500">{lastCompletedTxn.txn_date}</div>
              </div>
              <div className="text-[11px] flex justify-between">
                <span>Party: {lastCompletedTxn.customer_name || 'Walk-in'}</span>
                <span>{lastCompletedTxn.payment_type_name || 'Cash'}</span>
              </div>
              <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1">
                {(lastCompletedTxn.line_items || []).map((li, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="truncate pr-2">
                      {li.item_name} x{li.quantity}
                    </span>
                    <span className="font-bold shrink-0">₹{(li.total_amount || 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-sm pt-1">
                <span>GRAND TOTAL</span>
                <span>₹{(lastCompletedTxn.txn_total_amount || 0).toFixed(2)}</span>
              </div>
              <div className="text-center text-[10px] text-slate-500 pt-1">Thank you for your business!</div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleThermalPrint}
                className="py-2.5 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const compName = activeCompany?.name || 'Our Store';
                  useWhatsAppShareStore.getState().openWhatsAppShare({
                    documentType: 'POS_RECEIPT',
                    title: `Share POS Bill ${lastCompletedTxn.txn_ref_number_char}`,
                    refNumber: lastCompletedTxn.txn_ref_number_char,
                    date: lastCompletedTxn.txn_date,
                    amount: lastCompletedTxn.txn_total_amount,
                    balanceDue: lastCompletedTxn.txn_balance_amount,
                    defaultPartyId: lastCompletedTxn.txn_name_id || null,
                    defaultPartyName: lastCompletedTxn.customer_name || 'Walk-in Customer',
                    defaultPhone: lastCompletedTxn.customer_phone || '',
                    defaultMessage: `Hello ${lastCompletedTxn.customer_name || 'Customer'},\n\nThank you for shopping at ${compName}!\n• POS Bill #: ${lastCompletedTxn.txn_ref_number_char}\n• Date: ${lastCompletedTxn.txn_date}\n• Total: ₹${Number(lastCompletedTxn.txn_total_amount || 0).toFixed(2)}\n• Paid (${lastCompletedTxn.payment_type_name || 'Cash'}): ₹${Number(lastCompletedTxn.txn_cash_amount || 0).toFixed(2)}${Number(lastCompletedTxn.txn_balance_amount || 0) > 0 ? `\n• Balance Due: ₹${Number(lastCompletedTxn.txn_balance_amount).toFixed(2)}` : ''}`,
                    pdfHtmlBuilder: () =>
                      buildInvoiceAttachmentHtml({
                        transaction: {
                          ...lastCompletedTxn,
                          party_name: lastCompletedTxn.customer_name || 'Walk-in Customer',
                          party_phone: lastCompletedTxn.customer_phone || '',
                        },
                        companyName: compName,
                        companyPhone: (activeCompany as any)?.phone || '',
                        companyGstin: (activeCompany as any)?.gstin || '',
                        companyAddress: (activeCompany as any)?.address || '',
                        companyState: (activeCompany as any)?.state || '',
                      }),
                    pdfFileName: lastCompletedTxn.txn_ref_number_char,
                    includeUpiQrOption: true,
                    upiAmount:
                      Number(lastCompletedTxn.txn_balance_amount || 0) > 0
                        ? lastCompletedTxn.txn_balance_amount
                        : lastCompletedTxn.txn_total_amount,
                  });
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintModalForceMode('regular');
                  setShowFullPrintModal(true);
                }}
                className="py-2.5 px-3 rounded-xl border border-border bg-secondary text-foreground text-xs font-bold"
              >
                A4 Preview
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                closeReceiptModal();
                barcodeInputRef.current?.focus();
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Next Customer (Esc)
            </button>
          </div>
        )}
      </Modal>

      {/* Full A4 / Thermal Preview Modal */}
      {showFullPrintModal && lastCompletedTxn && (
        <InvoicePrintPreviewModal
          isOpen={showFullPrintModal}
          onClose={() => setShowFullPrintModal(false)}
          transaction={lastCompletedTxn}
          forceMode={printModalForceMode}
        />
      )}

      <CloseVoucherConfirmModal
        isOpen={showCloseConfirm}
        title="Close POS Billing"
        onCancel={() => setShowCloseConfirm(false)}
        onConfirm={() => {
          setShowCloseConfirm(false);
          setCurrentRoute('sales-pos');
        }}
      />
    </div>
  );
};
