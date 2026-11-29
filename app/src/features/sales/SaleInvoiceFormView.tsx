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
  Package,
  X,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { useSalesStore } from '../../store/sales.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
import { useTaxStore } from '../../store/tax.store';
import { useCompanyStore } from '../../store/company.store';
import {
  CreateLineItemInput,
  CreateSalesTransactionInput,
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
  calculateLineItem,
  LineItemInput,
  round2,
} from '../../utils/gst-calculator';
import { Item } from '../../types/item';
import { PartySearchSelect } from '../../components/common/PartySearchSelect';
import { ItemCatalogModal } from '../../components/common/ItemCatalogModal';

interface SaleInvoiceFormViewProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialDocType?: number;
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
  paymentTypeId: number;
  reverseCharge: number;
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
});

export const SaleInvoiceFormView: React.FC<SaleInvoiceFormViewProps> = ({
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
  } = useSalesStore();

  const { parties, loadParties } = usePartyStore();
  const { items, loadItems } = useItemStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();
  const { activeCompany } = useCompanyStore();

  const docType = initialDocType || editorDocType || TXN_TYPE_SALE_INVOICE;

  // Multi-tab draft state
  const [drafts, setDrafts] = useState<DraftSaleInvoice[]>([
    {
      id: 'draft-1',
      tabTitle: 'Sale #1',
      selectedPartyId: null,
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      customerGstin: '',
      placeOfSupply: activeCompany?.state || '29-Karnataka',
      voucherNumber: '',
      txnDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      paymentTypeId: 1,
      reverseCharge: 0,
      lineItems: [createDefaultLine()],
      shippingCharge: '0',
      packagingCharge: '0',
      billDiscountPercent: '0',
      billDiscountAmount: '0',
      autoRoundOff: true,
      amountReceived: '0',
      isMarkedAsPaid: true,
      notes: '',
      terms: 'Thank you for your business!',
    },
  ]);

  const [activeDraftId, setActiveDraftId] = useState<string>('draft-1');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState<boolean>(false);
  const [activeItemRowIdx, setActiveItemRowIdx] = useState<number | null>(null);
  const [activeItemDropdownIdx, setActiveItemDropdownIdx] = useState<number | null>(null);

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
        priceperunit: item.item_sale_unit_price || 0,
        tax_rate: rate,
        lineitem_tax_id: item.item_tax_id || 1,
        unit_name: item.base_unit_name || 'PCS',
      };

      // Auto append a new blank row if selecting into the last row (Point 17)
      if (idx === updated.length - 1) {
        updated.push(createDefaultLine());
      }

      return { ...prev, lineItems: updated };
    });

    setActiveItemDropdownIdx(null);

    // Auto-focus Qty input for this row (Point 17)
    setTimeout(() => {
      const el = document.getElementById(`sale-qty-${idx}`);
      if (el) (el as HTMLInputElement).focus();
    }, 50);
  };

  // Active Draft Reference
  const activeDraft = useMemo(() => {
    return drafts.find((d) => d.id === activeDraftId) || drafts[0];
  }, [drafts, activeDraftId]);

  // Initial load
  useEffect(() => {
    loadParties();
    loadItems();
    loadTaxCodes();
    loadPaymentTypes();

    window.api.getNextVoucherNumber(docType).then((res) => {
      setDrafts((prev) =>
        prev.map((d, i) => (i === 0 && !d.voucherNumber ? { ...d, voucherNumber: res.refNumber } : d))
      );
    });
  }, [docType, loadParties, loadItems, loadTaxCodes, loadPaymentTypes]);

  // Update active draft helper
  const updateActiveDraft = (updater: (prev: DraftSaleInvoice) => DraftSaleInvoice) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === activeDraftId ? updater(d) : d))
    );
  };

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
        paymentTypeId: 1,
        reverseCharge: 0,
        lineItems: [createDefaultLine()],
        shippingCharge: '0',
        packagingCharge: '0',
        billDiscountPercent: '0',
        billDiscountAmount: '0',
        autoRoundOff: true,
        amountReceived: '0',
        isMarkedAsPaid: true,
        notes: '',
        terms: 'Thank you for your business!',
      };
      setDrafts((prev) => [...prev, newDraft]);
      setActiveDraftId(newId);
    });
  };

  // Close draft tab
  const handleCloseDraftTab = (idToClose: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (drafts.length === 1) {
      // Just reset the single tab
      window.api.getNextVoucherNumber(docType).then((res) => {
        updateActiveDraft(() => ({
          id: idToClose,
          tabTitle: 'Sale #1',
          selectedPartyId: null,
          customerName: '',
          customerPhone: '',
          customerAddress: '',
          customerGstin: '',
          placeOfSupply: activeCompany?.state || '29-Karnataka',
          voucherNumber: res.refNumber,
          txnDate: new Date().toISOString().split('T')[0],
          dueDate: new Date().toISOString().split('T')[0],
          paymentTypeId: 1,
          reverseCharge: 0,
          lineItems: [createDefaultLine()],
          shippingCharge: '0',
          packagingCharge: '0',
          billDiscountPercent: '0',
          billDiscountAmount: '0',
          autoRoundOff: true,
          amountReceived: '0',
          isMarkedAsPaid: true,
          notes: '',
          terms: 'Thank you for your business!',
        }));
      });
      return;
    }

    const nextDrafts = drafts.filter((d) => d.id !== idToClose);
    setDrafts(nextDrafts);
    if (activeDraftId === idToClose) {
      setActiveDraftId(nextDrafts[0].id);
    }
  };

  // Party select
  const handlePartySelect = (party: Party | null) => {
    if (!party) {
      updateActiveDraft((prev) => ({
        ...prev,
        selectedPartyId: null,
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        customerGstin: '',
        tabTitle: `Sale #${drafts.findIndex((d) => d.id === prev.id) + 1}`,
      }));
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
  };

  const companyState = activeCompany?.state || '29-Karnataka';
  const isInterState =
    companyState.substring(0, 2).toUpperCase() !== activeDraft.placeOfSupply.substring(0, 2).toUpperCase();

  // Dynamic calculations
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
      taxType: li.lineitem_tax_type || 1,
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
    isInterState,
  ]);

  // Line item handlers
  const handleItemSelectFromCatalog = (item: Item) => {
    const updated = [...activeDraft.lineItems];
    const targetIdx = activeItemRowIdx !== null ? activeItemRowIdx : updated.length - 1;

    const newLine: CreateLineItemInput = {
      item_id: item.item_id || item.id,
      item_name: item.item_name,
      priceperunit: item.item_sale_unit_price || 0,
      hsn_sac_code: item.item_hsn_sac_code || '',
      lineitem_tax_type: (item.item_tax_type === 2 ? 2 : 1) as 1 | 2,
      lineitem_tax_id: item.item_tax_id || 1,
      tax_rate: item.tax_rate || 0,
      unit_name: item.base_unit_name || item.base_unit_short_name || 'PCS',
      lineitem_unit_id: item.base_unit_id || 1,
      quantity: 1,
      discount_percent: 0,
      discount_amount: 0,
      cess_percent: 0,
      cess_per_unit: 0,
    };

    if (targetIdx >= 0 && targetIdx < updated.length && !updated[targetIdx].item_name) {
      updated[targetIdx] = newLine;
    } else {
      updated.push(newLine);
    }

    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
    setActiveItemRowIdx(null);
  };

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
    if (activeDraft.lineItems.length === 1) return;
    const updated = activeDraft.lineItems.filter((_, i) => i !== index);
    updateActiveDraft((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleSubmit = async (andPrint = false) => {
    setFormError(null);

    const validLines = activeDraft.lineItems.filter(
      (li) => li.item_name.trim().length > 0 && li.quantity > 0
    );
    if (validLines.length === 0) {
      setFormError('Please add at least one line item with a valid name and quantity.');
      return;
    }

    setIsSubmitting(true);

    const additionalCharges = [];
    const numShipping = parseFloat(activeDraft.shippingCharge) || 0;
    const numPackaging = parseFloat(activeDraft.packagingCharge) || 0;
    if (numShipping > 0) {
      additionalCharges.push({ name: 'Shipping / Freight', baseAmount: numShipping, taxRatePercent: 0 });
    }
    if (numPackaging > 0) {
      additionalCharges.push({ name: 'Packaging & Handling', baseAmount: numPackaging, taxRatePercent: 0 });
    }

    const payload: CreateSalesTransactionInput = {
      txn_type: docType,
      txn_sub_type: 1,
      txn_name_id: activeDraft.selectedPartyId,
      customer_name: activeDraft.customerName || 'Walk-in Cash Customer',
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
      additional_charges: additionalCharges,
      txn_notes: activeDraft.notes,
      txn_terms: activeDraft.terms,
      line_items: validLines,
    };

    const createdTxn = await createTransaction(payload);
    setIsSubmitting(false);

    if (createdTxn) {
      if (andPrint) {
        openPrintModal(createdTxn);
      }
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  const getDocTitle = () => {
    switch (docType) {
      case TXN_TYPE_ESTIMATE:
        return 'Estimate / Quotation';
      case TXN_TYPE_SALE_ORDER:
        return 'Sale Order';
      case TXN_TYPE_DELIVERY_CHALLAN:
        return 'Delivery Challan';
      case TXN_TYPE_SALE_RETURN:
        return 'Sale Return (Credit Note)';
      case TXN_TYPE_PROFORMA_INVOICE:
        return 'Proforma Invoice';
      case TXN_TYPE_SALE_INVOICE:
      default:
        return 'Sale Invoice';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-y-auto">
      <div className="flex flex-col gap-4 max-w-7xl w-full mx-auto p-6 pb-20 animate-in fade-in duration-150">
        {/* Multi-Tab Draft Header Bar (Screenshots 174113.png & 174441.png) */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100/70 p-1.5 rounded-2xl">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {drafts.map((draft) => {
              const isActive = draft.id === activeDraftId;
              return (
                <div
                  key={draft.id}
                  onClick={() => setActiveDraftId(draft.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl cursor-pointer text-xs font-semibold transition-all select-none ${isActive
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
            <span>Bill No:</span>
            <span className="font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
              {activeDraft.voucherNumber || '00001'}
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
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  {activeDraft.voucherNumber || '00001'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                High-speed billing with instant party search, stock tracking & GST calculation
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
              disabled={isSubmitting}
              onClick={() => handleSubmit(true)}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-primary" />
              <span>Save & Print</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit(false)}
              className="flex items-center gap-1.5 px-5 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Save Invoice'}</span>
            </button>
          </div>
        </div>

        {formError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Customer & Document Particulars Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Party Search Select with Balance Badge */}
            <div className="md:col-span-2">
              <PartySearchSelect
                parties={parties}
                selectedPartyId={activeDraft.selectedPartyId}
                onSelectParty={handlePartySelect}
                label="Customer / Party Name"
                placeholder="Type name, phone or GSTIN..."
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                placeholder="10-digit mobile"
                value={activeDraft.customerPhone}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, customerPhone: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 font-mono focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </div>

            {/* Customer GSTIN */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer GSTIN</label>
              <input
                type="text"
                placeholder="15-digit GSTIN"
                value={activeDraft.customerGstin}
                onChange={(e) =>
                  updateActiveDraft((prev) => ({ ...prev, customerGstin: e.target.value.toUpperCase() }))
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 font-mono uppercase focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </div>
          </div>

          {/* Second Row: Place of Supply, Dates */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Place of Supply *</label>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${isInterState ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Date *</label>
              <input
                type="date"
                value={activeDraft.txnDate}
                onChange={(e) => updateActiveDraft((prev) => ({ ...prev, txnDate: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                required
              />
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reverse Charge</label>
              <select
                value={activeDraft.reverseCharge}
                onChange={(e) =>
                  updateActiveDraft((prev) => ({ ...prev, reverseCharge: Number(e.target.value) }))
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              >
                <option value={0}>No (Normal Supply)</option>
                <option value={1}>Yes (Reverse Charge)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Line Items ({activeDraft.lineItems.length})
              </span>
            </div>

            <button
              type="button"
              onClick={handleAddLine}
              className="flex items-center gap-1 px-3 py-1 bg-slate-200/80 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Empty Row</span>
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
                  <th className="py-2.5 px-3 w-28 text-right">Price/Unit (₹)</th>
                  <th className="py-2.5 px-3 w-24 text-center">Tax Type</th>
                  <th className="py-2.5 px-3 w-20 text-right">Disc %</th>
                  <th className="py-2.5 px-3 w-28">Tax Slab</th>
                  <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                  <th className="py-2.5 px-3 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeDraft.lineItems.map((li, idx) => {
                  const computed = calculationResult.lines[idx];

                  return (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                        {idx + 1}
                      </td>

                      {/* Item Description / Inline Searchable Dropdown (Point 17) */}
                      <td className="py-2.5 px-3 relative">
                        <input
                          type="text"
                          placeholder="Click or type to search item..."
                          value={li.item_name}
                          onFocus={() => setActiveItemDropdownIdx(idx)}
                          onChange={(e) => {
                            handleUpdateLine(idx, 'item_name', e.target.value);
                            setActiveItemDropdownIdx(idx);
                          }}
                          onBlur={() => setTimeout(() => setActiveItemDropdownIdx(null), 250)}
                          className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs text-slate-800 focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none"
                          required
                        />

                        {/* Inline Floating Dropdown */}
                        {activeItemDropdownIdx === idx && (
                          <div
                            className="absolute left-3 top-full mt-1 w-80 bg-white border border-slate-200 shadow-2xl rounded-xl max-h-60 overflow-y-auto z-50 py-1 divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            {items
                              .filter(
                                (it) =>
                                  !li.item_name ||
                                  it.item_name.toLowerCase().includes(li.item_name.toLowerCase()) ||
                                  (it.item_code &&
                                    it.item_code.toLowerCase().includes(li.item_name.toLowerCase()))
                              )
                              .slice(0, 10)
                              .map((item) => (
                                <div
                                  key={item.item_id || item.id}
                                  onClick={() => handleSelectInlineItem(idx, item)}
                                  className="px-3 py-2 hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors"
                                >
                                  <div>
                                    <div className="font-semibold text-slate-800 text-xs">
                                      {item.item_name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2">
                                      <span>
                                        Stock: {item.item_stock_quantity} {item.base_unit_name || 'PCS'}
                                      </span>
                                      {item.item_hsn_sac_code && <span>&bull; HSN: {item.item_hsn_sac_code}</span>}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-mono font-bold text-primary text-xs">
                                      ₹{(item.item_sale_unit_price || 0).toFixed(2)}
                                    </div>
                                    <span className="text-[9px] text-slate-400">Sale Rate</span>
                                  </div>
                                </div>
                              ))}
                            {items.length === 0 && (
                              <div className="p-3 text-center text-xs text-slate-400">
                                No items found in catalog
                              </div>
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

                      {/* Quantity */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            id={`sale-qty-${idx}`}
                            type="number"
                            step="any"
                            min="0.001"
                            value={li.quantity}
                            onChange={(e) =>
                              handleUpdateLine(idx, 'quantity', parseFloat(e.target.value) || 0)
                            }
                            className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-mono text-right focus:border-primary outline-none font-bold"
                            required
                          />
                          <span className="text-[10px] text-slate-400 font-mono">{li.unit_name || 'PCS'}</span>
                        </div>
                      </td>

                      {/* Price per unit */}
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

                      {/* Tax Type toggle */}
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
                          className={`text-[10px] px-2 py-1 rounded font-semibold transition-all ${li.lineitem_tax_type === 2
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                        >
                          {li.lineitem_tax_type === 2 ? 'Incl.' : 'Excl.'}
                        </button>
                      </td>

                      {/* Discount % */}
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

                      {/* Delete row */}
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

        {/* Payment & Summary Section (Screenshot 174306.png) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Additional Charges & Remarks */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                Additional Charges
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Shipping / Freight (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={activeDraft.shippingCharge}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({ ...prev, shippingCharge: e.target.value }))
                    }
                    className="w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-800 focus:border-primary outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Packaging & Handling (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={activeDraft.packagingCharge}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({ ...prev, packagingCharge: e.target.value }))
                    }
                    className="w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-800 focus:border-primary outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Internal Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  value={activeDraft.notes}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Internal billing remarks..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 resize-none focus:border-primary outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Terms & Conditions
                </label>
                <textarea
                  rows={2}
                  value={activeDraft.terms}
                  onChange={(e) =>
                    updateActiveDraft((prev) => ({ ...prev, terms: e.target.value }))
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 resize-none focus:border-primary outline-none"
                />
              </div>
            </div>
          </div>

          {/* Right: Payment, Taxes & Grand Total (Screenshot 174306.png) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
              Payment & Billing Summary
            </span>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Subtotal:</span>
                <span>₹{calculationResult.subtotalTaxable.toFixed(2)}</span>
              </div>

              {!isInterState ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST:</span>
                    <span>₹{calculationResult.totalCgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST:</span>
                    <span>₹{calculationResult.totalSgst.toFixed(2)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-600">
                  <span>IGST:</span>
                  <span>₹{calculationResult.totalIgst.toFixed(2)}</span>
                </div>
              )}

              {calculationResult.additionalChargesTotal > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Additional Charges:</span>
                  <span>+ ₹{calculationResult.additionalChargesTotal.toFixed(2)}</span>
                </div>
              )}

              {/* Bill Discount */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-600">Discount (%):</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={activeDraft.billDiscountPercent}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({ ...prev, billDiscountPercent: e.target.value }))
                    }
                    className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-xs text-right font-mono"
                  />
                  <span className="text-slate-600">
                    - ₹{calculationResult.billDiscountAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Auto Round-Off Checkbox */}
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
                  {calculationResult.roundOffAmount > 0 ? '+' : ''}₹
                  {calculationResult.roundOffAmount.toFixed(2)}
                </span>
              </div>

              {/* Grand Total */}
              <div className="border-t border-slate-200 pt-3 flex justify-between items-center text-base font-bold text-slate-900 font-sans">
                <span>Grand Total:</span>
                <span className="font-mono text-2xl text-primary font-extrabold">
                  ₹{calculationResult.finalTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Payment Type, "Mark as Paid" Toggle & Balance Due */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Payment Type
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
                    <label className="text-[11px] font-semibold text-slate-700">Received (₹)</label>
                    <label className="flex items-center gap-1 cursor-pointer text-[10px] text-primary font-bold">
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
                        className="rounded border-slate-300 text-primary"
                      />
                      <span>Mark as Paid</span>
                    </label>
                  </div>

                  <input
                    type="number"
                    min="0"
                    disabled={activeDraft.isMarkedAsPaid}
                    value={activeDraft.isMarkedAsPaid ? calculationResult.finalTotal : activeDraft.amountReceived}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({ ...prev, amountReceived: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:border-primary outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs">
                <span className="text-slate-600 font-semibold">Balance Due:</span>
                <span
                  className={`font-mono font-bold text-sm ${calculationResult.balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                >
                  ₹{calculationResult.balanceDue.toFixed(2)}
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
                disabled={isSubmitting}
                onClick={() => handleSubmit(true)}
                className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
              >
                <Printer className="w-4 h-4 text-primary" />
                <span>Save & Print</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSubmit(false)}
                className="flex items-center gap-1.5 px-5 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSubmitting ? 'Saving...' : 'Save Invoice'}</span>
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
          onSelectItem={handleItemSelectFromCatalog}
          title="Select Product from Catalog"
        />
      </div>
    </div>
  );
};
