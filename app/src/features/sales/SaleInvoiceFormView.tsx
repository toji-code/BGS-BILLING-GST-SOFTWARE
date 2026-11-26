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
import { GST_STATE_MAP } from '../../types/party';
import {
  calculateInvoice,
  calculateLineItem,
  LineItemInput,
  round2,
} from '../../utils/gst-calculator';
import { Item } from '../../types/item';

interface SaleInvoiceFormViewProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialDocType?: number;
}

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

  // Header State
  const [selectedPartyId, setSelectedPartyId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [customerGstin, setCustomerGstin] = useState<string>('');
  const [placeOfSupply, setPlaceOfSupply] = useState<string>('29-Karnataka');
  const [voucherNumber, setVoucherNumber] = useState<string>('');
  const [txnDate, setTxnDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentTypeId, setPaymentTypeId] = useState<number>(1);
  const [reverseCharge, setReverseCharge] = useState<number>(0);

  // Line items state
  const [lineItems, setLineItems] = useState<CreateLineItemInput[]>([
    {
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
    },
  ]);

  // Additional Charges state
  const [shippingCharge, setShippingCharge] = useState<string>('0');
  const [packagingCharge, setPackagingCharge] = useState<string>('0');

  // Discount & Round-Off state
  const [billDiscountPercent, setBillDiscountPercent] = useState<string>('0');
  const [billDiscountAmount, setBillDiscountAmount] = useState<string>('0');
  const [autoRoundOff, setAutoRoundOff] = useState<boolean>(true);
  const [amountReceived, setAmountReceived] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [terms, setTerms] = useState<string>('Thank you for your business!');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    loadParties();
    loadItems();
    loadTaxCodes();
    loadPaymentTypes();

    // Fetch next voucher number
    window.api.getNextVoucherNumber(docType).then((res) => {
      setVoucherNumber(res.refNumber);
    });

    if (activeCompany?.state) {
      setPlaceOfSupply(activeCompany.state);
    }
  }, [docType, loadParties, loadItems, loadTaxCodes, loadPaymentTypes, activeCompany]);

  // When party selection changes, auto-fill address, GSTIN, phone, state
  const handlePartySelect = (partyIdStr: string) => {
    if (!partyIdStr) {
      setSelectedPartyId(null);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setCustomerGstin('');
      return;
    }
    const id = Number(partyIdStr);
    const party = parties.find((p) => (p.name_id || (p as any).id) === id);
    if (party) {
      setSelectedPartyId(id);
      setCustomerName(party.full_name);
      setCustomerPhone(party.phone_number || '');
      setCustomerAddress(party.address || '');
      setCustomerGstin(party.name_gstin_number || '');
      if (party.name_state) {
        setPlaceOfSupply(party.name_state);
      }
    }
  };

  const companyState = activeCompany?.state || '29-Karnataka';
  const isInterState =
    companyState.substring(0, 2).toUpperCase() !== placeOfSupply.substring(0, 2).toUpperCase();

  // Dynamic calculations
  const calculationResult = useMemo(() => {
    const additionalCharges = [];
    const numShipping = parseFloat(shippingCharge) || 0;
    const numPackaging = parseFloat(packagingCharge) || 0;
    if (numShipping > 0) {
      additionalCharges.push({ name: 'Shipping / Freight', baseAmount: numShipping, taxRatePercent: 0 });
    }
    if (numPackaging > 0) {
      additionalCharges.push({ name: 'Packaging & Handling', baseAmount: numPackaging, taxRatePercent: 0 });
    }

    const calcLines: LineItemInput[] = lineItems.map((li) => ({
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

    return calculateInvoice({
      lineItems: calcLines,
      additionalCharges,
      billDiscountPercent: parseFloat(billDiscountPercent) || 0,
      billDiscountAmount: parseFloat(billDiscountAmount) || 0,
      autoRoundOff,
      amountReceived: parseFloat(amountReceived) || 0,
      isInterState,
    });
  }, [
    lineItems,
    shippingCharge,
    packagingCharge,
    billDiscountPercent,
    billDiscountAmount,
    autoRoundOff,
    amountReceived,
    isInterState,
  ]);

  // Line item handlers
  const handleItemPickerSelect = (index: number, itemIdStr: string) => {
    const id = Number(itemIdStr);
    const item = items.find((i) => (i.item_id || i.id) === id);
    if (!item) return;

    const updated = [...lineItems];
    updated[index] = {
      ...updated[index],
      item_id: item.item_id || item.id,
      item_name: item.item_name,
      priceperunit: item.item_sale_unit_price || 0,
      hsn_sac_code: item.item_hsn_sac_code || '',
      lineitem_tax_type: (item.item_tax_type === 2 ? 2 : 1) as 1 | 2,
      lineitem_tax_id: item.item_tax_id || 1,
      tax_rate: item.tax_rate || 0,
      unit_name: item.base_unit_name || 'PCS',
      lineitem_unit_id: item.base_unit_id || 1,
    };
    setLineItems(updated);
  };

  const handleUpdateLine = (index: number, field: keyof CreateLineItemInput, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  };

  const handleAddLine = () => {
    setLineItems([
      ...lineItems,
      {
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
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lineItems.length === 1) return;
    const updated = lineItems.filter((_, i) => i !== index);
    setLineItems(updated);
  };

  const handleFullPaid = () => {
    setAmountReceived(String(calculationResult.finalTotal));
  };

  const handleSubmit = async (andPrint = false) => {
    setFormError(null);

    // Validation
    const validLines = lineItems.filter((li) => li.item_name.trim().length > 0 && li.quantity > 0);
    if (validLines.length === 0) {
      setFormError('Please add at least one line item with a valid name and quantity.');
      return;
    }

    setIsSubmitting(true);

    const additionalCharges = [];
    const numShipping = parseFloat(shippingCharge) || 0;
    const numPackaging = parseFloat(packagingCharge) || 0;
    if (numShipping > 0) {
      additionalCharges.push({ name: 'Shipping / Freight', baseAmount: numShipping, taxRatePercent: 0 });
    }
    if (numPackaging > 0) {
      additionalCharges.push({ name: 'Packaging & Handling', baseAmount: numPackaging, taxRatePercent: 0 });
    }

    const payload: CreateSalesTransactionInput = {
      txn_type: docType,
      txn_sub_type: 1,
      txn_name_id: selectedPartyId,
      customer_name: customerName || 'Walk-in Cash Customer',
      customer_phone: customerPhone,
      customer_address: customerAddress,
      customer_gstin: customerGstin,
      customer_state: placeOfSupply,
      txn_date: txnDate,
      txn_due_date: dueDate,
      txn_place_of_supply: placeOfSupply,
      txn_reverse_charge: reverseCharge,
      txn_payment_type_id: paymentTypeId,
      amount_received: parseFloat(amountReceived) || 0,
      bill_discount_percent: parseFloat(billDiscountPercent) || 0,
      bill_discount_amount: parseFloat(billDiscountAmount) || 0,
      auto_round_off: autoRoundOff,
      additional_charges: additionalCharges,
      txn_notes: notes,
      txn_terms: terms,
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
        return 'Create Estimate / Quotation';
      case TXN_TYPE_SALE_ORDER:
        return 'Create Sale Order';
      case TXN_TYPE_DELIVERY_CHALLAN:
        return 'Create Delivery Challan';
      case TXN_TYPE_SALE_RETURN:
        return 'Create Sale Return (Credit Note)';
      case TXN_TYPE_PROFORMA_INVOICE:
        return 'Create Proforma Invoice';
      case TXN_TYPE_SALE_INVOICE:
      default:
        return 'Create Tax Invoice';
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground">{getDocTitle()}</h1>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-primary/10 text-primary font-bold">
                {voucherNumber || 'INV-0001'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter customer particulars, items with real-time GST computation, and payment details
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit(true)}
            className="flex items-center gap-1.5 px-4 py-2 border border-border bg-secondary/80 hover:bg-secondary text-foreground rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5 text-primary" />
            <span>Save & Print</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit(false)}
            className="flex items-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Saving...' : 'Save Invoice'}</span>
          </button>
        </div>
      </div>

      {formError && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Customer & Document Header Card */}
      <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Customer Selection */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Customer / Party *
            </label>
            <div className="flex gap-2">
              <select
                value={selectedPartyId || ''}
                onChange={(e) => handlePartySelect(e.target.value)}
                className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">Walk-in Cash Customer</option>
                {parties.map((p) => {
                  const pId = p.name_id || (p as any).id;
                  return (
                    <option key={pId} value={pId}>
                      {p.full_name} {p.phone_number ? `(${p.phone_number})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            {!selectedPartyId && (
              <input
                type="text"
                placeholder="Walk-in Customer Name (Optional)"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full mt-2 bg-secondary/20 border border-border rounded-xl px-3 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary"
              />
            )}
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Phone Number</label>
            <input
              type="text"
              placeholder="10-digit mobile"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
          </div>

          {/* GSTIN */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">GSTIN</label>
            <input
              type="text"
              placeholder="Customer 15-digit GSTIN"
              value={customerGstin}
              onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground uppercase font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        {/* Second Row: Place of supply, Dates, Reverse Charge */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-3 border-t border-border/50">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-muted-foreground">Place of Supply *</label>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                  isInterState
                    ? 'bg-amber-500/10 text-amber-500'
                    : 'bg-emerald-500/10 text-emerald-500'
                }`}
              >
                {isInterState ? 'IGST (Inter-State)' : 'CGST+SGST (Intra-State)'}
              </span>
            </div>
            <select
              value={placeOfSupply}
              onChange={(e) => setPlaceOfSupply(e.target.value)}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {Object.entries(GST_STATE_MAP).map(([code, name]) => (
                <option key={code} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Invoice Date *</label>
            <input
              type="date"
              value={txnDate}
              onChange={(e) => setTxnDate(e.target.value)}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Reverse Charge</label>
            <select
              value={reverseCharge}
              onChange={(e) => setReverseCharge(Number(e.target.value))}
              className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value={0}>No (Normal Supply)</option>
              <option value={1}>Yes (Reverse Charge Mechanism)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-secondary/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              Line Items ({lineItems.length})
            </span>
            <span className="text-[10px] text-muted-foreground">
              Press F2 to focus quick item picker
            </span>
          </div>
          <button
            type="button"
            onClick={handleAddLine}
            className="flex items-center gap-1 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-xl text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/60 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
              <tr>
                <th className="py-2.5 px-3 w-8 text-center">#</th>
                <th className="py-2.5 px-3 min-w-[200px]">Item Name / Catalog</th>
                <th className="py-2.5 px-3 w-20">HSN/SAC</th>
                <th className="py-2.5 px-3 w-24">Qty</th>
                <th className="py-2.5 px-3 w-28 text-right">Price/Unit (₹)</th>
                <th className="py-2.5 px-3 w-24 text-center">Tax Type</th>
                <th className="py-2.5 px-3 w-24 text-right">Disc %</th>
                <th className="py-2.5 px-3 w-32">Tax Slab</th>
                <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                <th className="py-2.5 px-3 w-10 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {lineItems.map((li, idx) => {
                const computed = calculationResult.lines[idx];

                return (
                  <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                    <td className="py-2.5 px-3 text-center text-muted-foreground font-mono text-[11px]">
                      {idx + 1}
                    </td>

                    {/* Item Picker / Name */}
                    <td className="py-2.5 px-3">
                      <div className="space-y-1">
                        <select
                          value={li.item_id || ''}
                          onChange={(e) => handleItemPickerSelect(idx, e.target.value)}
                          className="w-full bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary"
                        >
                          <option value="">Custom Item / Select Product...</option>
                          {items.map((i) => {
                            const itemId = i.item_id || i.id;
                            return (
                              <option key={itemId} value={itemId}>
                                {i.item_name} {i.item_code ? `[${i.item_code}]` : ''} - ₹
                                {i.item_sale_unit_price}
                              </option>
                            );
                          })}
                        </select>
                        <input
                          type="text"
                          placeholder="Description / Custom Item Name"
                          value={li.item_name}
                          onChange={(e) => handleUpdateLine(idx, 'item_name', e.target.value)}
                          className="w-full bg-transparent border-b border-border/50 px-2 py-0.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary"
                          required
                        />
                      </div>
                    </td>

                    {/* HSN/SAC */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        placeholder="HSN"
                        value={li.hsn_sac_code || ''}
                        onChange={(e) => handleUpdateLine(idx, 'hsn_sac_code', e.target.value)}
                        className="w-full bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground font-mono text-center focus:ring-1 focus:ring-primary"
                      />
                    </td>

                    {/* Quantity & Unit */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          value={li.quantity}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'quantity', parseFloat(e.target.value) || 0)
                          }
                          className="w-16 bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground font-mono text-right focus:ring-1 focus:ring-primary"
                          required
                        />
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {li.unit_name || 'PCS'}
                        </span>
                      </div>
                    </td>

                    {/* Price / Unit */}
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={li.priceperunit}
                        onChange={(e) =>
                          handleUpdateLine(idx, 'priceperunit', parseFloat(e.target.value) || 0)
                        }
                        className="w-24 bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground font-mono text-right focus:ring-1 focus:ring-primary"
                        required
                      />
                    </td>

                    {/* Tax Type: Incl vs Excl */}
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
                        className={`text-[9px] px-2 py-1 rounded-md font-semibold transition-all ${
                          li.lineitem_tax_type === 2
                            ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                            : 'bg-secondary text-muted-foreground border border-border'
                        }`}
                        title="Click to toggle Inclusive or Exclusive Tax"
                      >
                        {li.lineitem_tax_type === 2 ? 'Incl. Tax' : 'Excl. Tax'}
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
                          handleUpdateLine(
                            idx,
                            'discount_percent',
                            parseFloat(e.target.value) || 0
                          )
                        }
                        className="w-16 bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground font-mono text-right focus:ring-1 focus:ring-primary"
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
                        className="w-full bg-secondary/30 border border-border rounded-lg px-2 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary"
                      >
                        <option value={0}>None (0%)</option>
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

                    {/* Line Total */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                      ₹{(computed?.lineTotal || 0).toFixed(2)}
                    </td>

                    {/* Delete */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        disabled={lineItems.length === 1}
                        className="p-1 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-20"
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

      {/* Bottom Summary, Additional Charges & Payment Zone */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Notes, Terms, Additional Charges */}
        <div className="space-y-4">
          <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-foreground block">
              Additional Charges
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-muted-foreground">
                  Shipping / Freight Charges (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={shippingCharge}
                  onChange={(e) => setShippingCharge(e.target.value)}
                  placeholder="0.00"
                  className="w-full mt-1 bg-secondary/30 border border-border rounded-xl px-3 py-1.5 text-xs text-foreground font-mono focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted-foreground">
                  Packaging & Handling (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={packagingCharge}
                  onChange={(e) => setPackagingCharge(e.target.value)}
                  placeholder="0.00"
                  className="w-full mt-1 bg-secondary/30 border border-border rounded-xl px-3 py-1.5 text-xs text-foreground font-mono focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Internal Remarks / Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes for internal reference..."
                className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground resize-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Terms & Conditions
              </label>
              <textarea
                rows={2}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                placeholder="Payment terms, warranty, return policy..."
                className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-xs text-foreground resize-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        {/* Right: Tax Breakdown & Final Totals Box */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-foreground block">
            Payment & Billing Summary
          </span>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between text-muted-foreground">
              <span>Taxable Subtotal:</span>
              <span>₹{calculationResult.subtotalTaxable.toFixed(2)}</span>
            </div>

            {!isInterState && (
              <>
                <div className="flex justify-between text-muted-foreground">
                  <span>CGST Total:</span>
                  <span>₹{calculationResult.totalCgst.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>SGST Total:</span>
                  <span>₹{calculationResult.totalSgst.toFixed(2)}</span>
                </div>
              </>
            )}

            {isInterState && (
              <div className="flex justify-between text-muted-foreground">
                <span>IGST Total:</span>
                <span>₹{calculationResult.totalIgst.toFixed(2)}</span>
              </div>
            )}

            {calculationResult.additionalChargesTotal > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Additional Charges:</span>
                <span>+ ₹{calculationResult.additionalChargesTotal.toFixed(2)}</span>
              </div>
            )}

            {/* Bill Discount Row */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-muted-foreground">Bill Discount (%):</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={billDiscountPercent}
                  onChange={(e) => setBillDiscountPercent(e.target.value)}
                  className="w-16 bg-secondary/30 border border-border rounded-lg px-2 py-0.5 text-xs text-right font-mono"
                />
                <span className="text-muted-foreground">
                  - ₹{calculationResult.billDiscountAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Round-Off Toggle Row */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none text-muted-foreground">
                <input
                  type="checkbox"
                  checked={autoRoundOff}
                  onChange={(e) => setAutoRoundOff(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-0"
                />
                <span>Auto Round-Off</span>
              </label>
              <span className="text-muted-foreground">
                {calculationResult.roundOffAmount > 0 ? '+' : ''}₹
                {calculationResult.roundOffAmount.toFixed(2)}
              </span>
            </div>

            {/* Grand Total */}
            <div className="border-t border-border pt-3 flex justify-between items-center text-base font-bold text-foreground font-sans">
              <span>Grand Total:</span>
              <span className="font-mono text-xl text-primary">
                ₹{calculationResult.finalTotal.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Payment Mode & Amount Received */}
          <div className="p-4 bg-secondary/30 rounded-xl border border-border/70 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentTypeId}
                  onChange={(e) => setPaymentTypeId(Number(e.target.value))}
                  className="w-full bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary"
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
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Received Amount (₹)
                  </label>
                  <button
                    type="button"
                    onClick={handleFullPaid}
                    className="text-[10px] text-primary hover:underline font-semibold"
                  >
                    Full Paid
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-1.5 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-border/50 text-xs">
              <span className="text-muted-foreground font-medium">Balance Due:</span>
              <span
                className={`font-mono font-bold text-sm ${
                  calculationResult.balanceDue > 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                ₹{calculationResult.balanceDue.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
