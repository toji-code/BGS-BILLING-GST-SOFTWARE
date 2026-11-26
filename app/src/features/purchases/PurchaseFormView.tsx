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
import { GST_STATE_MAP } from '../../types/party';
import {
  calculateInvoice,
  calculateLineItem,
  LineItemInput,
  round2,
} from '../../utils/gst-calculator';
import { Item } from '../../types/item';

interface PurchaseFormViewProps {
  onClose: () => void;
  onSuccess?: () => void;
  initialDocType?: number;
}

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

  // Header State
  const [selectedPartyId, setSelectedPartyId] = useState<number | null>(null);
  const [supplierName, setSupplierName] = useState<string>('');
  const [supplierPhone, setSupplierPhone] = useState<string>('');
  const [supplierAddress, setSupplierAddress] = useState<string>('');
  const [supplierGstin, setSupplierGstin] = useState<string>('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState<string>('');
  const [supplierInvoiceDate, setSupplierInvoiceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [placeOfSupply, setPlaceOfSupply] = useState<string>('29-Karnataka');
  const [storeId, setStoreId] = useState<number>(1);
  const [txnDate, setTxnDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentTypeId, setPaymentTypeId] = useState<number>(1);
  const [itcApplicable, setItcApplicable] = useState<number>(1);
  const [reverseCharge, setReverseCharge] = useState<number>(0);
  const [updatePurchasePrice, setUpdatePurchasePrice] = useState<boolean>(true);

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
      lineitem_tax_type: 1, // Exclusive
      cess_percent: 0,
      cess_per_unit: 0,
      hsn_sac_code: '',
      unit_name: 'PCS',
      lineitem_unit_id: 1,
      batch_number: '',
      serial_numbers: [],
    },
  ]);

  // Additional Charges state
  const [additionalCharges, setAdditionalCharges] = useState<
    { name: string; baseAmount: number; taxRatePercent: number }[]
  >([]);

  // Bill level discount and roundoff
  const [billDiscountPercent, setBillDiscountPercent] = useState<number>(0);
  const [billDiscountAmount, setBillDiscountAmount] = useState<number>(0);
  const [autoRoundOff, setAutoRoundOff] = useState<boolean>(true);
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [terms, setTerms] = useState<string>('Goods received in good condition.');

  // UI state for search dropdowns
  const [partySearchOpen, setPartySearchOpen] = useState(false);
  const [itemSearchIndex, setItemSearchIndex] = useState<number | null>(null);
  const [activeSerialLineIndex, setActiveSerialLineIndex] = useState<number | null>(null);
  const [serialInputText, setSerialInputText] = useState<string>('');

  useEffect(() => {
    loadParties();
    loadItems();
    loadStores();
    loadTaxCodes();
    loadPaymentTypes();
  }, [loadParties, loadItems, loadStores, loadTaxCodes, loadPaymentTypes]);

  useEffect(() => {
    if (activeCompany?.state) {
      setPlaceOfSupply(activeCompany.state);
    }
  }, [activeCompany]);

  // Determine if Inter-State
  const companyState = activeCompany?.state || '29-Karnataka';
  const isInterState = useMemo(() => {
    const compCode = companyState.split('-')[0].trim();
    const posCode = placeOfSupply.split('-')[0].trim();
    return compCode !== posCode;
  }, [companyState, placeOfSupply]);

  // Calculate live totals using deterministic gst-calculator
  const invoiceCalculation = useMemo(() => {
    const calcLines: LineItemInput[] = lineItems.map((l) => ({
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

    return calculateInvoice({
      lineItems: calcLines,
      additionalCharges,
      billDiscountPercent,
      billDiscountAmount,
      autoRoundOff,
      isInterState,
    });
  }, [
    lineItems,
    additionalCharges,
    billDiscountPercent,
    billDiscountAmount,
    autoRoundOff,
    isInterState,
  ]);

  // Sync amountPaid when switching to default full paid or unpaid
  const handleSetPaidFull = () => {
    setAmountPaid(invoiceCalculation.finalTotal);
  };
  const handleSetUnpaid = () => {
    setAmountPaid(0);
  };

  // Party selection handler
  const handleSelectParty = (p: any) => {
    setSelectedPartyId(p.name_id || null);
    setSupplierName(p.full_name || '');
    setSupplierPhone(p.phone_number || '');
    setSupplierAddress(p.address || '');
    setSupplierGstin(p.name_gstin_number || '');
    if (p.name_state) {
      setPlaceOfSupply(p.name_state);
    }
    setPartySearchOpen(false);
  };

  // Item selection handler for a line
  const handleSelectItem = (idx: number, item: Item) => {
    const updated = [...lineItems];
    const taxRate = item.tax_rate || 0;
    const taxId = item.item_tax_id || 1;

    updated[idx] = {
      ...updated[idx],
      item_id: item.item_id,
      item_name: item.item_name,
      hsn_sac_code: item.item_hsn_sac_code || '',
      priceperunit: item.item_purchase_unit_price || item.item_sale_unit_price || 0,
      tax_rate: taxRate,
      lineitem_tax_id: taxId,
      unit_name: item.base_unit_name || 'PCS',
      lineitem_unit_id: item.base_unit_id || 1,
      lineitem_tax_type: item.item_tax_type === 2 ? 2 : 1,
    };

    setLineItems(updated);
    setItemSearchIndex(null);
  };

  const handleUpdateLine = (idx: number, field: keyof CreateLineItemInput, value: any) => {
    const updated = [...lineItems];
    updated[idx] = { ...updated[idx], [field]: value };

    // If changing tax_id, sync tax_rate
    if (field === 'lineitem_tax_id') {
      const code = taxCodes.find((t) => t.tax_code_id === Number(value));
      if (code) {
        updated[idx].tax_rate = code.tax_rate;
      }
    }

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
        batch_number: '',
        serial_numbers: [],
      },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    if (lineItems.length === 1) {
      setLineItems([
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
          batch_number: '',
          serial_numbers: [],
        },
      ]);
      return;
    }
    setLineItems(lineItems.filter((_, i) => i !== idx));
  };

  // Serials Entry Modal Handler
  const openSerialModal = (idx: number) => {
    setActiveSerialLineIndex(idx);
    setSerialInputText((lineItems[idx].serial_numbers || []).join('\n'));
  };

  const saveSerials = () => {
    if (activeSerialLineIndex !== null) {
      const list = serialInputText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      handleUpdateLine(activeSerialLineIndex, 'serial_numbers', list);
      // Auto update line quantity if serials entered
      if (list.length > 0) {
        handleUpdateLine(activeSerialLineIndex, 'quantity', list.length);
      }
    }
    setActiveSerialLineIndex(null);
    setSerialInputText('');
  };

  const handleSavePurchase = async (shouldPrint: boolean = false) => {
    // Basic validation
    if (!supplierName.trim()) {
      alert('Please enter or select a Supplier Name');
      return;
    }
    const validLines = lineItems.filter((l) => l.item_name.trim().length > 0);
    if (validLines.length === 0) {
      alert('Please add at least one item with a valid name.');
      return;
    }

    const payload: CreatePurchaseTransactionInput = {
      txn_type: docType as any,
      txn_name_id: selectedPartyId,
      supplier_name: supplierName.trim(),
      supplier_phone: supplierPhone.trim(),
      supplier_address: supplierAddress.trim(),
      supplier_gstin: supplierGstin.trim(),
      supplier_invoice_number: supplierInvoiceNumber.trim(),
      supplier_invoice_date: supplierInvoiceDate.trim(),
      txn_itc_applicable: itcApplicable,
      txn_reverse_charge: reverseCharge,
      store_id: storeId,
      txn_date: txnDate,
      txn_due_date: dueDate,
      txn_place_of_supply: placeOfSupply,
      txn_payment_type_id: paymentTypeId,
      amount_paid: docType === TXN_TYPE_PURCHASE_ORDER ? 0 : amountPaid,
      bill_discount_percent: billDiscountPercent,
      bill_discount_amount: billDiscountAmount,
      auto_round_off: autoRoundOff,
      update_purchase_price: updatePurchasePrice,
      additional_charges: additionalCharges,
      txn_notes: notes,
      txn_terms: terms,
      line_items: validLines,
    };

    const createdTxn = await createTransaction(payload);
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
        return 'Create Purchase Order';
      case TXN_TYPE_PURCHASE_RETURN:
        return 'Create Debit Note / Purchase Return';
      case TXN_TYPE_PURCHASE_BILL:
      default:
        return 'Create Purchase Bill';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col overflow-hidden animate-in fade-in duration-150">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-6 py-3.5 border-b border-border bg-card/60 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-base font-bold text-foreground flex items-center gap-2">
              <span>{getDocTitle()}</span>
              {docType === TXN_TYPE_PURCHASE_BILL && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-md">
                  Inward Supply
                </span>
              )}
            </h1>
            <p className="text-xs text-muted-foreground">
              Warehouse &bull; {stores.find((s) => s.store_id === storeId)?.store_name || 'Main'} &bull;{' '}
              {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSavePurchase(false)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 shadow-sm transition-all"
          >
            <Save className="w-4 h-4" />
            Save [F6]
          </button>
          <button
            onClick={() => handleSavePurchase(true)}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground text-xs font-semibold rounded-xl hover:bg-secondary/80 border border-border shadow-sm transition-all"
          >
            <Printer className="w-4 h-4" />
            Save & Print [Ctrl+P]
          </button>
        </div>
      </div>

      {/* Main Form Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-muted/20">
        {/* Top Section: Supplier Details + Invoice & Warehouse Meta */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Supplier Card */}
          <div className="lg:col-span-7 bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Building className="w-4 h-4 text-primary" />
                <span>Supplier Details</span>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPartySearchOpen(!partySearchOpen)}
                  className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" />
                  Select Registered Party
                </button>
                {partySearchOpen && (
                  <div className="absolute right-0 top-6 z-30 w-72 bg-card border border-border rounded-xl shadow-xl p-2 max-h-60 overflow-y-auto">
                    <div className="text-[11px] font-semibold text-muted-foreground px-2 py-1">
                      Choose Supplier / Party
                    </div>
                    {parties.map((p) => (
                      <button
                        key={p.name_id}
                        type="button"
                        onClick={() => handleSelectParty(p)}
                        className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-muted flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-foreground">{p.full_name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {p.phone_number || p.name_gstin_number || 'No contact'}
                          </div>
                        </div>
                        <div className="text-right text-[11px] font-mono">
                          ₹{p.amount?.toFixed(2) || '0.00'}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. Acme Components Ltd"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier Phone
                </label>
                <input
                  type="text"
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                  placeholder="10-digit phone"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier GSTIN
                </label>
                <input
                  type="text"
                  value={supplierGstin}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setSupplierGstin(val);
                    if (val.length >= 2) {
                      const code = val.slice(0, 2);
                      const matched = Object.entries(GST_STATE_MAP).find(
                        ([c]) => c === code
                      );
                      if (matched) {
                        setPlaceOfSupply(`${matched[0]}-${matched[1]}`);
                      }
                    }
                  }}
                  placeholder="29AAAAA0000A1Z5"
                  maxLength={15}
                  className="w-full mt-1 px-3 py-2 text-xs font-mono bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Place of Supply (State)
                </label>
                <select
                  value={placeOfSupply}
                  onChange={(e) => setPlaceOfSupply(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {Object.entries(GST_STATE_MAP).map(([code, name]) => (
                    <option key={code} value={`${code}-${name}`}>
                      {code} - {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier Address
                </label>
                <input
                  type="text"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  placeholder="Billing address of supplier"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </div>

          {/* Vouchers & Warehouse Meta Card */}
          <div className="lg:col-span-5 bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Calendar className="w-4 h-4 text-primary" />
                <span>Invoice & Warehouse</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Warehouse className="w-4 h-4 text-muted-foreground" />
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(Number(e.target.value))}
                  className="text-xs bg-muted/60 border border-border rounded-lg px-2 py-1 font-medium focus:outline-none"
                >
                  {stores.map((s) => (
                    <option key={s.store_id} value={s.store_id}>
                      {s.store_name} ({s.store_code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Bill / Voucher Date
                </label>
                <input
                  type="date"
                  value={txnDate}
                  onChange={(e) => setTxnDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Payment Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier Invoice #
                </label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-9901"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground">
                  Supplier Invoice Date
                </label>
                <input
                  type="date"
                  value={supplierInvoiceDate}
                  onChange={(e) => setSupplierInvoiceDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            {/* ITC & Price update flags */}
            <div className="pt-2 border-t border-border/60 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                  ITC Eligibility
                </label>
                <select
                  value={itcApplicable}
                  onChange={(e) => setItcApplicable(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs bg-background border border-border rounded-lg"
                >
                  <option value={1}>Eligible for ITC</option>
                  <option value={0}>Ineligible / Blocked (Sec 17(5))</option>
                </select>
              </div>

              <div className="flex flex-col justify-end space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={updatePurchasePrice}
                    onChange={(e) => setUpdatePurchasePrice(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-0"
                  />
                  <span>Update item purchase cost</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={reverseCharge === 1}
                    onChange={(e) => setReverseCharge(e.target.checked ? 1 : 0)}
                    className="rounded border-border text-primary focus:ring-0"
                  />
                  <span>Reverse Charge (RCM)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Section: Line Items Table */}
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-muted/30">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Items & Materials</span>
              <span className="text-xs text-muted-foreground">({lineItems.length} lines)</span>
            </div>
            <button
              type="button"
              onClick={handleAddLine}
              className="flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Row [Ctrl+N]
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-2.5 px-3 w-8 text-center">#</th>
                  <th className="py-2.5 px-3 min-w-[200px]">Item Description</th>
                  <th className="py-2.5 px-3 w-28">HSN/SAC</th>
                  <th className="py-2.5 px-3 w-24">Qty & Unit</th>
                  <th className="py-2.5 px-3 w-28">Purchase Rate (₹)</th>
                  <th className="py-2.5 px-3 w-24">Disc %</th>
                  <th className="py-2.5 px-3 w-28">GST Slab</th>
                  <th className="py-2.5 px-3 w-32">Batch / Serials</th>
                  <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                  <th className="py-2.5 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {lineItems.map((line, idx) => {
                  const lineCalc = invoiceCalculation.lines[idx] || {
                    taxableAmount: 0,
                    lineTotal: 0,
                  };

                  return (
                    <tr key={idx} className="hover:bg-muted/20 transition-colors">
                      <td className="py-2 px-3 text-center text-muted-foreground font-medium">
                        {idx + 1}
                      </td>

                      {/* Item Description with quick lookup */}
                      <td className="py-2 px-3 relative">
                        <div className="relative">
                          <input
                            type="text"
                            value={line.item_name}
                            onChange={(e) => handleUpdateLine(idx, 'item_name', e.target.value)}
                            onFocus={() => setItemSearchIndex(idx)}
                            placeholder="Type or pick item..."
                            className="w-full px-2.5 py-1.5 text-xs bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </div>

                        {itemSearchIndex === idx && (
                          <div className="absolute left-3 top-10 z-30 w-80 bg-card border border-border rounded-xl shadow-xl p-1.5 max-h-56 overflow-y-auto">
                            <div className="flex justify-between items-center px-2 py-1 text-[11px] font-semibold text-muted-foreground border-b border-border/60 mb-1">
                              <span>Select Item from Catalog</span>
                              <button
                                type="button"
                                onClick={() => setItemSearchIndex(null)}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                &times;
                              </button>
                            </div>
                            {items
                              .filter((it) =>
                                it.item_name
                                  .toLowerCase()
                                  .includes((line.item_name || '').toLowerCase())
                              )
                              .slice(0, 10)
                              .map((item) => (
                                <button
                                  key={item.item_id}
                                  type="button"
                                  onClick={() => handleSelectItem(idx, item)}
                                  className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-muted flex items-center justify-between transition-colors"
                                >
                                  <div>
                                    <div className="font-semibold text-foreground">
                                      {item.item_name}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground">
                                      HSN: {item.item_hsn_sac_code || 'None'} &bull; Stock:{' '}
                                      {item.item_stock_quantity} {item.base_unit_name || 'PCS'}
                                    </div>
                                  </div>
                                  <div className="text-right text-[11px] font-mono">
                                    ₹
                                    {(
                                      item.item_purchase_unit_price ||
                                      item.item_sale_unit_price ||
                                      0
                                    ).toFixed(2)}
                                  </div>
                                </button>
                              ))}
                          </div>
                        )}
                      </td>

                      {/* HSN */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={line.hsn_sac_code || ''}
                          onChange={(e) => handleUpdateLine(idx, 'hsn_sac_code', e.target.value)}
                          placeholder="HSN"
                          className="w-full px-2 py-1.5 text-xs font-mono bg-background border border-border rounded-lg focus:outline-none"
                        />
                      </td>

                      {/* Qty & Unit */}
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            value={line.quantity}
                            onChange={(e) =>
                              handleUpdateLine(idx, 'quantity', Number(e.target.value))
                            }
                            className="w-16 px-2 py-1.5 text-xs text-right font-semibold bg-background border border-border rounded-lg focus:outline-none"
                          />
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {line.unit_name || 'PCS'}
                          </span>
                        </div>
                      </td>

                      {/* Purchase Rate */}
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.priceperunit}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'priceperunit', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 text-xs text-right font-mono bg-background border border-border rounded-lg focus:outline-none"
                        />
                      </td>

                      {/* Discount % */}
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={line.discount_percent || 0}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'discount_percent', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 text-xs text-right bg-background border border-border rounded-lg focus:outline-none"
                        />
                      </td>

                      {/* GST Slab */}
                      <td className="py-2 px-3">
                        <select
                          value={line.lineitem_tax_id || 1}
                          onChange={(e) =>
                            handleUpdateLine(idx, 'lineitem_tax_id', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 text-xs bg-background border border-border rounded-lg focus:outline-none"
                        >
                          {taxCodes.map((tc) => (
                            <option key={tc.tax_code_id} value={tc.tax_code_id}>
                              {tc.tax_code_name} ({tc.tax_rate}%)
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Batch & Serials Input */}
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={line.batch_number || ''}
                            onChange={(e) =>
                              handleUpdateLine(idx, 'batch_number', e.target.value)
                            }
                            placeholder="Batch #"
                            className="w-20 px-1.5 py-1 text-[11px] font-mono bg-background border border-border rounded"
                          />
                          <button
                            type="button"
                            onClick={() => openSerialModal(idx)}
                            title="Enter Serial Numbers / IMEIs"
                            className={`p-1 rounded text-[10px] font-medium border flex items-center gap-1 ${
                              (line.serial_numbers || []).length > 0
                                ? 'bg-primary/10 text-primary border-primary/30'
                                : 'bg-muted text-muted-foreground border-border'
                            }`}
                          >
                            <Barcode className="w-3.5 h-3.5" />
                            <span>{(line.serial_numbers || []).length}</span>
                          </button>
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className="py-2 px-3 text-right font-bold text-foreground font-mono">
                        ₹{(lineCalc.lineTotal || 0).toFixed(2)}
                      </td>

                      {/* Delete Row */}
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          className="text-muted-foreground hover:text-rose-500 p-1 rounded transition-colors"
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

        {/* Bottom Section: Notes & Live Totals */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Notes & Terms */}
          <div className="lg:col-span-7 bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">
                Terms and Conditions
              </label>
              <textarea
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                rows={2}
                className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">
                Internal Remarks / Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Optional supplier reference or order remarks..."
                className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Calculations & Payment Box */}
          <div className="lg:col-span-5 bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Taxable Amount (Subtotal):</span>
                <span className="font-mono font-medium text-foreground">
                  ₹{invoiceCalculation.subtotalTaxable.toFixed(2)}
                </span>
              </div>

              {!isInterState ? (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>CGST:</span>
                    <span className="font-mono font-medium text-foreground">
                      ₹{invoiceCalculation.totalCgst.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>SGST:</span>
                    <span className="font-mono font-medium text-foreground">
                      ₹{invoiceCalculation.totalSgst.toFixed(2)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-muted-foreground">
                  <span>IGST:</span>
                  <span className="font-mono font-medium text-foreground">
                    ₹{invoiceCalculation.totalIgst.toFixed(2)}
                  </span>
                </div>
              )}

              {/* Bill Discount */}
              <div className="flex items-center justify-between text-muted-foreground pt-1 border-t border-border/60">
                <span className="flex items-center gap-1">Discount (%):</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={billDiscountPercent}
                    onChange={(e) => setBillDiscountPercent(Number(e.target.value))}
                    className="w-16 px-2 py-1 text-xs text-right bg-background border border-border rounded"
                  />
                  <span className="font-mono font-medium text-rose-500">
                    -₹{invoiceCalculation.billDiscountAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Round Off */}
              <div className="flex items-center justify-between text-muted-foreground">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoRoundOff}
                    onChange={(e) => setAutoRoundOff(e.target.checked)}
                    className="rounded border-border text-primary"
                  />
                  <span>Auto Round Off</span>
                </label>
                <span className="font-mono">
                  {invoiceCalculation.roundOffAmount >= 0 ? '+' : ''}
                  ₹{invoiceCalculation.roundOffAmount.toFixed(2)}
                </span>
              </div>

              {/* Grand Total */}
              <div className="flex justify-between items-center pt-2 border-t-2 border-border font-bold text-sm text-foreground">
                <span>Grand Total:</span>
                <span className="font-mono text-base text-primary">
                  ₹{invoiceCalculation.finalTotal.toFixed(2)}
                </span>
              </div>

              {/* Payment Details for Bills */}
              {docType === TXN_TYPE_PURCHASE_BILL && (
                <div className="pt-3 border-t border-border/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">Payment Mode:</span>
                    <select
                      value={paymentTypeId}
                      onChange={(e) => setPaymentTypeId(Number(e.target.value))}
                      className="px-2 py-1 text-xs bg-muted/60 border border-border rounded-lg"
                    >
                      {paymentTypes.map((pt) => (
                        <option key={pt.payment_type_id} value={pt.payment_type_id}>
                          {pt.payment_type_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Amount Paid:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(Number(e.target.value))}
                        className="w-28 px-2 py-1 text-xs text-right font-mono bg-background border border-border rounded-lg font-semibold"
                      />
                      <button
                        type="button"
                        onClick={handleSetPaidFull}
                        className="px-2 py-0.5 text-[10px] bg-emerald-500/10 text-emerald-600 rounded font-medium hover:bg-emerald-500/20"
                      >
                        Full
                      </button>
                      <button
                        type="button"
                        onClick={handleSetUnpaid}
                        className="px-2 py-0.5 text-[10px] bg-rose-500/10 text-rose-600 rounded font-medium hover:bg-rose-500/20"
                      >
                        Zero
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between text-xs font-bold text-rose-600 pt-1">
                    <span>Balance Due (Payable):</span>
                    <span className="font-mono">
                      ₹{Math.max(0, invoiceCalculation.finalTotal - amountPaid).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Serials Input Modal */}
      {activeSerialLineIndex !== null && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl p-5 max-w-md w-full space-y-4">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Barcode className="w-4 h-4 text-primary" />
                Serial Numbers / IMEIs
              </h3>
              <button
                type="button"
                onClick={() => setActiveSerialLineIndex(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter serial numbers or barcode scan values (one per line or comma-separated).
            </p>
            <textarea
              rows={6}
              value={serialInputText}
              onChange={(e) => setSerialInputText(e.target.value)}
              placeholder="SN0010928&#10;SN0010929&#10;SN0010930"
              className="w-full font-mono text-xs px-3 py-2 bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveSerialLineIndex(null)}
                className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSerials}
                className="px-4 py-1.5 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
