import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  X,
  CreditCard,
  Printer,
  Save,
  Share2,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Calculator,
  ChevronDown,
  ArrowUpRight,
  ArrowDownLeft,
  Link as LinkIcon,
  Check,
  MessageSquare,
  Mail,
  Smartphone,
  Copy,
} from 'lucide-react';
import { useSalesStore } from '../../store/sales.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
import { useTaxStore } from '../../store/tax.store';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import {
  CreateLineItemInput,
  CreateSalesTransactionInput,
  SalesTransaction,
  TXN_TYPE_DELIVERY_CHALLAN,
  TXN_TYPE_ESTIMATE,
  TXN_TYPE_PROFORMA_INVOICE,
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_SALE_ORDER,
  TXN_TYPE_SALE_RETURN,
} from '../../types/transaction';
import { GST_STATE_MAP, Party } from '../../types/party';
import {
  calculateInvoice,
  LineItemInput,
} from '../../utils/gst-calculator';
import { Item } from '../../types/item';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';

interface SaleInvoiceFormViewProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialDocType?: number;
  editingTransaction?: SalesTransaction | null;
}

export interface FormAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
}

interface DraftSaleInvoice {
  id: string;
  tabTitle: string;
  selectedPartyId: number | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerGstin: string;
  placeOfSupply: string;
  voucherNumber: string;
  txnDate: string;
  dueDate: string;
  paymentTerms: string;
  paymentTypeId: number;
  reverseCharge: number;
  isCashSale: boolean;
  priceIncludesTax: boolean;
  lineItems: CreateLineItemInput[];
  shippingCharge: string;
  packagingCharge: string;
  billDiscountPercent: string;
  billDiscountAmount: string;
  autoRoundOff: boolean;
  amountReceived: string;
  isMarkedAsPaid: boolean;
  notes: string;
  terms: string;
  hasDescription: boolean;
  hasTerms: boolean;
  attachments?: FormAttachment[];
}

const createDefaultLine = (): CreateLineItemInput => ({
  item_name: '',
  quantity: 1,
  priceperunit: 0,
  discount_percent: 0,
  discount_amount: 0,
  tax_rate: 0,
  lineitem_tax_id: 1,
  lineitem_tax_type: 1, // 1 = Exclusive (Without Tax), 2 = Inclusive (With Tax)
  cess_percent: 0,
  cess_per_unit: 0,
  hsn_sac_code: '',
  unit_name: 'NONE',
  lineitem_unit_id: 1,
});

export const SaleInvoiceFormView: React.FC<SaleInvoiceFormViewProps> = ({
  onClose,
  onSuccess,
  initialDocType,
  editingTransaction: propEditingTxn,
}) => {
  const {
    createTransaction,
    updateTransaction,
    openPrintModal,
    paymentTypes,
    loadPaymentTypes,
    editorDocType,
    editingTransaction: storeEditingTxn,
  } = useSalesStore();

  const editingTxn = propEditingTxn ?? storeEditingTxn;

  const { parties, loadParties, openCreateModal: openPartyModal, selectedParty } = usePartyStore();
  const { items, loadItems, openCreateModal: openItemModal, selectedItem } = useItemStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();
  const { activeCompany } = useCompanyStore();
  const { setCurrentRoute } = useUIStore();

  const docType = initialDocType || editorDocType || TXN_TYPE_SALE_INVOICE;

  // Refs for keyboard navigation pipeline & auto-linking newly created items/parties
  const partyInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const itemInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const qtyInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const priceInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const pendingItemRowRef = useRef<number | null>(null);
  const pendingPartySelectRef = useRef<boolean>(false);
  const prevSelectedItemRef = useRef<Item | null>(null);
  const prevSelectedPartyRef = useRef<Party | null>(null);

  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Multi-tab draft state
  const [drafts, setDrafts] = useState<DraftSaleInvoice[]>([
    {
      id: 'draft-1',
      tabTitle: 'Sale #1',
      selectedPartyId: null,
      customerName: 'Cash Sale',
      customerPhone: '',
      customerAddress: '',
      customerGstin: '',
      placeOfSupply: activeCompany?.state || '29-Karnataka',
      voucherNumber: '',
      txnDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      paymentTerms: 'Due On Receipt',
      paymentTypeId: 1,
      reverseCharge: 0,
      isCashSale: false,
      priceIncludesTax: false,
      lineItems: [createDefaultLine(), createDefaultLine(), createDefaultLine(), createDefaultLine()],
      shippingCharge: '0',
      packagingCharge: '0',
      billDiscountPercent: '0',
      billDiscountAmount: '0',
      autoRoundOff: true,
      amountReceived: '0',
      isMarkedAsPaid: false, // Default unpaid per Point 11
      notes: '',
      terms: 'Thank you for your business!',
      hasDescription: false,
      hasTerms: false,
      attachments: [],
    },
  ]);

  const [activeDraftId, setActiveDraftId] = useState<string>('draft-1');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Dropdown states
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState(false);
  const [partySearchQuery, setPartySearchQuery] = useState('');
  const [activeItemDropdownIdx, setActiveItemDropdownIdx] = useState<number | null>(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcInput, setCalcInput] = useState('');

  // Active Draft Reference
  const activeDraft = useMemo(() => {
    return drafts.find((d) => d.id === activeDraftId) || drafts[0];
  }, [drafts, activeDraftId]);

  // Update active draft helper
  const updateActiveDraft = (updater: (prev: DraftSaleInvoice) => DraftSaleInvoice) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === activeDraftId ? updater(d) : d))
    );
  };

  // Initial load
  useEffect(() => {
    loadParties();
    loadItems();
    useItemStore.getState().setFilter({ search: '', category_id: 0, low_stock: false });
    loadTaxCodes();
    loadPaymentTypes();

    if (!editingTxn) {
      window.api.getNextVoucherNumber(docType).then((res) => {
        setDrafts((prev) =>
          prev.map((d, i) => (i === 0 && !d.voucherNumber ? { ...d, voucherNumber: res.refNumber } : d))
        );
      });

      setTimeout(() => {
        partyInputRef.current?.focus();
        setIsPartyDropdownOpen(true);
      }, 120);
    }
  }, [docType, editingTxn, loadParties, loadItems, loadTaxCodes, loadPaymentTypes]);

  // Hydrate original transaction values when editing an existing sale bill/order/estimate
  useEffect(() => {
    if (!editingTxn) return;
    const mappedLines: CreateLineItemInput[] =
      editingTxn.line_items && editingTxn.line_items.length > 0
        ? editingTxn.line_items.map((li) => ({
            item_id: li.item_id || undefined,
            item_name: li.item_name || '',
            quantity: li.quantity || 1,
            priceperunit: li.priceperunit || 0,
            discount_percent: li.discount_percent || 0,
            discount_amount: li.discount_amount || 0,
            tax_rate: li.tax_rate || 0,
            lineitem_tax_id: li.lineitem_tax_id || 1,
            lineitem_tax_type: (li.lineitem_tax_type === 2 ? 2 : 1) as 1 | 2,
            cess_percent: li.cess_percent || 0,
            cess_per_unit: li.cess_per_unit || 0,
            hsn_sac_code: li.hsn_sac_code || '',
            unit_name: li.unit_name || 'NONE',
            lineitem_unit_id: li.lineitem_unit_id || 1,
            conversion_rate: li.conversion_rate || 1,
            mrp: li.mrp || 0,
          }))
        : [createDefaultLine()];

    const isPaidFull = editingTxn.txn_balance_amount <= 0.001 && editingTxn.txn_cash_amount > 0;
    const editDraft: DraftSaleInvoice = {
      id: `edit-${editingTxn.txn_id}`,
      tabTitle: editingTxn.txn_ref_number_char || 'Edit Bill',
      selectedPartyId: editingTxn.txn_name_id || null,
      customerName: editingTxn.customer_name || 'Cash Sale',
      customerPhone: editingTxn.customer_phone || '',
      customerAddress: editingTxn.customer_address || '',
      customerGstin: editingTxn.customer_gstin || '',
      placeOfSupply: editingTxn.txn_place_of_supply || activeCompany?.state || '29-Karnataka',
      voucherNumber: editingTxn.txn_ref_number_char || '',
      txnDate: editingTxn.txn_date || new Date().toISOString().split('T')[0],
      dueDate: editingTxn.txn_due_date || editingTxn.txn_date || new Date().toISOString().split('T')[0],
      paymentTerms: 'Due On Receipt',
      paymentTypeId: editingTxn.txn_payment_type_id || 1,
      reverseCharge: editingTxn.txn_reverse_charge || 0,
      isCashSale: !editingTxn.txn_name_id,
      priceIncludesTax: false,
      lineItems: mappedLines,
      shippingCharge: '0',
      packagingCharge: '0',
      billDiscountPercent: String(editingTxn.txn_discount_percent || 0),
      billDiscountAmount: String(editingTxn.txn_discount_amount || 0),
      autoRoundOff: true,
      amountReceived: String(editingTxn.txn_cash_amount || 0),
      isMarkedAsPaid: isPaidFull,
      notes: editingTxn.txn_notes || '',
      terms: editingTxn.txn_terms || 'Thank you for your business!',
      hasDescription: Boolean(editingTxn.txn_notes),
      hasTerms: Boolean(editingTxn.txn_terms),
      attachments: [],
    };
    setDrafts([editDraft]);
    setActiveDraftId(editDraft.id);
    setIsPartyDropdownOpen(false);
  }, [editingTxn, activeCompany?.state]);

  // Read autoFocusItemsAfterParty setting (default true)
  const shouldAutoFocusItems = useMemo(() => {
    const val = localStorage.getItem('setting_autoFocusItemsAfterParty');
    return val !== '0' && val !== 'false';
  }, []);

  // Selected party object for balance display
  const selectedPartyObj = useMemo(() => {
    if (!activeDraft.selectedPartyId) return null;
    return parties.find((p) => (p.name_id || (p as any).id) === activeDraft.selectedPartyId) || null;
  }, [parties, activeDraft.selectedPartyId]);

  // Filtered parties list
  const filteredParties = useMemo(() => {
    const q = partySearchQuery.trim().toLowerCase();
    if (!q) return parties.slice(0, 30);
    return parties
      .filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          (p.phone_number && p.phone_number.includes(q)) ||
          (p.name_gstin_number && p.name_gstin_number.toLowerCase().includes(q))
      )
      .slice(0, 30);
  }, [parties, partySearchQuery]);

  // Add new draft tab
  const handleAddDraftTab = () => {
    const nextIdx = drafts.length + 1;
    const newId = `draft-${Date.now()}`;
    window.api.getNextVoucherNumber(docType).then((res) => {
      const newDraft: DraftSaleInvoice = {
        id: newId,
        tabTitle: `Sale #${nextIdx}`,
        selectedPartyId: null,
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        customerGstin: '',
        placeOfSupply: activeCompany?.state || '29-Karnataka',
        voucherNumber: res.refNumber,
        txnDate: new Date().toISOString().split('T')[0],
        dueDate: new Date().toISOString().split('T')[0],
        paymentTerms: 'Due On Receipt',
        paymentTypeId: 1,
        reverseCharge: 0,
        isCashSale: false,
        priceIncludesTax: false,
        lineItems: [createDefaultLine(), createDefaultLine(), createDefaultLine(), createDefaultLine()],
        shippingCharge: '0',
        packagingCharge: '0',
        billDiscountPercent: '0',
        billDiscountAmount: '0',
        autoRoundOff: true,
        amountReceived: '0',
        isMarkedAsPaid: false,
        notes: '',
        terms: 'Thank you for your business!',
        hasDescription: false,
        hasTerms: false,
        attachments: [],
      };
      setDrafts((prev) => [...prev, newDraft]);
      setActiveDraftId(newId);

      setTimeout(() => {
        partyInputRef.current?.focus();
        setIsPartyDropdownOpen(true);
      }, 50);
    });
  };

  // Auto-fill newly created item into the pending line item
  useEffect(() => {
    if (selectedItem && selectedItem !== prevSelectedItemRef.current) {
      prevSelectedItemRef.current = selectedItem;
      if (pendingItemRowRef.current !== null) {
        handleSelectInlineItem(pendingItemRowRef.current, selectedItem);
        pendingItemRowRef.current = null;
      }
    }
  }, [selectedItem]);

  // Auto-fill newly created party
  useEffect(() => {
    if (selectedParty && selectedParty !== prevSelectedPartyRef.current) {
      prevSelectedPartyRef.current = selectedParty;
      if (pendingPartySelectRef.current) {
        handleSelectParty(selectedParty);
        pendingPartySelectRef.current = false;
      }
    }
  }, [selectedParty]);

  // Close draft tab (if last tab, close page and return to previous route)
  const handleCloseDraftTab = (idToClose: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (drafts.length <= 1) {
      onClose();
      return;
    }

    const idx = drafts.findIndex((d) => d.id === idToClose);
    const nextDrafts = drafts.filter((d) => d.id !== idToClose);
    setDrafts(nextDrafts);
    if (activeDraftId === idToClose) {
      const nextActive = nextDrafts[Math.max(0, idx - 1)] || nextDrafts[0];
      setActiveDraftId(nextActive.id);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        updateActiveDraft((prev) => ({
          ...prev,
          attachments: [
            ...(prev.attachments || []),
            {
              id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              name: file.name,
              type: file.type || 'image',
              size: file.size,
              dataUrl,
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        updateActiveDraft((prev) => ({
          ...prev,
          attachments: [
            ...(prev.attachments || []),
            {
              id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              name: file.name,
              type: file.type || 'document',
              size: file.size,
              dataUrl,
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemoveAttachment = (attId: string) => {
    updateActiveDraft((prev) => ({
      ...prev,
      attachments: (prev.attachments || []).filter((a) => a.id !== attId),
    }));
  };

  // Party selection handler with auto-focus pipeline (Step 4 / Point B)
  const handleSelectParty = (party: Party | null) => {
    if (!party) {
      updateActiveDraft((prev) => ({
        ...prev,
        selectedPartyId: null,
        customerName: 'Cash Sale',
        customerPhone: '',
        customerAddress: '',
        customerGstin: '',
        tabTitle: 'Cash Sale',
      }));
      setPartySearchQuery('');
      setIsPartyDropdownOpen(false);
      return;
    }

    const partyId = party.name_id || (party as any).id;
    updateActiveDraft((prev) => ({
      ...prev,
      selectedPartyId: partyId,
      customerName: party.full_name,
      customerPhone: party.phone_number || '',
      customerAddress: party.address || '',
      customerGstin: party.name_gstin_number || '',
      placeOfSupply: party.name_state || prev.placeOfSupply,
      tabTitle: party.full_name.length > 14 ? `${party.full_name.slice(0, 12)}...` : party.full_name,
    }));
    setPartySearchQuery(party.full_name);
    setIsPartyDropdownOpen(false);

    // Auto-focus flow based on setting
    setTimeout(() => {
      if (shouldAutoFocusItems) {
        // Jump directly to Item 0
        itemInputRefs.current[0]?.focus();
        setActiveItemDropdownIdx(0);
      } else {
        // Fallback to phone number
        phoneInputRef.current?.focus();
      }
    }, 50);
  };

  // Inline item selection with auto-focus pipeline (Step 4 / Point C)
  const handleSelectInlineItem = (idx: number, item: Item) => {
    const taxObj = taxCodes.find((t) => t.tax_code_id === (item.item_tax_id || 1));
    const rate = taxObj ? taxObj.tax_rate : 0;

    updateActiveDraft((prev) => {
      const updated = [...prev.lineItems];
      updated[idx] = {
        ...updated[idx],
        item_name: item.item_name,
        item_id: item.item_id || item.id,
        hsn_sac_code: item.item_hsn_sac_code || '',
        priceperunit: item.item_sale_unit_price || item.item_mrp || 0,
        tax_rate: rate,
        lineitem_tax_id: item.item_tax_id || 1,
        lineitem_tax_type: prev.priceIncludesTax ? 2 : 1,
        unit_name: item.base_unit_name || 'NONE',
      };

      // Auto ensure blank row below if selecting into last row
      if (idx === updated.length - 1) {
        updated.push(createDefaultLine());
      }

      return { ...prev, lineItems: updated };
    });

    setActiveItemDropdownIdx(null);

    // Auto-focus QTY input and select text
    setTimeout(() => {
      const qtyInput = qtyInputRefs.current[idx];
      if (qtyInput) {
        qtyInput.focus();
        qtyInput.select();
      }
    }, 50);
  };

  // Open create new item modal pre-filled with typed name
  const handlePromptCreateNewItem = (idx: number, name: string) => {
    setActiveItemDropdownIdx(null);
    pendingItemRowRef.current = idx;
    openItemModal({ item_name: name });
  };

  // Keyboard navigation on ITEM (Enter -> select matching or prompt new item)
  const handleItemKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const currentName = activeDraft.lineItems[idx]?.item_name?.trim() || '';
      if (!currentName) {
        qtyInputRefs.current[idx]?.focus();
        qtyInputRefs.current[idx]?.select();
        return;
      }

      // Check for exact item match
      const exact = items.find((it) => it.item_name.toLowerCase() === currentName.toLowerCase());
      if (exact) {
        handleSelectInlineItem(idx, exact);
        return;
      }

      // Check for partial item match
      const matching = items.filter(
        (it) =>
          it.item_name.toLowerCase().includes(currentName.toLowerCase()) ||
          (it.item_code && it.item_code.toLowerCase().includes(currentName.toLowerCase()))
      );
      if (matching.length > 0) {
        handleSelectInlineItem(idx, matching[0]);
        return;
      }

      // Item not in catalog -> Prompt to create new item
      handlePromptCreateNewItem(idx, currentName);
    } else if (e.key === 'Escape') {
      setActiveItemDropdownIdx(null);
    }
  };

  // Share builders and handlers
  const buildShareSummary = () => {
    const compName = activeCompany?.name || 'Our Company';
    const lines = activeDraft.lineItems
      .filter((l) => l.item_name)
      .map((l) => `• ${l.item_name} x ${l.quantity} = ₹${((l.priceperunit || 0) * (l.quantity || 1)).toFixed(2)}`)
      .join('\n');

    return `*INVOICE: ${activeDraft.voucherNumber || 'Draft'}*
From: ${compName}
Date: ${activeDraft.txnDate}
Customer: ${activeDraft.customerName}
${lines ? `\nItems:\n${lines}\n` : ''}
Total Amount: ₹${calculationResult.finalTotal.toFixed(2)}
Balance Due: ₹${calculationResult.balanceDue.toFixed(2)}

Thank you for your business!`;
  };

  const handleShareWhatsApp = () => {
    setShowShareMenu(false);
    const msg = buildShareSummary();
    const cleanPhone = (activeDraft.customerPhone || '').replace(/[^0-9]/g, '');
    let url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (cleanPhone.length >= 10) {
      const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
    }
    window.open(url, '_blank');
  };

  const handleShareEmail = () => {
    setShowShareMenu(false);
    const compName = activeCompany?.name || 'Company';
    const subject = `Invoice ${activeDraft.voucherNumber || ''} from ${compName}`;
    const body = buildShareSummary();
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank');
  };

  const handleShareSMS = () => {
    setShowShareMenu(false);
    const msg = buildShareSummary();
    const cleanPhone = (activeDraft.customerPhone || '').replace(/[^0-9]/g, '');
    const url = cleanPhone ? `sms:${cleanPhone}?body=${encodeURIComponent(msg)}` : `sms:?body=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const handleCopySummary = () => {
    const msg = buildShareSummary();
    navigator.clipboard.writeText(msg);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  // Keyboard navigation on QTY (Enter -> Price)
  const handleQtyKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const priceInput = priceInputRefs.current[idx];
      if (priceInput) {
        priceInput.focus();
        priceInput.select();
      }
    }
  };

  // Keyboard navigation on Price (Enter -> Next Row Item)
  const handlePriceKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextIdx = idx + 1;
      updateActiveDraft((prev) => {
        if (nextIdx >= prev.lineItems.length) {
          return { ...prev, lineItems: [...prev.lineItems, createDefaultLine()] };
        }
        return prev;
      });

      setTimeout(() => {
        const nextItemInput = itemInputRefs.current[nextIdx];
        if (nextItemInput) {
          nextItemInput.focus();
          setActiveItemDropdownIdx(nextIdx);
        }
      }, 50);
    }
  };

  const companyState = activeCompany?.state || '29-Karnataka';
  const isInterState =
    companyState.substring(0, 2).toUpperCase() !== activeDraft.placeOfSupply.substring(0, 2).toUpperCase();

  // Dynamic GST calculations
  const calculationResult = useMemo(() => {
    const additionalCharges = [];
    const numShipping = parseFloat(activeDraft.shippingCharge) || 0;
    const numPackaging = parseFloat(activeDraft.packagingCharge) || 0;
    if (numShipping > 0) {
      additionalCharges.push({ name: 'Shipping / Freight', baseAmount: numShipping, taxRatePercent: 0 });
    }
    if (numPackaging > 0) {
      additionalCharges.push({ name: 'Packaging & Handling', baseAmount: numPackaging, taxRatePercent: 0 });
    }

    const calcLines: LineItemInput[] = activeDraft.lineItems.map((li) => ({
      quantity: li.quantity,
      pricePerUnit: li.priceperunit,
      discountPercent: li.discount_percent,
      discountAmount: li.discount_amount,
      taxRatePercent: li.tax_rate || 0,
      taxType: activeDraft.priceIncludesTax ? 2 : 1,
      cessPercent: li.cess_percent,
      cessPerUnit: li.cess_per_unit,
      isInterState,
    }));

    const result = calculateInvoice({
      lineItems: calcLines,
      additionalCharges,
      billDiscountPercent: parseFloat(activeDraft.billDiscountPercent) || 0,
      billDiscountAmount: parseFloat(activeDraft.billDiscountAmount) || 0,
      autoRoundOff: activeDraft.autoRoundOff,
      amountReceived: activeDraft.isMarkedAsPaid ? 0 : parseFloat(activeDraft.amountReceived) || 0,
      isInterState,
    });

    if (activeDraft.isMarkedAsPaid) {
      result.amountReceived = result.finalTotal;
      result.balanceDue = 0;
    }

    return result;
  }, [
    activeDraft.lineItems,
    activeDraft.shippingCharge,
    activeDraft.packagingCharge,
    activeDraft.billDiscountPercent,
    activeDraft.billDiscountAmount,
    activeDraft.autoRoundOff,
    activeDraft.amountReceived,
    activeDraft.isMarkedAsPaid,
    activeDraft.priceIncludesTax,
    isInterState,
  ]);

  const handleUpdateLine = (index: number, field: keyof CreateLineItemInput, value: any) => {
    const updated = [...activeDraft.lineItems];
    updated[index] = { ...updated[index], [field]: value };
    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleAddLine = () => {
    updateActiveDraft((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, createDefaultLine()],
    }));
  };

  const handleRemoveLine = (index: number) => {
    if (activeDraft.lineItems.length <= 1) return;
    const updated = activeDraft.lineItems.filter((_, i) => i !== index);
    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleSubmit = async (andPrint = false) => {
    setFormError(null);

    const validLines = activeDraft.lineItems.filter(
      (li) => li.item_name.trim().length > 0 && li.quantity > 0
    );
    if (validLines.length === 0) {
      setFormError('Please enter at least one line item with valid description.');
      return;
    }

    setIsSubmitting(true);

    const payload: CreateSalesTransactionInput = {
      txn_type: editingTxn ? editingTxn.txn_type : docType,
      txn_sub_type: 1,
      txn_ref_number_char: activeDraft.voucherNumber || undefined,
      txn_name_id: activeDraft.selectedPartyId,
      customer_name: activeDraft.customerName || 'Cash Sale',
      customer_phone: activeDraft.customerPhone,
      customer_address: activeDraft.customerAddress,
      customer_gstin: activeDraft.customerGstin,
      customer_state: activeDraft.placeOfSupply,
      txn_date: activeDraft.txnDate,
      txn_due_date: activeDraft.dueDate,
      txn_place_of_supply: activeDraft.placeOfSupply,
      txn_reverse_charge: activeDraft.reverseCharge,
      txn_payment_type_id: activeDraft.paymentTypeId,
      amount_received: activeDraft.isMarkedAsPaid
        ? calculationResult.finalTotal
        : parseFloat(activeDraft.amountReceived) || 0,
      bill_discount_percent: parseFloat(activeDraft.billDiscountPercent) || 0,
      bill_discount_amount: parseFloat(activeDraft.billDiscountAmount) || 0,
      auto_round_off: activeDraft.autoRoundOff,
      additional_charges: [],
      txn_notes: activeDraft.notes,
      txn_terms: activeDraft.terms,
      line_items: validLines,
    };

    const savedTxn = editingTxn
      ? await updateTransaction(editingTxn.txn_id, payload)
      : await createTransaction(payload);
    setIsSubmitting(false);

    if (savedTxn) {
      if (andPrint) {
        openPrintModal(savedTxn);
      }
      if (onSuccess) onSuccess();
      onClose();
    } else {
      setFormError(useSalesStore.getState().error || 'Failed to save transaction.');
    }
  };

  // Quantities and amounts for Total row
  const totalQty = useMemo(() => {
    return activeDraft.lineItems.reduce((acc, li) => acc + (Number(li.quantity) || 0), 0);
  }, [activeDraft.lineItems]);

  const totalDiscount = useMemo(() => {
    return calculationResult.lines.reduce((acc, l) => acc + (l.discountAmount || 0), 0);
  }, [calculationResult.lines]);

  const totalTax = useMemo(() => {
    return calculationResult.totalTax;
  }, [calculationResult.totalTax]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-100/95 dark:bg-slate-950 flex flex-col overflow-y-auto select-none">
      {/* Top Draft Tab Bar matching Vyapar Screenshot a23e15a2.png */}
      <div className="h-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-3 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {drafts.map((draft) => {
            const isActive = draft.id === activeDraftId;
            return (
              <div
                key={draft.id}
                onClick={() => setActiveDraftId(draft.id)}
                className={`flex items-center gap-2 px-3 py-1 rounded-t border-t-2 text-xs font-semibold cursor-pointer transition-all ${isActive
                  ? 'border-blue-600 bg-slate-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
              >
                <span>{draft.tabTitle || 'Cash Sale'}</span>
                <button
                  type="button"
                  onClick={(e) => handleCloseDraftTab(draft.id, e)}
                  className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-rose-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddDraftTab}
            title="Add Draft Tab"
            className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 ml-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>

        {/* Right tools: Calculator, Close */}
        <div className="flex items-center gap-3 text-slate-500">
          <button
            type="button"
            onClick={() => setShowCalculator((prev) => !prev)}
            title="Calculator"
            className="p-1 hover:text-slate-800 dark:hover:text-white transition-colors"
          >
            <Calculator className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Form"
            className="p-1 hover:text-rose-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Workspace Canvas */}
      <div className="flex-1 max-w-[1500px] w-full mx-auto p-4 space-y-3 pb-16">
        {formError && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Header Row: Title & Credit/Cash Toggle */}
        <div className="flex items-center gap-6">
          <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Sale</h1>

          {/* Credit / Cash Toggle Switch */}
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className={!activeDraft.isCashSale ? 'text-blue-600 font-bold' : 'text-slate-500'}>
              Credit
            </span>
            <button
              type="button"
              onClick={() => {
                const nextCash = !activeDraft.isCashSale;
                updateActiveDraft((prev) => ({
                  ...prev,
                  isCashSale: nextCash,
                  isMarkedAsPaid: nextCash,
                  customerName: nextCash && !prev.selectedPartyId ? 'Cash Sale' : prev.customerName,
                }));
              }}
              className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out relative ${activeDraft.isCashSale ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform duration-200 ease-in-out ${activeDraft.isCashSale ? 'translate-x-4' : 'translate-x-0'
                  }`}
              />
            </button>
            <span className={activeDraft.isCashSale ? 'text-blue-600 font-bold' : 'text-slate-500'}>
              Cash
            </span>
          </div>
        </div>

        {/* Two-Column Metadata Form */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left Column: Customer & Phone & Balance (md:col-span-6) */}
          <div className="md:col-span-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              {/* Customer Searchable Input Box with Floating Dropdown */}
              <div className="flex-1 relative">
                <div
                  onClick={() => {
                    setIsPartyDropdownOpen(true);
                    partyInputRef.current?.focus();
                  }}
                  className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded px-2.5 pt-1 pb-1.5 focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600 transition-all cursor-text"
                >
                  <label className="text-[10px] font-semibold text-slate-500 block uppercase">
                    Customer <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center justify-between">
                    <input
                      ref={partyInputRef}
                      type="text"
                      value={partySearchQuery || activeDraft.customerName}
                      onChange={(e) => {
                        setPartySearchQuery(e.target.value);
                        updateActiveDraft((prev) => ({ ...prev, customerName: e.target.value }));
                        setIsPartyDropdownOpen(true);
                      }}
                      onFocus={() => setIsPartyDropdownOpen(true)}
                      placeholder="Cash Sale"
                      className="w-full bg-transparent text-xs text-slate-800 dark:text-white font-medium outline-none"
                    />
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                  </div>
                </div>

                {/* Floating Party Dropdown matching Vyapar screenshot d605d1f0.png */}
                {isPartyDropdownOpen && (
                  <div
                    className="absolute left-0 top-full mt-1 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xl z-50 overflow-hidden text-xs divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in duration-100"
                    onMouseDown={(e) => e.preventDefault()}
                  >
                    {/* Header: + Add Party link & Party Balance */}
                    <div className="p-2 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPartyDropdownOpen(false);
                          pendingPartySelectRef.current = true;
                          openPartyModal();
                        }}
                        className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1 text-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Add Party</span>
                      </button>
                      <span className="text-slate-500 text-[11px]">Party Balance</span>
                    </div>

                    {/* Party Items List */}
                    <div className="max-h-56 overflow-y-auto">
                      {/* Cash Sale Option */}
                      <div
                        onClick={() => handleSelectParty(null)}
                        className="p-2.5 hover:bg-slate-200/90 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer flex items-center justify-between transition-colors border-b border-slate-100 dark:border-slate-800/60"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-white">Cash Sale</div>
                          <div className="text-[10px] text-slate-400">Walk-in Customer</div>
                        </div>
                        <div className="font-mono text-slate-500">0</div>
                      </div>

                      {filteredParties.map((party) => {
                        const bal = party.amount || 0;
                        const isPayable = bal < 0;
                        return (
                          <div
                            key={party.name_id || (party as any).id}
                            onClick={() => handleSelectParty(party)}
                            className="p-2.5 hover:bg-slate-200/90 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer flex items-center justify-between transition-colors border-b border-slate-100 dark:border-slate-800/60"
                          >
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-white">
                                {party.full_name}
                              </div>
                              {party.phone_number && (
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {party.phone_number}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 font-mono font-semibold">
                              <span
                                className={
                                  bal === 0
                                    ? 'text-slate-500'
                                    : isPayable
                                      ? 'text-rose-500'
                                      : 'text-emerald-600'
                                }
                              >
                                {Math.abs(bal)}
                              </span>
                              {bal !== 0 && (
                                isPayable ? (
                                  <ArrowUpRight className="w-3 h-3 text-rose-500" />
                                ) : (
                                  <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                                )
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Party Current Balance Display */}
                {selectedPartyObj && (
                  <div className="text-[11px] font-mono mt-0.5 flex items-center gap-1.5">
                    <span className="font-semibold text-slate-500">Party Balance:</span>
                    <span
                      className={
                        (selectedPartyObj.amount || 0) < 0
                          ? 'text-rose-600 font-bold flex items-center gap-0.5'
                          : (selectedPartyObj.amount || 0) > 0
                            ? 'text-emerald-600 font-bold flex items-center gap-0.5'
                            : 'text-slate-500 font-bold'
                      }
                    >
                      {(selectedPartyObj.amount || 0) > 0 && <ArrowDownLeft className="w-3 h-3 text-emerald-600 inline" />}
                      {(selectedPartyObj.amount || 0) < 0 && <ArrowUpRight className="w-3 h-3 text-rose-600 inline" />}
                      ₹{Math.abs(selectedPartyObj.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      {(selectedPartyObj.amount || 0) < 0 ? ' (Payable)' : (selectedPartyObj.amount || 0) > 0 ? ' (Receivable)' : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Phone No Box */}
              <div className="w-44 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded px-2.5 pt-1 pb-1.5 focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600 transition-all">
                <label className="text-[10px] font-semibold text-slate-500 block uppercase">Phone No.</label>
                <input
                  ref={phoneInputRef}
                  type="text"
                  value={activeDraft.customerPhone}
                  onChange={(e) => updateActiveDraft((prev) => ({ ...prev, customerPhone: e.target.value }))}
                  placeholder="Phone No."
                  className="w-full bg-transparent text-xs text-slate-800 dark:text-white font-mono outline-none"
                />
              </div>
            </div>

            {/* Address expansion */}
            {activeDraft.customerAddress && (
              <div className="text-[11px] text-slate-500 font-mono px-1">
                {activeDraft.customerAddress}
              </div>
            )}
          </div>

          {/* Right Column: Invoice Number, Dates, State of supply (md:col-span-6) */}
          <div className="md:col-span-6 flex flex-col gap-1.5 text-xs text-slate-700 dark:text-slate-300">
            {/* Invoice Number */}
            <div className="flex items-center justify-end gap-3">
              <span className="text-slate-500 text-[11px] font-medium">Invoice Number</span>
              <input
                type="text"
                value={activeDraft.voucherNumber}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, voucherNumber: e.target.value }))}
                className="w-44 border-b border-slate-300 dark:border-slate-700 bg-transparent px-2 py-0.5 font-mono font-bold text-slate-900 dark:text-white text-right outline-none focus:border-blue-600"
              />
            </div>

            {/* Invoice Date */}
            <div className="flex items-center justify-end gap-3">
              <span className="text-slate-500 text-[11px] font-medium">Invoice Date</span>
              <CalendarDatePicker
                value={activeDraft.txnDate}
                onChange={(d) => updateActiveDraft((prev) => ({ ...prev, txnDate: d }))}
                variant="underline"
                align="right"
                title="Select Invoice Date"
              />
            </div>

            {/* Payment Terms */}
            <div className="flex items-center justify-end gap-3">
              <span className="text-slate-500 text-[11px] font-medium">Payment Terms</span>
              <select
                value={activeDraft.paymentTerms}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, paymentTerms: e.target.value }))}
                className="w-44 border-b border-slate-300 dark:border-slate-700 bg-transparent px-2 py-0.5 text-xs text-slate-800 dark:text-white outline-none"
              >
                <option value="Due On Receipt">Due On Receipt</option>
                <option value="Net 7">Net 7</option>
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
              </select>
            </div>

            {/* Due Date */}
            <div className="flex items-center justify-end gap-3">
              <span className="text-slate-500 text-[11px] font-medium">Due Date</span>
              <CalendarDatePicker
                value={activeDraft.dueDate}
                onChange={(d) => updateActiveDraft((prev) => ({ ...prev, dueDate: d }))}
                variant="underline"
                align="right"
                title="Select Due Date"
              />
            </div>

            {/* State of supply */}
            <div className="flex items-center justify-end gap-3">
              <span className="text-slate-500 text-[11px] font-medium">State of supply</span>
              <select
                value={activeDraft.placeOfSupply}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, placeOfSupply: e.target.value }))}
                className="w-44 border-b border-slate-300 dark:border-slate-700 bg-transparent px-2 py-0.5 text-xs text-slate-800 dark:text-white outline-none"
              >
                {Object.entries(GST_STATE_MAP).map(([code, name]) => (
                  <option key={code} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Minimal Spreadsheet Line Items Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xs overflow-visible min-h-[380px] flex flex-col justify-between">
          <div className="overflow-visible">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-700 text-[11px]">
                <tr>
                  <th className="py-2.5 px-2 w-8 text-center border-r border-slate-200 dark:border-slate-700">#</th>
                  <th className="py-2.5 px-3 min-w-[200px] border-r border-slate-200 dark:border-slate-700">ITEM</th>
                  <th className="py-2.5 px-2 w-20 text-center border-r border-slate-200 dark:border-slate-700">QTY</th>
                  <th className="py-2.5 px-2 w-24 text-center border-r border-slate-200 dark:border-slate-700">UNIT</th>
                  <th className="py-2.5 px-2 w-36 text-right border-r border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                      <span>PRICE/UNIT</span>
                      <select
                        value={activeDraft.priceIncludesTax ? 'with' : 'without'}
                        onChange={(e) =>
                          updateActiveDraft((prev) => ({
                            ...prev,
                            priceIncludesTax: e.target.value === 'with',
                          }))
                        }
                        className="bg-transparent text-[9px] font-normal text-slate-500 outline-none cursor-pointer"
                      >
                        <option value="without">Without Tax</option>
                        <option value="with">With Tax</option>
                      </select>
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-32 text-center border-r border-slate-200 dark:border-slate-700" colSpan={2}>
                    <div>DISCOUNT</div>
                    <div className="flex justify-around text-[9px] text-slate-400 border-t border-slate-200 dark:border-slate-700 pt-0.5">
                      <span>%</span>
                      <span>AMOUNT</span>
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-36 text-center border-r border-slate-200 dark:border-slate-700" colSpan={2}>
                    <div>TAX</div>
                    <div className="flex justify-around text-[9px] text-slate-400 border-t border-slate-200 dark:border-slate-700 pt-0.5">
                      <span>%</span>
                      <span>AMOUNT</span>
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-28 text-right">AMOUNT</th>
                  <th className="py-2.5 px-1 w-8 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeDraft.lineItems.map((li, idx) => {
                  const computed = calculationResult.lines[idx];

                  return (
                    <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      {/* Row # */}
                      <td className="py-2.5 px-2 text-center text-slate-400 font-mono text-[11px] border-r border-slate-200 dark:border-slate-800">
                        {idx + 1}
                      </td>

                      {/* ITEM Input with Floating Auto-Complete */}
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 relative">
                        <input
                          ref={(el) => {
                            itemInputRefs.current[idx] = el;
                          }}
                          type="text"
                          value={li.item_name}
                          onFocus={() => setActiveItemDropdownIdx(idx)}
                          onChange={(e) => {
                            handleUpdateLine(idx, 'item_name', e.target.value);
                            setActiveItemDropdownIdx(idx);
                          }}
                          onKeyDown={(e) => handleItemKeyDown(idx, e)}
                          onBlur={() => setTimeout(() => setActiveItemDropdownIdx(null), 250)}
                          placeholder="Type item..."
                          className="w-full bg-transparent px-1 py-1 text-xs text-slate-800 dark:text-white outline-none focus:bg-blue-50/40 dark:focus:bg-blue-950/30 rounded"
                        />

                        {/* Full-Width Horizontally Expanded Inline Item Dropdown */}
                        {activeItemDropdownIdx === idx && (
                          <div
                            className="absolute left-0 top-full mt-1 w-[760px] min-w-[700px] max-w-[85vw] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xl rounded-xl z-[60] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in duration-100"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            {/* Prompt to create new item if typed name not in catalog */}
                            {li.item_name &&
                              !items.some(
                                (it) => it.item_name.toLowerCase() === li.item_name.trim().toLowerCase()
                              ) && (
                                <div
                                  onClick={() => handlePromptCreateNewItem(idx, li.item_name)}
                                  className="p-2.5 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer flex items-center justify-between text-blue-700 dark:text-blue-300 font-semibold border-b border-blue-200 dark:border-blue-800 transition-colors"
                                >
                                  <div className="flex items-center gap-2">
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                    <span>Create new item "{li.item_name}"</span>
                                  </div>
                                  <span className="text-[10px] bg-blue-200 dark:bg-blue-800/80 px-2 py-0.5 rounded text-blue-900 dark:text-blue-100 font-mono">
                                    Press Enter ↵
                                  </span>
                                </div>
                              )}

                            <div className="grid grid-cols-12 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                              <div className="col-span-4">ITEM NAME & CODE</div>
                              <div className="col-span-2">CATEGORY</div>
                              <div className="col-span-2 text-right">SALE PRICE / MRP</div>
                              <div className="col-span-2 text-right">PURCHASE COST</div>
                              <div className="col-span-2 text-right">STOCK QTY</div>
                            </div>

                            <div className="max-h-64 overflow-y-auto">
                              {items
                                .filter(
                                  (it) =>
                                    !li.item_name ||
                                    it.item_name.toLowerCase().includes(li.item_name.toLowerCase()) ||
                                    (it.item_code &&
                                      it.item_code.toLowerCase().includes(li.item_name.toLowerCase()))
                                )
                                .slice(0, 30)
                                .map((item) => {
                                  const stock = item.item_stock_quantity || 0;
                                  return (
                                    <div
                                      key={item.item_id || item.id}
                                      onClick={() => handleSelectInlineItem(idx, item)}
                                      className="grid grid-cols-12 px-3 py-2 hover:bg-slate-200/90 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer items-center text-xs transition-colors border-b border-slate-100 dark:border-slate-800/60"
                                    >
                                      <div className="col-span-4 font-semibold text-slate-800 dark:text-white truncate pr-2">
                                        <div className="truncate">{item.item_name}</div>
                                        {item.item_code && (
                                          <div className="text-[10px] text-slate-400 font-mono font-normal">
                                            #{item.item_code}
                                          </div>
                                        )}
                                      </div>
                                      <div className="col-span-2 text-[11px] text-slate-500 truncate">
                                        {item.category_name || 'General'}
                                      </div>
                                      <div className="col-span-2 text-right font-mono text-slate-700 dark:text-slate-300 font-semibold">
                                        <div>₹{Number(item.item_sale_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                        {item.item_mrp ? (
                                          <div className="text-[9px] text-slate-400 font-normal">
                                            MRP ₹{item.item_mrp}
                                          </div>
                                        ) : null}
                                      </div>
                                      <div className="col-span-2 text-right font-mono text-slate-500">
                                        ₹{Number(item.item_purchase_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </div>
                                      <div
                                        className={`col-span-2 text-right font-mono font-bold ${stock > 0 ? 'text-emerald-600' : 'text-rose-500'
                                          }`}
                                      >
                                        {stock} {item.base_unit_name || ''}
                                      </div>
                                    </div>
                                  );
                                })}
                              {items.length === 0 && (
                                <div className="p-4 text-center text-slate-400 text-xs">
                                  No items in company catalog. Type any name to create!
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* QTY */}
                      <td className="py-1.5 px-2 border-r border-slate-200 dark:border-slate-800">
                        <input
                          ref={(el) => {
                            qtyInputRefs.current[idx] = el;
                          }}
                          type="number"
                          step="any"
                          min="0"
                          value={li.quantity}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'quantity', parseFloat(e.target.value) || 0)
                          }
                          onKeyDown={(e) => handleQtyKeyDown(idx, e)}
                          className="w-full bg-transparent px-1 py-0.5 text-xs text-right font-mono font-bold text-slate-800 dark:text-white outline-none focus:bg-blue-50/40 rounded"
                        />
                      </td>

                      {/* UNIT */}
                      <td className="py-1.5 px-1 border-r border-slate-200 dark:border-slate-800">
                        <select
                          value={li.unit_name || 'NONE'}
                          onChange={(e) => handleUpdateLine(idx, 'unit_name', e.target.value)}
                          className="w-full bg-transparent px-1 py-0.5 text-xs text-slate-700 dark:text-slate-300 outline-none"
                        >
                          <option value="NONE">NONE</option>
                          <option value="PCS">PCS</option>
                          <option value="BOX">BOX</option>
                          <option value="KGS">KGS</option>
                          <option value="LTR">LTR</option>
                          <option value="MTR">MTR</option>
                        </select>
                      </td>

                      {/* PRICE/UNIT */}
                      <td className="py-1.5 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                        <input
                          ref={(el) => {
                            priceInputRefs.current[idx] = el;
                          }}
                          type="number"
                          step="any"
                          min="0"
                          value={li.priceperunit}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'priceperunit', parseFloat(e.target.value) || 0)
                          }
                          onKeyDown={(e) => handlePriceKeyDown(idx, e)}
                          className="w-full bg-transparent px-1 py-0.5 text-xs text-right font-mono text-slate-800 dark:text-white outline-none focus:bg-blue-50/40 rounded"
                        />
                      </td>

                      {/* DISCOUNT % */}
                      <td className="py-1.5 px-1 border-r border-slate-200 dark:border-slate-800 w-16">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max="100"
                          value={li.discount_percent || 0}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'discount_percent', parseFloat(e.target.value) || 0)
                          }
                          className="w-full bg-transparent px-1 py-0.5 text-xs text-right font-mono text-slate-700 dark:text-slate-300 outline-none"
                        />
                      </td>

                      {/* DISCOUNT AMOUNT */}
                      <td className="py-1.5 px-1 border-r border-slate-200 dark:border-slate-800 w-16 text-right font-mono text-slate-500">
                        {(computed?.discountAmount || 0).toFixed(2)}
                      </td>

                      {/* TAX % (Dropdown) */}
                      <td className="py-1.5 px-1 border-r border-slate-200 dark:border-slate-800 w-24">
                        <select
                          value={li.tax_rate || 0}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'tax_rate', parseFloat(e.target.value) || 0)
                          }
                          className="w-full bg-transparent px-1 py-0.5 text-[11px] text-slate-700 dark:text-slate-300 outline-none"
                        >
                          <option value={0}>NONE</option>
                          <option value={0.1}>GST@0.1%</option>
                          <option value={0.25}>GST@0.25%</option>
                          <option value={1.5}>GST@1.5%</option>
                          <option value={3}>GST@3%</option>
                          <option value={5}>GST@5%</option>
                          <option value={12}>GST@12%</option>
                          <option value={18}>GST@18%</option>
                          <option value={28}>GST@28%</option>
                        </select>
                      </td>

                      {/* TAX AMOUNT */}
                      <td className="py-1.5 px-1 border-r border-slate-200 dark:border-slate-800 w-16 text-right font-mono text-slate-500">
                        {(computed?.taxAmount || 0).toFixed(2)}
                      </td>

                      {/* AMOUNT */}
                      <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {(computed?.lineTotal || 0).toFixed(2)}
                      </td>

                      {/* Action */}
                      <td className="py-1.5 px-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          disabled={activeDraft.lineItems.length <= 1}
                          className="text-slate-400 hover:text-rose-500 disabled:opacity-20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Under Table: ADD ROW Button & TOTAL Summary Row */}
          <div className="p-2 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <button
              type="button"
              onClick={handleAddLine}
              className="px-3 py-1 border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950 font-bold rounded text-xs transition-colors shadow-xs"
            >
              ADD ROW
            </button>

            {/* TOTAL Row summary */}
            <div className="flex items-center gap-8 font-mono text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200 uppercase">TOTAL</span>
              <span className="text-slate-700 dark:text-slate-300 font-bold">Qty: {totalQty}</span>
              <span className="text-slate-500">Disc: ₹{totalDiscount.toFixed(2)}</span>
              <span className="text-slate-500">Tax: ₹{totalTax.toFixed(2)}</span>
              <span className="font-bold text-sm text-blue-600 dark:text-blue-400">
                ₹{calculationResult.finalTotal.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Section: Notes & Summary Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-2">
          {/* Left Column: Terms, Payment Type, Description, Image, Document */}
          <div className="md:col-span-7 flex flex-col gap-2">
            {/* Terms & Conditions Toggle / Box */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
              {!activeDraft.hasTerms ? (
                <button
                  type="button"
                  onClick={() => updateActiveDraft((prev) => ({ ...prev, hasTerms: true }))}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 font-medium"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>ADD TERMS & CONDITIONS</span>
                </button>
              ) : (
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[11px] font-semibold text-slate-600">
                    <span>Terms & Conditions</span>
                    <button
                      type="button"
                      onClick={() => updateActiveDraft((prev) => ({ ...prev, hasTerms: false }))}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={activeDraft.terms}
                    onChange={(e) => updateActiveDraft((prev) => ({ ...prev, terms: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1.5 text-xs outline-none"
                  />
                </div>
              )}
            </div>

            {/* Payment Type Selection */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Payment Type</span>
                <select
                  value={activeDraft.paymentTypeId}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({ ...prev, paymentTypeId: Number(e.target.value) }))
                  }
                  className="border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs bg-transparent outline-none font-medium"
                >
                  {paymentTypes.map((pt) => (
                    <option key={pt.payment_type_id} value={pt.payment_type_id}>
                      {pt.payment_type_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Hidden File Inputs for Image & Document Attachments */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="hidden"
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,image/*"
              multiple
              onChange={handleDocUpload}
              className="hidden"
            />

            {/* Extra Attachment Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateActiveDraft((prev) => ({ ...prev, hasDescription: !prev.hasDescription }))}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-600 dark:text-slate-400 hover:text-blue-600 font-medium shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>ADD DESCRIPTION</span>
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-600 dark:text-slate-400 hover:text-blue-600 font-medium shadow-xs"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>ADD IMAGE</span>
              </button>
              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-600 dark:text-slate-400 hover:text-blue-600 font-medium shadow-xs"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>ADD DOCUMENT</span>
              </button>
            </div>

            {/* Attachment Chips Display */}
            {activeDraft.attachments && activeDraft.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {activeDraft.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  >
                    {att.type.startsWith('image') ? (
                      <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    ) : (
                      <Paperclip className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                    <span className="font-medium text-slate-800 dark:text-slate-200 max-w-[140px] truncate" title={att.name}>
                      {att.name}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ({(att.size / 1024).toFixed(0)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-rose-500 transition-colors ml-0.5"
                      title="Remove attachment"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeDraft.hasDescription && (
              <textarea
                rows={2}
                value={activeDraft.notes}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Add invoice description..."
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2 text-xs outline-none"
              />
            )}
          </div>

          {/* Right Column: Round Off, Total, Received, Balance */}
          <div className="md:col-span-5 flex flex-col gap-2 font-mono text-xs">
            {/* Round Off & Total */}
            <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
              <label className="flex items-center gap-2 cursor-pointer font-sans text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={activeDraft.autoRoundOff}
                  onChange={(e) => updateActiveDraft((prev) => ({ ...prev, autoRoundOff: e.target.checked }))}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Round Off</span>
              </label>

              <div className="flex items-center gap-3">
                <span className="text-slate-500 text-xs">
                  {calculationResult.roundOffAmount.toFixed(2)}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-sans font-bold text-slate-700 dark:text-slate-300">Total</span>
                  <input
                    type="text"
                    readOnly
                    value={calculationResult.finalTotal.toFixed(0)}
                    className="w-28 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-right font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Received Checkbox & Input */}
            <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
              <label className="flex items-center gap-2 cursor-pointer font-sans text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={activeDraft.isMarkedAsPaid}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateActiveDraft((prev) => ({
                      ...prev,
                      isMarkedAsPaid: checked,
                      amountReceived: checked ? String(calculationResult.finalTotal) : '0',
                    }));
                  }}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Received</span>
              </label>

              <input
                type="number"
                min="0"
                disabled={activeDraft.isMarkedAsPaid}
                value={activeDraft.isMarkedAsPaid ? calculationResult.finalTotal : activeDraft.amountReceived}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, amountReceived: e.target.value }))}
                className="w-28 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-right font-bold text-slate-900 dark:text-white disabled:opacity-80"
              />
            </div>

            {/* Balance */}
            <div className="flex items-center justify-between px-2 pt-1 font-sans text-sm font-bold">
              <span className="text-slate-700 dark:text-slate-300">Balance</span>
              <span
                className={`font-mono text-base ${calculationResult.balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
              >
                ₹{calculationResult.balanceDue.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Mini Calculator */}
      {showCalculator && (
        <div className="fixed bottom-16 right-8 w-60 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl p-3 z-50 text-xs font-mono space-y-2">
          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800 font-sans font-semibold">
            <span>Quick Calculator</span>
            <button onClick={() => setShowCalculator(false)} className="text-slate-400 hover:text-rose-500">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={calcInput}
            onChange={(e) => setCalcInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                try {
                  // Safe simple math evaluation
                  const sanitized = calcInput.replace(/[^0-9+\-*/.]/g, '');
                  // eslint-disable-next-line no-eval
                  const res = Function(`"use strict"; return (${sanitized})`)();
                  setCalcInput(String(res));
                } catch {
                  // invalid expression
                }
              }
            }}
            placeholder="e.g. 1500 * 1.18"
            className="w-full bg-slate-100 dark:bg-slate-800 p-1.5 rounded text-right text-sm font-bold outline-none"
          />
          <div className="grid grid-cols-4 gap-1 text-center font-bold font-sans">
            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', 'C', '0', '=', '+'].map((btn) => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === 'C') setCalcInput('');
                  else if (btn === '=') {
                    try {
                      const sanitized = calcInput.replace(/[^0-9+\-*/.]/g, '');
                      const res = Function(`"use strict"; return (${sanitized})`)();
                      setCalcInput(String(res));
                    } catch { }
                  } else {
                    setCalcInput((prev) => prev + btn);
                  }
                }}
                className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 rounded text-xs"
              >
                {btn}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Fixed Bottom Footer Bar matching Vyapar screenshots */}
      <div className="fixed bottom-0 left-0 right-0 h-12 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between z-40 shadow-lg">
        {/* Left: Link Payment button */}
        <button
          type="button"
          onClick={() => setCurrentRoute('banking')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <LinkIcon className="w-3.5 h-3.5" />
          <span>LINK PAYMENT</span>
        </button>

        {/* Right: Share & Save buttons */}
        <div className="flex items-center gap-3 relative">
          {/* Share Dropdown Menu */}
          {showShareMenu && (
            <div
              className="absolute right-24 bottom-full mb-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 p-1 text-xs divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 rounded-lg transition-colors font-medium text-left"
                >
                  <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Share via WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareEmail}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-200 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg transition-colors font-medium text-left"
                >
                  <Mail className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>Share via Email / Gmail</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareSMS}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg transition-colors font-medium text-left"
                >
                  <Smartphone className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>Share via SMS</span>
                </button>
              </div>
              <div className="p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg transition-colors font-medium text-left"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-emerald-600 font-bold">Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>Copy Invoice Summary</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowShareMenu(false);
                    handleSubmit(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg transition-colors font-medium text-left"
                >
                  <Printer className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Print / Save as PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* Direct Print Button */}
          <button
            type="button"
            onClick={() => {
              const previewTxn = {
                txn_id: 0,
                txn_ref_number_char: activeDraft.voucherNumber || 'DRAFT',
                txn_type: docType,
                customer_name: activeDraft.customerName || 'Cash Sale',
                customer_phone: activeDraft.customerPhone,
                customer_address: activeDraft.customerAddress,
                customer_gstin: activeDraft.customerGstin,
                txn_date: activeDraft.txnDate,
                txn_due_date: activeDraft.dueDate,
                txn_total_amount: calculationResult.finalTotal,
                txn_cash_amount: activeDraft.isMarkedAsPaid ? calculationResult.finalTotal : Number(activeDraft.amountReceived) || 0,
                txn_balance_amount: calculationResult.balanceDue,
                txn_round_off_amount: calculationResult.roundOffAmount,
                txn_tax_amount: calculationResult.totalTax,
                txn_cgst_amount: calculationResult.totalCgst,
                txn_sgst_amount: calculationResult.totalSgst,
                txn_igst_amount: calculationResult.totalIgst,
                txn_notes: activeDraft.notes,
                txn_terms: activeDraft.terms,
                party_balance: selectedPartyObj?.amount || 0,
                line_items: activeDraft.lineItems.map((li: any, idx: number) => {
                  const computed = calculationResult.lines[idx];
                  return {
                    lineitem_id: idx + 1,
                    item_name: li.item_name || 'Item',
                    quantity: li.quantity || 1,
                    priceperunit: li.priceperunit || 0,
                    lineitem_tax_rate: li.tax_rate || 0,
                    tax_rate: li.tax_rate || 0,
                    lineitem_tax_amount: computed?.taxAmount || 0,
                    lineitem_taxable_amount: computed?.taxableAmount || 0,
                    lineitem_cgst_amount: computed?.cgst || 0,
                    lineitem_sgst_amount: computed?.sgst || 0,
                    lineitem_igst_amount: computed?.igst || 0,
                    total_amount: computed?.lineTotal || 0,
                    unit_name: li.unit_name || 'NONE',
                    hsn_sac_code: li.hsn_sac_code || '',
                  };
                }),
              };
              openPrintModal(previewTxn as any);
            }}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Print Current Draft"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Print</span>
          </button>

          <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded text-xs font-semibold overflow-hidden">
            <button
              type="button"
              onClick={() => setShowShareMenu(!showShareMenu)}
              className="px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShareMenu(!showShareMenu)}
              className="px-1.5 py-1.5 border-l border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {/* Prominent Save & Print Button (Point 11) */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit(true)}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            title="Save Invoice & Open Print Preview"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{editingTxn ? 'Update & Print' : 'Save & Print'}</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit(false)}
            className="px-6 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold transition-colors shadow-xs disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : editingTxn ? 'Update' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};
