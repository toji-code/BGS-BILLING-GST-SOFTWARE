import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Printer,
  Calendar,
  AlertCircle,
  HelpCircle,
  Percent,
  Search,
  Check,
  Building,
  User,
  ShieldCheck,
  Warehouse,
  Boxes,
  Barcode,
  Package,
  X,
  AlertTriangle,
} from 'lucide-react';
import { usePurchaseStore } from '../../store/purchase.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
import { useInventoryStore } from '../../store/inventory.store';
import { useTaxStore } from '../../store/tax.store';
import { useCompanyStore } from '../../store/company.store';
import {
  CreatePurchaseTransactionInput,
  TXN_TYPE_PURCHASE_BILL,
  TXN_TYPE_PURCHASE_ORDER,
  TXN_TYPE_PURCHASE_RETURN,
} from '../../types/purchase';
import { CreateLineItemInput } from '../../types/transaction';
import { GST_STATE_MAP, Party } from '../../types/party';
import {
  calculateInvoice,
  calculateLineItem,
  LineItemInput,
  round2,
} from '../../utils/gst-calculator';
import { Item } from '../../types/item';
import { PartySearchSelect } from '../../components/common/PartySearchSelect';
import { ItemCatalogModal } from '../../components/common/ItemCatalogModal';

interface PurchaseFormViewProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialDocType?: number;
}

interface DraftPurchaseInvoice {
  id: string;
  tabTitle: string;
  selectedPartyId: number | null;
  supplierName: string;
  supplierPhone: string;
  supplierAddress: string;
  supplierGstin: string;
  supplierInvoiceNumber: string;
  supplierInvoiceDate: string;
  placeOfSupply: string;
  storeId: number;
  txnDate: string;
  dueDate: string;
  paymentTypeId: number;
  itcApplicable: number;
  reverseCharge: number;
  updatePurchasePrice: boolean;
  lineItems: CreateLineItemInput[];
  additionalCharges: { name: string; baseAmount: number; taxRatePercent: number }[];
  billDiscountPercent: number;
  billDiscountAmount: number;
  autoRoundOff: boolean;
  amountPaid: number;
  isMarkedAsPaid: boolean;
  notes: string;
  terms: string;
}

const createDefaultLine = (): CreateLineItemInput => ({
  item_name: '',
  quantity: 1,
  priceperunit: 0,
  discount_percent: 0,
  discount_amount: 0,
  tax_rate: 0,
  lineitem_tax_id: 1,
  lineitem_tax_type: 1,
  cess_percent: 0,
  cess_per_unit: 0,
  hsn_sac_code: '',
  unit_name: 'PCS',
  lineitem_unit_id: 1,
  batch_number: '',
  serial_numbers: [],
});

export const PurchaseFormView: React.FC<PurchaseFormViewProps> = ({
  onClose,
  onSuccess,
  initialDocType,
}) => {
  const {
    createTransaction,
    openPrintModal,
    paymentTypes,
    loadPaymentTypes,
    editorDocType,
  } = usePurchaseStore();

  const { parties, loadParties } = usePartyStore();
  const { items, loadItems } = useItemStore();
  const { stores, loadStores } = useInventoryStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();
  const { activeCompany } = useCompanyStore();

  const docType = initialDocType || editorDocType || TXN_TYPE_PURCHASE_BILL;

  // Multi-tab draft state
  const [drafts, setDrafts] = useState<DraftPurchaseInvoice[]>([
    {
      id: 'pur-1',
      tabTitle: 'Purchase #1',
      selectedPartyId: null,
      supplierName: '',
      supplierPhone: '',
      supplierAddress: '',
      supplierGstin: '',
      supplierInvoiceNumber: '',
      supplierInvoiceDate: new Date().toISOString().split('T')[0],
      placeOfSupply: activeCompany?.state || '29-Karnataka',
      storeId: 1,
      txnDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      paymentTypeId: 1,
      itcApplicable: 1,
      reverseCharge: 0,
      updatePurchasePrice: true,
      lineItems: [createDefaultLine()],
      additionalCharges: [],
      billDiscountPercent: 0,
      billDiscountAmount: 0,
      autoRoundOff: true,
      amountPaid: 0,
      isMarkedAsPaid: true,
      notes: '',
      terms: 'Goods received in good condition.',
    },
  ]);

  const [activeDraftId, setActiveDraftId] = useState<string>('pur-1');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState<boolean>(false);
  const [activeItemRowIdx, setActiveItemRowIdx] = useState<number | null>(null);
  const [inlineItemSearchRow, setInlineItemSearchRow] = useState<number | null>(null);
  const [inlineItemQuery, setInlineItemQuery] = useState<string>('');

  const supplierParties = useMemo(() => {
    return parties.filter((p) => p.name_type === 2 || p.name_type === 3);
  }, [parties]);

  const filteredItems = useMemo(() => {
    if (!inlineItemQuery.trim()) return items;
    const q = inlineItemQuery.toLowerCase().trim();
    return items.filter(
      (item) =>
        item.item_name.toLowerCase().includes(q) ||
        (item.item_code && item.item_code.toLowerCase().includes(q)) ||
        (item.item_hsn_sac_code && item.item_hsn_sac_code.toLowerCase().includes(q))
    );
  }, [items, inlineItemQuery]);

  const activeDraft = useMemo(() => {
    return drafts.find((d) => d.id === activeDraftId) || drafts[0];
  }, [drafts, activeDraftId]);

  useEffect(() => {
    loadParties();
    loadItems();
    loadStores();
    loadTaxCodes();
    loadPaymentTypes();
  }, [loadParties, loadItems, loadStores, loadTaxCodes, loadPaymentTypes]);

  // Check duplicate bill number whenever supplier or bill number changes
  useEffect(() => {
    if (activeDraft.selectedPartyId && activeDraft.supplierInvoiceNumber.trim()) {
      window.api
        .checkDuplicatePurchaseBillNumber(
          activeDraft.selectedPartyId,
          activeDraft.supplierInvoiceNumber.trim()
        )
        .then((res) => {
          if (res.isDuplicate) {
            setDuplicateWarning(
              `Duplicate Bill Number: Supplier already has an invoice recorded with #${activeDraft.supplierInvoiceNumber.trim()}`
            );
          } else {
            setDuplicateWarning(null);
          }
        })
        .catch(() => setDuplicateWarning(null));
    } else {
      setDuplicateWarning(null);
    }
  }, [activeDraft.selectedPartyId, activeDraft.supplierInvoiceNumber]);

  const updateActiveDraft = (updater: (prev: DraftPurchaseInvoice) => DraftPurchaseInvoice) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === activeDraftId ? updater(d) : d))
    );
  };

  const handleAddDraftTab = () => {
    const nextIdx = drafts.length + 1;
    const newId = `pur-${Date.now()}`;
    const newDraft: DraftPurchaseInvoice = {
      id: newId,
      tabTitle: `Purchase #${nextIdx}`,
      selectedPartyId: null,
      supplierName: '',
      supplierPhone: '',
      supplierAddress: '',
      supplierGstin: '',
      supplierInvoiceNumber: '',
      supplierInvoiceDate: new Date().toISOString().split('T')[0],
      placeOfSupply: activeCompany?.state || '29-Karnataka',
      storeId: 1,
      txnDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      paymentTypeId: 1,
      itcApplicable: 1,
      reverseCharge: 0,
      updatePurchasePrice: true,
      lineItems: [createDefaultLine()],
      additionalCharges: [],
      billDiscountPercent: 0,
      billDiscountAmount: 0,
      autoRoundOff: true,
      amountPaid: 0,
      isMarkedAsPaid: true,
      notes: '',
      terms: 'Goods received in good condition.',
    };
    setDrafts((prev) => [...prev, newDraft]);
    setActiveDraftId(newId);
  };

  const handleCloseDraftTab = (idToClose: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (drafts.length === 1) {
      updateActiveDraft(() => ({
        id: idToClose,
        tabTitle: 'Purchase #1',
        selectedPartyId: null,
        supplierName: '',
        supplierPhone: '',
        supplierAddress: '',
        supplierGstin: '',
        supplierInvoiceNumber: '',
        supplierInvoiceDate: new Date().toISOString().split('T')[0],
        placeOfSupply: activeCompany?.state || '29-Karnataka',
        storeId: 1,
        txnDate: new Date().toISOString().split('T')[0],
        dueDate: new Date().toISOString().split('T')[0],
        paymentTypeId: 1,
        itcApplicable: 1,
        reverseCharge: 0,
        updatePurchasePrice: true,
        lineItems: [createDefaultLine()],
        additionalCharges: [],
        billDiscountPercent: 0,
        billDiscountAmount: 0,
        autoRoundOff: true,
        amountPaid: 0,
        isMarkedAsPaid: true,
        notes: '',
        terms: 'Goods received in good condition.',
      }));
      return;
    }

    const nextDrafts = drafts.filter((d) => d.id !== idToClose);
    setDrafts(nextDrafts);
    if (activeDraftId === idToClose) {
      setActiveDraftId(nextDrafts[0].id);
    }
  };

  const handleSelectParty = (party: Party | null) => {
    if (!party) {
      updateActiveDraft((prev) => ({
        ...prev,
        selectedPartyId: null,
        supplierName: '',
        supplierPhone: '',
        supplierAddress: '',
        supplierGstin: '',
        tabTitle: `Purchase #${drafts.findIndex((d) => d.id === prev.id) + 1}`,
      }));
      return;
    }

    const partyId = party.name_id || (party as any).id;
    updateActiveDraft((prev) => ({
      ...prev,
      selectedPartyId: partyId,
      supplierName: party.full_name,
      supplierPhone: party.phone_number || '',
      supplierAddress: party.address || '',
      supplierGstin: party.name_gstin_number || '',
      placeOfSupply: party.name_state || prev.placeOfSupply,
      tabTitle: party.full_name.length > 14 ? `${party.full_name.slice(0, 12)}...` : party.full_name,
    }));
  };

  const companyState = activeCompany?.state || '29-Karnataka';
  const isInterState = useMemo(() => {
    const compCode = companyState.split('-')[0].trim();
    const posCode = activeDraft.placeOfSupply.split('-')[0].trim();
    return compCode !== posCode;
  }, [companyState, activeDraft.placeOfSupply]);

  // Live calculations
  const invoiceCalculation = useMemo(() => {
    const calcLines: LineItemInput[] = activeDraft.lineItems.map((l) => ({
      quantity: Number(l.quantity) || 0,
      pricePerUnit: Number(l.priceperunit) || 0,
      discountPercent: Number(l.discount_percent) || 0,
      discountAmount: Number(l.discount_amount) || 0,
      taxRatePercent: Number(l.tax_rate) || 0,
      taxType: l.lineitem_tax_type === 2 ? 2 : 1,
      cessPercent: Number(l.cess_percent) || 0,
      cessPerUnit: Number(l.cess_per_unit) || 0,
      isInterState,
    }));

    const result = calculateInvoice({
      lineItems: calcLines,
      additionalCharges: activeDraft.additionalCharges,
      billDiscountPercent: activeDraft.billDiscountPercent,
      billDiscountAmount: activeDraft.billDiscountAmount,
      autoRoundOff: activeDraft.autoRoundOff,
      isInterState,
    });

    if (activeDraft.isMarkedAsPaid) {
      result.amountReceived = result.finalTotal;
      result.balanceDue = 0;
    }

    return result;
  }, [
    activeDraft.lineItems,
    activeDraft.additionalCharges,
    activeDraft.billDiscountPercent,
    activeDraft.billDiscountAmount,
    activeDraft.autoRoundOff,
    activeDraft.isMarkedAsPaid,
    isInterState,
  ]);

  const handleSelectItemFromCatalog = (item: Item) => {
    const updated = [...activeDraft.lineItems];
    const targetIdx = activeItemRowIdx !== null ? activeItemRowIdx : updated.length - 1;

    const newLine: CreateLineItemInput = {
      item_id: item.item_id || item.id,
      item_name: item.item_name,
      hsn_sac_code: item.item_hsn_sac_code || '',
      priceperunit: item.item_purchase_unit_price || item.item_sale_unit_price || 0,
      tax_rate: item.tax_rate || 0,
      lineitem_tax_id: item.item_tax_id || 1,
      unit_name: item.base_unit_name || item.base_unit_short_name || 'PCS',
      lineitem_unit_id: item.base_unit_id || 1,
      lineitem_tax_type: item.item_tax_type === 2 ? 2 : 1,
      quantity: 1,
      discount_percent: 0,
      discount_amount: 0,
      cess_percent: 0,
      cess_per_unit: 0,
      batch_number: '',
      serial_numbers: [],
    };

    if (targetIdx >= 0 && targetIdx < updated.length && !updated[targetIdx].item_name) {
      updated[targetIdx] = newLine;
    } else {
      updated.push(newLine);
    }

    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
    setActiveItemRowIdx(null);
  };

  const handleSelectInlineItem = (idx: number, item: Item) => {
    const updated = [...activeDraft.lineItems];
    const newLine: CreateLineItemInput = {
      item_id: item.item_id || (item as any).id,
      item_name: item.item_name,
      hsn_sac_code: item.item_hsn_sac_code || '',
      priceperunit: item.item_purchase_unit_price || item.item_sale_unit_price || 0,
      tax_rate: item.tax_rate || 0,
      lineitem_tax_id: item.item_tax_id || 1,
      unit_name: item.base_unit_name || item.base_unit_short_name || 'PCS',
      lineitem_unit_id: item.base_unit_id || 1,
      lineitem_tax_type: item.item_tax_type === 2 ? 2 : 1,
      quantity: 1,
      discount_percent: 0,
      discount_amount: 0,
      cess_percent: 0,
      cess_per_unit: 0,
      batch_number: '',
      serial_numbers: [],
    };

    updated[idx] = newLine;

    // Auto-append new empty row if this was the last row (Point 17)
    if (idx === updated.length - 1) {
      updated.push(createDefaultLine());
    }

    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
    setInlineItemSearchRow(null);

    // Auto-focus quantity field of current row
    setTimeout(() => {
      const qtyInput = document.getElementById(`pur-qty-${idx}`);
      if (qtyInput) (qtyInput as HTMLInputElement).focus();
    }, 50);
  };

  const handleUpdateLine = (idx: number, field: keyof CreateLineItemInput, value: any) => {
    const updated = [...activeDraft.lineItems];
    updated[idx] = { ...updated[idx], [field]: value };

    if (field === 'lineitem_tax_id') {
      const code = taxCodes.find((t) => t.tax_code_id === Number(value));
      if (code) {
        updated[idx].tax_rate = code.tax_rate;
      }
    }

    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleAddLine = () => {
    updateActiveDraft((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, createDefaultLine()],
    }));
  };

  const handleRemoveLine = (idx: number) => {
    if (activeDraft.lineItems.length === 1) return;
    const updated = activeDraft.lineItems.filter((_, i) => i !== idx);
    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleSavePurchase = async (shouldPrint: boolean = false) => {
    if (!activeDraft.supplierName.trim()) {
      alert('Please enter or select a Supplier Name');
      return;
    }
    if (duplicateWarning) {
      alert('Cannot save: ' + duplicateWarning);
      return;
    }

    const validLines = activeDraft.lineItems.filter((l) => l.item_name.trim().length > 0);
    if (validLines.length === 0) {
      alert('Please add at least one item with a valid name.');
      return;
    }

    setIsSubmitting(true);

    const payload: CreatePurchaseTransactionInput = {
      txn_type: docType as any,
      txn_name_id: activeDraft.selectedPartyId,
      supplier_name: activeDraft.supplierName.trim(),
      supplier_phone: activeDraft.supplierPhone.trim(),
      supplier_address: activeDraft.supplierAddress.trim(),
      supplier_gstin: activeDraft.supplierGstin.trim(),
      supplier_invoice_number: activeDraft.supplierInvoiceNumber.trim(),
      supplier_invoice_date: activeDraft.supplierInvoiceDate.trim(),
      txn_itc_applicable: activeDraft.itcApplicable,
      txn_reverse_charge: activeDraft.reverseCharge,
      store_id: activeDraft.storeId,
      txn_date: activeDraft.txnDate,
      txn_due_date: activeDraft.dueDate,
      txn_place_of_supply: activeDraft.placeOfSupply,
      txn_payment_type_id: activeDraft.paymentTypeId,
      amount_paid: activeDraft.isMarkedAsPaid
        ? invoiceCalculation.finalTotal
        : activeDraft.amountPaid,
      bill_discount_percent: activeDraft.billDiscountPercent,
      bill_discount_amount: activeDraft.billDiscountAmount,
      auto_round_off: activeDraft.autoRoundOff,
      update_purchase_price: activeDraft.updatePurchasePrice,
      additional_charges: activeDraft.additionalCharges,
      txn_notes: activeDraft.notes,
      txn_terms: activeDraft.terms,
      line_items: validLines,
    };

    const createdTxn = await createTransaction(payload);
    setIsSubmitting(false);

    if (createdTxn) {
      if (shouldPrint) {
        openPrintModal(createdTxn);
      }
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  const getDocTitle = () => {
    switch (docType) {
      case TXN_TYPE_PURCHASE_ORDER:
        return 'Purchase Order';
      case TXN_TYPE_PURCHASE_RETURN:
        return 'Debit Note / Purchase Return';
      case TXN_TYPE_PURCHASE_BILL:
      default:
        return 'Purchase Bill';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-y-auto p-4 md:p-6 space-y-4">
      {/* Multi-Tab Draft Header Bar (Screenshot 174441.png) */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100/70 p-1.5 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {drafts.map((draft) => {
            const isActive = draft.id === activeDraftId;
            return (
              <div
                key={draft.id}
                onClick={() => setActiveDraftId(draft.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl cursor-pointer text-xs font-semibold transition-all select-none ${
                  isActive
                    ? 'bg-white text-primary shadow-sm border border-slate-200/80'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                <span>{draft.tabTitle}</span>
                <button
                  type="button"
                  onClick={(e) => handleCloseDraftTab(draft.id, e)}
                  className="p-0.5 text-slate-400 hover:text-rose-500 rounded hover:bg-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddDraftTab}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/70 hover:bg-white text-slate-700 hover:text-primary text-xs font-semibold transition-all border border-transparent hover:border-slate-200 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Draft</span>
          </button>
        </div>

        <div className="flex items-center gap-2 pr-2 text-xs font-mono text-slate-500">
          <span>Supplier Invoice:</span>
          <span className="font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
            {activeDraft.supplierInvoiceNumber || 'BILL-001'}
          </span>
        </div>
      </div>

      {/* Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-800">{getDocTitle()}</h1>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                Inward Supply
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Record supplier bill with warehouse inventory intake, tax credits & unique bill verification
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Discard
          </button>
          <button
            type="button"
            disabled={isSubmitting || !!duplicateWarning}
            onClick={() => handleSavePurchase(true)}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-primary" />
            <span>Save & Print</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting || !!duplicateWarning}
            onClick={() => handleSavePurchase(false)}
            className="flex items-center gap-1.5 px-5 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : 'Save Purchase'}</span>
          </button>
        </div>
      </div>

      {/* Duplicate Bill Warning */}
      {duplicateWarning && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 animate-pulse">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="font-semibold">{duplicateWarning}</span>
        </div>
      )}

      {/* Supplier & Bill Particulars Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Supplier Search Select (Point 16: Suppliers ONLY name_type IN (2, 3)) */}
          <div className="md:col-span-2">
            <PartySearchSelect
              parties={supplierParties}
              selectedPartyId={activeDraft.selectedPartyId}
              onSelectParty={handleSelectParty}
              label="Supplier / Vendor Name"
              placeholder="Search supplier by name, phone or GSTIN..."
            />
          </div>

          {/* Supplier Bill / Invoice Number with Duplicate Check */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supplier Bill No *
            </label>
            <input
              type="text"
              placeholder="e.g. INV-98432"
              value={activeDraft.supplierInvoiceNumber}
              onChange={(e) =>
                updateActiveDraft((prev) => ({ ...prev, supplierInvoiceNumber: e.target.value }))
              }
              className={`w-full bg-slate-50 border rounded-lg px-3 py-2 text-xs text-slate-800 font-mono focus:ring-2 outline-none ${
                duplicateWarning
                  ? 'border-rose-400 focus:ring-rose-200 bg-rose-50/50'
                  : 'border-slate-200 focus:border-primary focus:ring-primary/20'
              }`}
              required
            />
          </div>

          {/* Supplier Bill Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supplier Bill Date
            </label>
            <input
              type="date"
              value={activeDraft.supplierInvoiceDate}
              onChange={(e) =>
                updateActiveDraft((prev) => ({ ...prev, supplierInvoiceDate: e.target.value }))
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>
        </div>

        {/* Second Row: Warehouse, Place of Supply, Due Date, Reverse Charge */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Destination Warehouse / Store *
            </label>
            <div className="flex items-center gap-1.5">
              <Warehouse className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={activeDraft.storeId}
                onChange={(e) =>
                  updateActiveDraft((prev) => ({ ...prev, storeId: Number(e.target.value) }))
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              >
                {stores.map((s) => (
                  <option key={s.store_id} value={s.store_id}>
                    {s.store_name} {s.is_default ? '(Default)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Place of Supply *</label>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                  isInterState ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {isInterState ? 'IGST' : 'CGST+SGST'}
              </span>
            </div>
            <select
              value={activeDraft.placeOfSupply}
              onChange={(e) => updateActiveDraft((prev) => ({ ...prev, placeOfSupply: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            >
              {Object.entries(GST_STATE_MAP).map(([code, name]) => (
                <option key={code} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={activeDraft.dueDate}
              onChange={(e) => updateActiveDraft((prev) => ({ ...prev, dueDate: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ITC Eligibility</label>
            <select
              value={activeDraft.itcApplicable}
              onChange={(e) =>
                updateActiveDraft((prev) => ({ ...prev, itcApplicable: Number(e.target.value) }))
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            >
              <option value={1}>Eligible for Input Tax Credit</option>
              <option value={0}>Ineligible / Blocked Credit</option>
            </select>
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Purchased Items ({activeDraft.lineItems.length})
            </span>
          </div>

          <button
            type="button"
            onClick={handleAddLine}
            className="flex items-center gap-1 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 uppercase text-[11px] font-semibold tracking-wider">
              <tr>
                <th className="py-2.5 px-3 w-8 text-center">#</th>
                <th className="py-2.5 px-3 min-w-[220px]">Item Description</th>
                <th className="py-2.5 px-3 w-20">HSN</th>
                <th className="py-2.5 px-3 w-24">Qty</th>
                <th className="py-2.5 px-3 w-28 text-right">Purchase Price (₹)</th>
                <th className="py-2.5 px-3 w-24 text-center">Tax Type</th>
                <th className="py-2.5 px-3 w-20 text-right">Disc %</th>
                <th className="py-2.5 px-3 w-28">Tax Slab</th>
                <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                <th className="py-2.5 px-3 w-10 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeDraft.lineItems.map((li, idx) => {
                const computed = invoiceCalculation.lines[idx];

                return (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                      {idx + 1}
                    </td>

                    {/* Item Description / Inline Autocomplete (Point 17) */}
                    <td className="py-2.5 px-3 relative">
                      <input
                        type="text"
                        placeholder="Type item name, code or HSN..."
                        value={li.item_name}
                        onFocus={() => {
                          setInlineItemSearchRow(idx);
                          setInlineItemQuery(li.item_name || '');
                        }}
                        onChange={(e) => {
                          handleUpdateLine(idx, 'item_name', e.target.value);
                          setInlineItemQuery(e.target.value);
                          setInlineItemSearchRow(idx);
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none"
                        required
                      />

                      {/* Floating Inline Autocomplete Dropdown */}
                      {inlineItemSearchRow === idx && (
                        <div className="absolute left-3 top-full mt-1 w-96 bg-white border border-slate-300 rounded-xl shadow-2xl z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                          <div className="p-2 bg-slate-100 text-[11px] font-bold text-slate-600 flex justify-between items-center sticky top-0">
                            <span>Select Item (Showing {filteredItems.length})</span>
                            <button
                              type="button"
                              onClick={() => setInlineItemSearchRow(null)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {filteredItems.length === 0 ? (
                            <div className="p-3 text-center text-xs text-slate-500">
                              No matching items found in catalog.
                            </div>
                          ) : (
                            filteredItems.slice(0, 15).map((item) => (
                              <div
                                key={item.item_id || item.id}
                                onClick={() => handleSelectInlineItem(idx, item)}
                                className="p-2.5 hover:bg-blue-50/80 cursor-pointer text-xs flex items-center justify-between transition-colors"
                              >
                                <div>
                                  <div className="font-semibold text-slate-800">{item.item_name}</div>
                                  <div className="text-[10px] text-slate-500 flex gap-2 font-mono">
                                    {item.item_hsn_sac_code && <span>HSN: {item.item_hsn_sac_code}</span>}
                                    {item.item_code && <span>Code: {item.item_code}</span>}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-mono font-bold text-primary">
                                    ₹{(item.item_purchase_unit_price || item.item_sale_unit_price || 0).toFixed(2)}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    Stock: {item.item_stock_quantity ?? 0} {item.base_unit_name || 'PCS'}
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </td>

                    {/* HSN */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        placeholder="HSN"
                        value={li.hsn_sac_code || ''}
                        onChange={(e) => handleUpdateLine(idx, 'hsn_sac_code', e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono text-center focus:border-primary outline-none"
                      />
                    </td>

                    {/* Qty */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          id={`pur-qty-${idx}`}
                          step="any"
                          min="0.001"
                          value={li.quantity}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'quantity', parseFloat(e.target.value) || 0)
                          }
                          className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono text-right focus:border-primary outline-none"
                          required
                        />
                        <span className="text-[10px] text-slate-400 font-mono">{li.unit_name || 'PCS'}</span>
                      </div>
                    </td>

                    {/* Purchase Price */}
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={li.priceperunit}
                        onChange={(e) =>
                          handleUpdateLine(idx, 'priceperunit', parseFloat(e.target.value) || 0)
                        }
                        className="w-24 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono text-right focus:border-primary outline-none"
                        required
                      />
                    </td>

                    {/* Tax Type */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateLine(
                            idx,
                            'lineitem_tax_type',
                            li.lineitem_tax_type === 1 ? 2 : 1
                          )
                        }
                        className={`text-[10px] px-2 py-1 rounded font-semibold transition-all ${
                          li.lineitem_tax_type === 2
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {li.lineitem_tax_type === 2 ? 'Incl.' : 'Excl.'}
                      </button>
                    </td>

                    {/* Disc % */}
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        max="100"
                        value={li.discount_percent || 0}
                        onChange={(e) =>
                          handleUpdateLine(idx, 'discount_percent', parseFloat(e.target.value) || 0)
                        }
                        className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono text-right focus:border-primary outline-none"
                      />
                    </td>

                    {/* Tax Slab */}
                    <td className="py-2.5 px-3">
                      <select
                        value={li.tax_rate || 0}
                        onChange={(e) => {
                          const rate = parseFloat(e.target.value) || 0;
                          handleUpdateLine(idx, 'tax_rate', rate);
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:border-primary outline-none"
                      >
                        <option value={0}>0% (Exempt)</option>
                        <option value={0.1}>GST @ 0.1%</option>
                        <option value={0.25}>GST @ 0.25%</option>
                        <option value={1.5}>GST @ 1.5%</option>
                        <option value={3}>GST @ 3%</option>
                        <option value={5}>GST @ 5%</option>
                        <option value={12}>GST @ 12%</option>
                        <option value={18}>GST @ 18%</option>
                        <option value={28}>GST @ 28%</option>
                      </select>
                    </td>

                    {/* Total */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      ₹{(computed?.lineTotal || 0).toFixed(2)}
                    </td>

                    {/* Remove */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        disabled={activeDraft.lineItems.length === 1}
                        className="p-1 text-slate-400 hover:text-rose-500 transition-colors disabled:opacity-20"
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
      </div>

      {/* Payment & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Notes & Price Update */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={activeDraft.updatePurchasePrice}
                onChange={(e) =>
                  updateActiveDraft((prev) => ({
                    ...prev,
                    updatePurchasePrice: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-primary"
              />
              <span className="text-xs font-semibold text-slate-700">
                Update master purchase prices in Item Master with these rates
              </span>
            </label>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Internal Notes / Goods Inspection
              </label>
              <textarea
                rows={2}
                value={activeDraft.notes}
                onChange={(e) =>
                  updateActiveDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Remarks about delivery, condition, transport receipt..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 resize-none focus:border-primary outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Payment, Taxes & Grand Total */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
            Payment & Payable Summary
          </span>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-600">
              <span>Taxable Subtotal:</span>
              <span>₹{invoiceCalculation.subtotalTaxable.toFixed(2)}</span>
            </div>

            {!isInterState ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>CGST:</span>
                  <span>₹{invoiceCalculation.totalCgst.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST:</span>
                  <span>₹{invoiceCalculation.totalSgst.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <span>IGST:</span>
                <span>₹{invoiceCalculation.totalIgst.toFixed(2)}</span>
              </div>
            )}

            {/* Auto Round-Off */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600">
                <input
                  type="checkbox"
                  checked={activeDraft.autoRoundOff}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({ ...prev, autoRoundOff: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-primary focus:ring-0"
                />
                <span className="text-xs">Round Off</span>
              </label>
              <span className="text-slate-600">
                {invoiceCalculation.roundOffAmount > 0 ? '+' : ''}₹
                {invoiceCalculation.roundOffAmount.toFixed(2)}
              </span>
            </div>

            {/* Grand Total */}
            <div className="border-t border-slate-200 pt-3 flex justify-between items-center text-base font-bold text-slate-900 font-sans">
              <span>Total Payable:</span>
              <span className="font-mono text-2xl text-primary font-extrabold">
                ₹{invoiceCalculation.finalTotal.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Payment Type, "Mark as Paid" Toggle & Balance Due */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  Payment Mode
                </label>
                <select
                  value={activeDraft.paymentTypeId}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({ ...prev, paymentTypeId: Number(e.target.value) }))
                  }
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium focus:border-primary outline-none"
                >
                  {paymentTypes.map((pt) => (
                    <option key={pt.payment_type_id} value={pt.payment_type_id}>
                      {pt.payment_type_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700">Amount Paid (₹)</label>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] text-primary font-bold">
                    <input
                      type="checkbox"
                      checked={activeDraft.isMarkedAsPaid}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateActiveDraft((prev) => ({
                          ...prev,
                          isMarkedAsPaid: checked,
                          amountPaid: checked ? invoiceCalculation.finalTotal : 0,
                        }));
                      }}
                      className="rounded border-slate-300 text-primary"
                    />
                    <span>Full Paid</span>
                  </label>
                </div>

                <input
                  type="number"
                  min="0"
                  disabled={activeDraft.isMarkedAsPaid}
                  value={activeDraft.isMarkedAsPaid ? invoiceCalculation.finalTotal : activeDraft.amountPaid}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      amountPaid: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:border-primary outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs">
              <span className="text-slate-600 font-semibold">Balance to Supplier:</span>
              <span
                className={`font-mono font-bold text-sm ${
                  invoiceCalculation.balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                ₹{invoiceCalculation.balanceDue.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Action Buttons Below Price Summary (Point 17) */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={isSubmitting || !!duplicateWarning}
              onClick={() => handleSavePurchase(true)}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-primary" />
              <span>Save & Print</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting || !!duplicateWarning}
              onClick={() => handleSavePurchase(false)}
              className="flex items-center gap-1.5 px-5 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Save Purchase'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Item Catalog Modal */}
      <ItemCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => {
          setIsCatalogOpen(false);
          setActiveItemRowIdx(null);
        }}
        items={items}
        onSelectItem={handleSelectItemFromCatalog}
        title="Select Purchased Item from Catalog"
        isPurchaseContext={true}
      />
    </div>
  );
};
