import { create } from 'zustand';
import { Item } from '../types/item';
import {
  CreateSalesTransactionInput,
  SalesTransaction,
  TXN_SUB_TYPE_POS,
  TXN_TYPE_SALE_INVOICE,
} from '../types/transaction';
import { calculateInvoice, calculateLineItem, round2 } from '../utils/gst-calculator';
import { useAppSettingsStore } from './settings.store';

export interface POSCartItem {
  id: string; // unique client key
  item_id?: number;
  item_name: string;
  item_code?: string;
  quantity: number;
  priceperunit: number;
  discount_percent: number;
  tax_rate: number;
  lineitem_tax_id?: number;
  lineitem_tax_type: 1 | 2;
  cess_percent: number;
  cess_per_unit: number;
  unit_name?: string;
  lineitem_unit_id?: number;
  hsn_sac_code?: string;
  // Computed live line totals
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface HeldBill {
  id: string;
  heldAt: string;
  customerName: string;
  customerPhone?: string;
  customerId: number | null;
  items: POSCartItem[];
  billDiscountPercent?: number;
  billDiscountAmount?: number;
  notes?: string;
  grandTotal: number;
}

interface POSState {
  cartItems: POSCartItem[];
  selectedCustomerId: number | null;
  customerName: string;
  customerPhone: string;
  storeId: number;
  salesmanId: number | null;
  paymentModeId: number; // 1=Cash, 4=UPI, 5=Credit Card
  tenderedCash: number;
  billDiscountPercent: number;
  billDiscountAmount: number;
  notes: string;
  isCreditSale: boolean;
  customPaidAmount: number | null;
  heldBills: HeldBill[];
  isHeldBillsModalOpen: boolean;
  isCustomerModalOpen: boolean;
  lastCompletedTxn: SalesTransaction | null;
  isReceiptModalOpen: boolean;
  searchQuery: string;
  isProcessing: boolean;
  error: string | null;

  // Actions
  setSearchQuery: (query: string) => void;
  addItemByBarcodeOrItem: (item: Item, qty?: number) => void;
  updateItemQty: (index: number, qty: number) => void;
  updateItemPrice: (index: number, price: number) => void;
  updateItemDiscount: (index: number, discountPercent: number) => void;
  removeItem: (index: number) => void;
  clearCart: () => void;
  setCustomer: (id: number | null, name: string, phone?: string) => void;
  setStoreId: (storeId: number) => void;
  setSalesmanId: (salesmanId: number | null) => void;
  setPaymentMode: (modeId: number) => void;
  setTenderedCash: (amount: number) => void;
  setBillDiscount: (percent: number, amount?: number) => void;
  setNotes: (notes: string) => void;
  setIsCreditSale: (val: boolean) => void;
  setCustomPaidAmount: (val: number | null) => void;
  holdCurrentBill: () => boolean;
  recallHeldBill: (heldBillId: string) => void;
  deleteHeldBill: (heldBillId: string) => void;
  toggleHeldBillsModal: (open?: boolean) => void;
  toggleCustomerModal: (open?: boolean) => void;
  closeReceiptModal: () => void;
  completePOSCheckout: (options?: { openReceipt?: boolean }) => Promise<SalesTransaction | null>;

  // Derived calculations
  getTotals: () => {
    subtotalTaxable: number;
    totalTax: number;
    totalCgst: number;
    totalSgst: number;
    billDiscount: number;
    roundOffAmount: number;
    grandTotal: number;
    amountReceived: number;
    balanceDue: number;
    changeDue: number;
    itemCount: number;
    totalUnits: number;
  };
}

export const usePOSStore = create<POSState>((set, get) => ({
  cartItems: [],
  selectedCustomerId: null,
  customerName: 'Walk-in Customer',
  customerPhone: '',
  storeId: 1,
  salesmanId: null,
  paymentModeId: 1, // Cash
  tenderedCash: 0,
  billDiscountPercent: 0,
  billDiscountAmount: 0,
  notes: '',
  isCreditSale: false,
  customPaidAmount: null,
  heldBills: [],
  isHeldBillsModalOpen: false,
  isCustomerModalOpen: false,
  lastCompletedTxn: null,
  isReceiptModalOpen: false,
  searchQuery: '',
  isProcessing: false,
  error: null,

  setSearchQuery: (query) => set({ searchQuery: query }),

  addItemByBarcodeOrItem: (item: Item, qty = 1) => {
    const appSettings = useAppSettingsStore.getState().settings;
    const negBehavior =
      appSettings.item_negative_stock_behavior ||
      (appSettings.app_stop_negative_stock === '1' ||
      localStorage.getItem('setting_app_stop_negative_stock') === '1' ||
      localStorage.getItem('setting_app_stop_negative_stock') === 'true'
        ? 'block'
        : 'allow');
    const cart = [...get().cartItems];
    const existingIndex = cart.findIndex((c) => c.item_id === (item.item_id || item.id));

    if (negBehavior !== 'allow' && item.item_type !== 2) {
      const currentCartQty = existingIndex >= 0 ? cart[existingIndex].quantity : 0;
      if (currentCartQty + qty > item.item_stock_quantity) {
        if (negBehavior === 'block') {
          alert(
            `Cannot add "${item.item_name}": Available stock is ${item.item_stock_quantity}, requested ${currentCartQty + qty}. Negative stock is blocked in Settings.`,
          );
          return;
        }
        if (negBehavior === 'warn') {
          set({
            error: `Low stock warning: "${item.item_name}" has ${item.item_stock_quantity} left in stock.`,
          });
        }
      }
    }

    if (appSettings.pos_beep_on_scan !== '0' && typeof window !== 'undefined') {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1046, ctx.currentTime);
          gain.gain.setValueAtTime(0.05, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.08);
          setTimeout(() => {
            void ctx.close().catch(() => undefined);
          }, 120);
        }
      } catch {
        // Ignore audio errors if browser audio policy blocks short beep
      }
    }

    if (existingIndex >= 0) {
      // Increment quantity
      const existing = cart[existingIndex];
      const newQty = existing.quantity + qty;
      const calc = calculateLineItem({
        quantity: newQty,
        pricePerUnit: existing.priceperunit,
        discountPercent: existing.discount_percent,
        taxRatePercent: existing.tax_rate,
        taxType: existing.lineitem_tax_type,
        cessPercent: existing.cess_percent,
        cessPerUnit: existing.cess_per_unit,
      });

      cart[existingIndex] = {
        ...existing,
        quantity: newQty,
        taxableAmount: calc.taxableAmount,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
      };
      set({ cartItems: cart });
    } else {
      // Add new cart item
      const taxType = (item.item_tax_type === 2 ? 2 : 1) as 1 | 2;
      const rate = item.item_sale_unit_price || 0;
      const taxRate = item.tax_rate || 0;

      const calc = calculateLineItem({
        quantity: qty,
        pricePerUnit: rate,
        discountPercent: 0,
        taxRatePercent: taxRate,
        taxType,
      });

      const newItem: POSCartItem = {
        id: `${item.item_id || item.id}-${Date.now()}`,
        item_id: item.item_id || item.id,
        item_name: item.item_name,
        item_code: item.item_code,
        quantity: qty,
        priceperunit: rate,
        discount_percent: 0,
        tax_rate: taxRate,
        lineitem_tax_id: item.item_tax_id || 1,
        lineitem_tax_type: taxType,
        cess_percent: 0,
        cess_per_unit: 0,
        unit_name: item.base_unit_name || 'PCS',
        lineitem_unit_id: item.base_unit_id || 1,
        hsn_sac_code: item.item_hsn_sac_code || '',
        taxableAmount: calc.taxableAmount,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
      };

      set({ cartItems: [...cart, newItem] });
    }
  },

  updateItemQty: (index, qty) => {
    const cart = [...get().cartItems];
    if (!cart[index]) return;
    const safeQty = Math.max(0.001, qty);
    const item = cart[index];

    const calc = calculateLineItem({
      quantity: safeQty,
      pricePerUnit: item.priceperunit,
      discountPercent: item.discount_percent,
      taxRatePercent: item.tax_rate,
      taxType: item.lineitem_tax_type,
      cessPercent: item.cess_percent,
      cessPerUnit: item.cess_per_unit,
    });

    cart[index] = {
      ...item,
      quantity: safeQty,
      taxableAmount: calc.taxableAmount,
      taxAmount: calc.taxAmount,
      lineTotal: calc.lineTotal,
    };
    set({ cartItems: cart });
  },

  updateItemPrice: (index, price) => {
    const cart = [...get().cartItems];
    if (!cart[index]) return;
    const safePrice = Math.max(0, price);
    const item = cart[index];

    const calc = calculateLineItem({
      quantity: item.quantity,
      pricePerUnit: safePrice,
      discountPercent: item.discount_percent,
      taxRatePercent: item.tax_rate,
      taxType: item.lineitem_tax_type,
      cessPercent: item.cess_percent,
      cessPerUnit: item.cess_per_unit,
    });

    cart[index] = {
      ...item,
      priceperunit: safePrice,
      taxableAmount: calc.taxableAmount,
      taxAmount: calc.taxAmount,
      lineTotal: calc.lineTotal,
    };
    set({ cartItems: cart });
  },

  updateItemDiscount: (index, discountPercent) => {
    const cart = [...get().cartItems];
    if (!cart[index]) return;
    const safeDisc = Math.min(100, Math.max(0, discountPercent));
    const item = cart[index];

    const calc = calculateLineItem({
      quantity: item.quantity,
      pricePerUnit: item.priceperunit,
      discountPercent: safeDisc,
      taxRatePercent: item.tax_rate,
      taxType: item.lineitem_tax_type,
      cessPercent: item.cess_percent,
      cessPerUnit: item.cess_per_unit,
    });

    cart[index] = {
      ...item,
      discount_percent: safeDisc,
      taxableAmount: calc.taxableAmount,
      taxAmount: calc.taxAmount,
      lineTotal: calc.lineTotal,
    };
    set({ cartItems: cart });
  },

  removeItem: (index) => {
    const cart = [...get().cartItems];
    cart.splice(index, 1);
    set({ cartItems: cart });
  },

  clearCart: () => {
    set({
      cartItems: [],
      selectedCustomerId: null,
      customerName: 'Walk-in Customer',
      customerPhone: '',
      tenderedCash: 0,
      billDiscountPercent: 0,
      billDiscountAmount: 0,
      notes: '',
      isCreditSale: false,
      customPaidAmount: null,
      error: null,
    });
  },

  setCustomer: (id, name, phone = '') => {
    set((state) => ({
      selectedCustomerId: id,
      customerName: name || 'Walk-in Customer',
      customerPhone: phone || '',
      isCreditSale: id ? state.isCreditSale : false,
      customPaidAmount: id ? state.customPaidAmount : null,
    }));
  },

  setStoreId: (storeId) => {
    set({ storeId });
  },

  setSalesmanId: (salesmanId) => {
    set({ salesmanId });
  },

  setPaymentMode: (modeId) => {
    set({ paymentModeId: modeId });
  },

  setTenderedCash: (amount) => {
    set({ tenderedCash: Math.max(0, amount) });
  },

  setBillDiscount: (percent, amount) => {
    set({
      billDiscountPercent: Math.min(100, Math.max(0, percent || 0)),
      billDiscountAmount: amount !== undefined ? Math.max(0, amount) : 0,
    });
  },

  setNotes: (notes) => {
    set({ notes });
  },

  setIsCreditSale: (val) => {
    set((state) => ({
      isCreditSale: val && state.selectedCustomerId !== null,
      customPaidAmount: val && state.selectedCustomerId !== null ? 0 : null,
    }));
  },

  setCustomPaidAmount: (val) => {
    set({ customPaidAmount: val === null ? null : Math.max(0, val) });
  },

  holdCurrentBill: () => {
    const {
      cartItems,
      customerName,
      customerPhone,
      selectedCustomerId,
      billDiscountPercent,
      billDiscountAmount,
      notes,
      getTotals,
    } = get();
    if (cartItems.length === 0) return false;

    const totals = getTotals();
    const newHeld: HeldBill = {
      id: `hold-${Date.now()}`,
      heldAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      customerName,
      customerPhone,
      customerId: selectedCustomerId,
      items: [...cartItems],
      billDiscountPercent,
      billDiscountAmount,
      notes,
      grandTotal: totals.grandTotal,
    };

    set((state) => ({
      heldBills: [newHeld, ...state.heldBills],
      cartItems: [],
      selectedCustomerId: null,
      customerName: 'Walk-in Customer',
      customerPhone: '',
      tenderedCash: 0,
      billDiscountPercent: 0,
      billDiscountAmount: 0,
      notes: '',
      isCreditSale: false,
      customPaidAmount: null,
    }));
    return true;
  },

  recallHeldBill: (heldBillId) => {
    const { heldBills } = get();
    const found = heldBills.find((b) => b.id === heldBillId);
    if (!found) return;

    set({
      cartItems: found.items,
      selectedCustomerId: found.customerId,
      customerName: found.customerName,
      customerPhone: found.customerPhone || '',
      billDiscountPercent: found.billDiscountPercent || 0,
      billDiscountAmount: found.billDiscountAmount || 0,
      notes: found.notes || '',
      heldBills: heldBills.filter((b) => b.id !== heldBillId),
      isHeldBillsModalOpen: false,
    });
  },

  deleteHeldBill: (heldBillId) => {
    set((state) => ({
      heldBills: state.heldBills.filter((b) => b.id !== heldBillId),
    }));
  },

  toggleHeldBillsModal: (open) => {
    set((state) => ({
      isHeldBillsModalOpen: open !== undefined ? open : !state.isHeldBillsModalOpen,
    }));
  },

  toggleCustomerModal: (open) => {
    set((state) => ({
      isCustomerModalOpen: open !== undefined ? open : !state.isCustomerModalOpen,
    }));
  },

  closeReceiptModal: () => {
    set({ isReceiptModalOpen: false, lastCompletedTxn: null });
  },

  getTotals: () => {
    const {
      cartItems,
      tenderedCash,
      billDiscountPercent,
      billDiscountAmount,
      isCreditSale,
      customPaidAmount,
      selectedCustomerId,
    } = get();

    let totalUnits = 0;
    for (const item of cartItems) {
      totalUnits += item.quantity;
    }

    const calc = calculateInvoice({
      lineItems: cartItems.map((item) => ({
        quantity: item.quantity,
        pricePerUnit: item.priceperunit,
        discountPercent: item.discount_percent,
        taxRatePercent: item.tax_rate,
        taxType: item.lineitem_tax_type,
        cessPercent: item.cess_percent,
        cessPerUnit: item.cess_per_unit,
      })),
      billDiscountPercent,
      billDiscountAmount,
      autoRoundOff: true,
    });

    const grandTotal = calc.finalTotal;
    const effectiveReceived =
      isCreditSale && selectedCustomerId
        ? Math.min(grandTotal, Math.max(0, customPaidAmount ?? 0))
        : grandTotal;
    const balanceDue = Math.max(0, round2(grandTotal - effectiveReceived));
    const changeDue = Math.max(0, round2(tenderedCash - effectiveReceived));

    return {
      subtotalTaxable: calc.subtotalTaxable,
      totalTax: calc.totalTax,
      totalCgst: calc.totalCgst,
      totalSgst: calc.totalSgst,
      billDiscount: calc.billDiscountAmount,
      roundOffAmount: calc.roundOffAmount,
      grandTotal,
      amountReceived: effectiveReceived,
      balanceDue,
      changeDue,
      itemCount: cartItems.length,
      totalUnits,
    };
  },

  completePOSCheckout: async (options) => {
    const {
      cartItems,
      selectedCustomerId,
      customerName,
      customerPhone,
      storeId,
      salesmanId,
      paymentModeId,
      billDiscountPercent,
      billDiscountAmount,
      notes,
      getTotals,
    } = get();
    if (cartItems.length === 0) return null;

    set({ isProcessing: true, error: null });
    const totals = getTotals();

    const payload: CreateSalesTransactionInput = {
      txn_type: TXN_TYPE_SALE_INVOICE,
      txn_sub_type: TXN_SUB_TYPE_POS,
      store_id: storeId || 1,
      salesman_id: salesmanId || null,
      txn_name_id: selectedCustomerId,
      customer_name: customerName,
      customer_phone: customerPhone,
      txn_date: new Date().toISOString().split('T')[0],
      txn_due_date: new Date().toISOString().split('T')[0],
      txn_payment_type_id: paymentModeId,
      amount_received: totals.amountReceived,
      bill_discount_percent: billDiscountPercent,
      bill_discount_amount: billDiscountAmount,
      txn_notes: notes.trim(),
      auto_round_off: true,
      line_items: cartItems.map((ci) => ({
        item_id: ci.item_id,
        item_name: ci.item_name,
        quantity: ci.quantity,
        priceperunit: ci.priceperunit,
        discount_percent: ci.discount_percent,
        lineitem_tax_id: ci.lineitem_tax_id || 1,
        tax_rate: ci.tax_rate,
        lineitem_tax_type: ci.lineitem_tax_type,
        cess_percent: ci.cess_percent,
        cess_per_unit: ci.cess_per_unit,
        unit_name: ci.unit_name,
        lineitem_unit_id: ci.lineitem_unit_id || 1,
        hsn_sac_code: ci.hsn_sac_code,
      })),
    };

    try {
      const res = await window.api.createSalesTransaction(payload);
      if (res.success && res.transaction) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('bgs:data-changed'));
        }
        set({
          lastCompletedTxn: res.transaction,
          isReceiptModalOpen: options?.openReceipt !== false,
          cartItems: [],
          selectedCustomerId: null,
          customerName: 'Walk-in Customer',
          customerPhone: '',
          tenderedCash: 0,
          billDiscountPercent: 0,
          billDiscountAmount: 0,
          notes: '',
          isCreditSale: false,
          customPaidAmount: null,
          isProcessing: false,
        });
        return res.transaction;
      } else {
        set({ error: res.error || 'Checkout failed', isProcessing: false });
        return null;
      }
    } catch (err: any) {
      console.error('[POSStore] completePOSCheckout error:', err);
      set({ error: err.message || 'Error processing POS transaction', isProcessing: false });
      return null;
    }
  },
}));
