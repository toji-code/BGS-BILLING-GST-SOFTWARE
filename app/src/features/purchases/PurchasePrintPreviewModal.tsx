import React, { useState } from 'react';
import {
  Printer,
  X,
  FileText,
  Receipt,
  Download,
  Building,
  CheckCircle,
} from 'lucide-react';
import {
  PurchaseTransaction,
  TXN_TYPE_PURCHASE_BILL,
  TXN_TYPE_PURCHASE_ORDER,
  TXN_TYPE_PURCHASE_RETURN,
} from '../../types/purchase';
import { numberToWordsINR } from '../../utils/gst-calculator';
import { useCompanyStore } from '../../store/company.store';

interface PurchasePrintPreviewModalProps {
  transaction: PurchaseTransaction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PurchasePrintPreviewModal: React.FC<PurchasePrintPreviewModalProps> = ({
  transaction,
  isOpen,
  onClose,
}) => {
  const [printFormat, setPrintFormat] = useState<'a4' | 'thermal'>('a4');
  const [isPrinting, setIsPrinting] = useState(false);
  const { activeCompany } = useCompanyStore();

  if (!isOpen || !transaction) return null;

  const getDocTitle = (type: number) => {
    switch (type) {
      case TXN_TYPE_PURCHASE_ORDER:
        return 'PURCHASE ORDER';
      case TXN_TYPE_PURCHASE_RETURN:
        return 'DEBIT NOTE / PURCHASE RETURN';
      case TXN_TYPE_PURCHASE_BILL:
      default:
        return 'PURCHASE BILL / INVOICE';
    }
  };

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const isThermal = printFormat === 'thermal';
      const containerId = isThermal ? 'printable-thermal-doc' : 'printable-document';
      const container = document.getElementById(containerId);

      if (container && window.api?.printHtml) {
        const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
          .map((el) => el.outerHTML)
          .join('\n');

        const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${getDocTitle(transaction.txn_type)} - ${transaction.txn_ref_number_char}</title>
  ${styles}
  <style>
    @page {
      size: ${isThermal ? '80mm auto' : 'A4'};
      margin: ${isThermal ? '0' : '8mm'};
    }
    body {
      margin: 0;
      padding: ${isThermal ? '2mm' : '0'};
      background-color: #ffffff !important;
      color: #000000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      display: flex;
      justify-content: center;
    }
    #printable-document, #printable-thermal-doc {
      box-shadow: none !important;
      border: ${isThermal ? 'none' : '1px solid #cbd5e1'} !important;
      margin: 0 !important;
      width: 100% !important;
    }
  </style>
</head>
<body>
  ${container.outerHTML}
</body>
</html>`;

        await window.api.printHtml(html, {
          isThermal,
          silent: false,
        });
      } else {
        window.print();
      }
    } catch (err) {
      console.error('[PurchasePrintPreview] Native print failed, falling back to window.print:', err);
      window.print();
    } finally {
      setIsPrinting(false);
    }
  };

  const isInterState = (transaction.txn_igst_amount || 0) > 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-card border border-border shadow-2xl rounded-2xl flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* Top Action Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-border bg-secondary/40 select-none">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Document Preview & Print: {transaction.txn_ref_number_char}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {getDocTitle(transaction.txn_type)} &bull; Date: {transaction.txn_date}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-muted p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                onClick={() => setPrintFormat('a4')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  printFormat === 'a4'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Standard (A4)
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('thermal')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  printFormat === 'thermal'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Thermal (3-inch)
              </button>
            </div>

            <button
              onClick={handlePrint}
              disabled={isPrinting}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-50 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              {isPrinting ? 'Printing...' : 'Print'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Preview Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-muted/30">
          {printFormat === 'a4' ? (
            /* A4 Document Template */
            <div
              id="printable-document"
              className="max-w-[210mm] mx-auto bg-white text-slate-900 border border-slate-300 shadow-md p-8 text-xs font-sans rounded-sm"
              style={{ minHeight: '297mm' }}
            >
              {/* Header: Company & Title */}
              <div className="flex justify-between items-start border-b border-slate-300 pb-4 mb-4">
                <div className="max-w-[60%]">
                  <h1 className="text-xl font-bold text-slate-900 uppercase tracking-tight">
                    {activeCompany?.name || 'MY BUSINESS'}
                  </h1>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                    {activeCompany?.phone && <span>Phone: {activeCompany.phone}</span>}
                    {activeCompany?.gstin && (
                      <span className="font-semibold text-slate-800">
                        GSTIN: {activeCompany.gstin}
                      </span>
                    )}
                    {activeCompany?.state && <span>State: {activeCompany.state}</span>}
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-block px-3 py-1 bg-slate-900 text-white font-bold text-sm tracking-wide uppercase rounded">
                    {getDocTitle(transaction.txn_type)}
                  </div>
                  <div className="mt-3 space-y-1 text-slate-700">
                    <p>
                      <span className="text-slate-500">Reference ID:</span>{' '}
                      <span className="font-bold text-slate-900">
                        {transaction.txn_ref_number_char}
                      </span>
                    </p>
                    <p>
                      <span className="text-slate-500">Date:</span>{' '}
                      <span className="font-semibold">{transaction.txn_date}</span>
                    </p>
                    {transaction.supplier_invoice_number && (
                      <p>
                        <span className="text-slate-500">Supplier Inv #:</span>{' '}
                        <span className="font-semibold">
                          {transaction.supplier_invoice_number}
                        </span>
                      </p>
                    )}
                    {transaction.supplier_invoice_date && (
                      <p>
                        <span className="text-slate-500">Supplier Inv Date:</span>{' '}
                        <span>{transaction.supplier_invoice_date}</span>
                      </p>
                    )}
                    {transaction.store_name && (
                      <p>
                        <span className="text-slate-500">Warehouse:</span>{' '}
                        <span className="font-medium">{transaction.store_name}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Supplier Info & ITC Status */}
              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3 mb-4 bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                    SUPPLIER DETAILS
                  </h3>
                  <p className="font-bold text-slate-900 text-sm">
                    {transaction.supplier_name || 'Cash Supplier'}
                  </p>
                  {transaction.supplier_address && (
                    <p className="text-slate-600 text-[11px] mt-0.5 whitespace-pre-line">
                      {transaction.supplier_address}
                    </p>
                  )}
                  {transaction.supplier_phone && (
                    <p className="text-slate-600 text-[11px] mt-0.5">
                      Phone: {transaction.supplier_phone}
                    </p>
                  )}
                  {transaction.supplier_gstin && (
                    <p className="font-semibold text-slate-800 text-[11px] mt-0.5">
                      GSTIN: {transaction.supplier_gstin}
                    </p>
                  )}
                </div>

                <div className="text-right flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                      TAXATION & GST COMPLIANCE
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Place of Supply:{' '}
                      <span className="font-semibold text-slate-900">
                        {transaction.txn_place_of_supply || 'Intra-State'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Tax Type:{' '}
                      <span className="font-semibold text-slate-900">
                        {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600">
                      ITC Eligibility:{' '}
                      <span
                        className={`font-semibold ${
                          transaction.txn_itc_applicable === 1
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {transaction.txn_itc_applicable === 1
                          ? 'Eligible for ITC'
                          : 'Ineligible / Blocked (Sec 17(5))'}
                      </span>
                    </p>
                  </div>
                  {transaction.converted_from_ref_number && (
                    <p className="text-[11px] text-blue-700 font-medium mt-2">
                      Generated from PO: {transaction.converted_from_ref_number}
                    </p>
                  )}
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full border-collapse border border-slate-300 text-[11px] mb-4">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold">
                    <th className="border border-slate-300 px-2 py-1.5 text-center w-8">#</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Item Description</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center w-20">HSN/SAC</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-16">Qty</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-20">Rate</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-16">Disc</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-20">Taxable</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-14">GST %</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right w-24">Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {transaction.line_items.map((item, idx) => (
                    <tr key={idx} className="border-b border-slate-200 hover:bg-slate-50/50">
                      <td className="border border-slate-300 px-2 py-1 text-center text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1">
                        <div className="font-medium text-slate-900">{item.item_name}</div>
                        {(item.batch_number || (item.serial_numbers && item.serial_numbers.length > 0)) && (
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {item.batch_number && (
                              <span>Batch: {item.batch_number} </span>
                            )}
                            {item.serial_numbers && item.serial_numbers.length > 0 && (
                              <span>SN: {item.serial_numbers.join(', ')}</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[10px] text-slate-600">
                        {item.hsn_sac_code || '-'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-medium">
                        {item.quantity} {item.unit_name || ''}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right">
                        ₹{(item.priceperunit || 0).toFixed(2)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right text-slate-600">
                        {item.discount_amount > 0
                          ? `₹${item.discount_amount.toFixed(2)}`
                          : '-'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-medium">
                        ₹{(item.lineitem_taxable_amount || 0).toFixed(2)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right text-slate-600">
                        {item.tax_rate}%
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-bold text-slate-900">
                        ₹{(item.total_amount || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Bottom Summary & Tax Calculation */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Left: Notes, Terms, Amount in Words */}
                <div className="flex flex-col justify-between border border-slate-300 rounded p-3 bg-slate-50/50">
                  <div>
                    <h4 className="font-bold text-slate-700 text-[10px] uppercase mb-1">
                      AMOUNT IN WORDS
                    </h4>
                    <p className="font-semibold text-slate-900 capitalize text-[11px]">
                      {numberToWordsINR(transaction.txn_total_amount)}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200">
                    {transaction.txn_notes && (
                      <p className="text-[10px] text-slate-600">
                        <span className="font-bold">Notes:</span> {transaction.txn_notes}
                      </p>
                    )}
                    {transaction.txn_terms && (
                      <p className="text-[10px] text-slate-600 mt-1">
                        <span className="font-bold">Terms:</span> {transaction.txn_terms}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Calculations Table */}
                <div className="border border-slate-300 rounded overflow-hidden">
                  <table className="w-full text-[11px]">
                    <tbody>
                      <tr className="border-b border-slate-200">
                        <td className="px-3 py-1 text-slate-600">Sub Total / Taxable:</td>
                        <td className="px-3 py-1 text-right font-medium text-slate-900">
                          ₹
                          {(
                            transaction.txn_total_amount -
                            (transaction.txn_tax_amount || 0) +
                            (transaction.txn_discount_amount || 0)
                          ).toFixed(2)}
                        </td>
                      </tr>
                      {transaction.txn_discount_amount > 0 && (
                        <tr className="border-b border-slate-200 text-rose-600">
                          <td className="px-3 py-1">Discount:</td>
                          <td className="px-3 py-1 text-right font-medium">
                            -₹{transaction.txn_discount_amount.toFixed(2)}
                          </td>
                        </tr>
                      )}
                      {!isInterState ? (
                        <>
                          <tr className="border-b border-slate-200">
                            <td className="px-3 py-1 text-slate-600">CGST Amount:</td>
                            <td className="px-3 py-1 text-right font-medium text-slate-900">
                              ₹{(transaction.txn_cgst_amount || 0).toFixed(2)}
                            </td>
                          </tr>
                          <tr className="border-b border-slate-200">
                            <td className="px-3 py-1 text-slate-600">SGST Amount:</td>
                            <td className="px-3 py-1 text-right font-medium text-slate-900">
                              ₹{(transaction.txn_sgst_amount || 0).toFixed(2)}
                            </td>
                          </tr>
                        </>
                      ) : (
                        <tr className="border-b border-slate-200">
                          <td className="px-3 py-1 text-slate-600">IGST Amount:</td>
                          <td className="px-3 py-1 text-right font-medium text-slate-900">
                            ₹{(transaction.txn_igst_amount || 0).toFixed(2)}
                          </td>
                        </tr>
                      )}
                      {transaction.txn_cess_amount > 0 && (
                        <tr className="border-b border-slate-200">
                          <td className="px-3 py-1 text-slate-600">Cess Amount:</td>
                          <td className="px-3 py-1 text-right font-medium text-slate-900">
                            ₹{(transaction.txn_cess_amount || 0).toFixed(2)}
                          </td>
                        </tr>
                      )}
                      {transaction.txn_round_off_amount !== 0 && (
                        <tr className="border-b border-slate-200 text-slate-500">
                          <td className="px-3 py-1">Round Off:</td>
                          <td className="px-3 py-1 text-right">
                            {transaction.txn_round_off_amount > 0 ? '+' : ''}
                            ₹{transaction.txn_round_off_amount.toFixed(2)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-slate-100 font-bold text-slate-900 text-sm">
                        <td className="px-3 py-2">Grand Total:</td>
                        <td className="px-3 py-2 text-right">
                          ₹{transaction.txn_total_amount.toFixed(2)}
                        </td>
                      </tr>
                      <tr className="border-t border-slate-200 text-emerald-700 font-medium">
                        <td className="px-3 py-1">Amount Paid:</td>
                        <td className="px-3 py-1 text-right">
                          ₹{(transaction.txn_cash_amount || 0).toFixed(2)}
                        </td>
                      </tr>
                      <tr className="font-bold text-rose-700 bg-rose-50/50">
                        <td className="px-3 py-1">Balance Payable:</td>
                        <td className="px-3 py-1 text-right">
                          ₹{(transaction.txn_balance_amount || 0).toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Authorized Signatory */}
              <div className="flex justify-between items-end pt-8 mt-4 border-t border-slate-200 text-[11px] text-slate-600">
                <div>
                  <p>Receiver / Goods Checked By</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800">{activeCompany?.name}</p>
                  <div className="h-12"></div>
                  <p className="border-t border-slate-400 pt-1 font-medium">
                    Authorized Signatory
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Thermal (3-inch) Template */
            <div
              id="printable-thermal-doc"
              className="w-[80mm] mx-auto bg-white text-slate-900 border border-slate-300 shadow-md p-4 text-[11px] font-mono rounded-sm"
            >
              <div className="text-center pb-2 border-b border-dashed border-slate-400">
                <h2 className="font-bold text-sm uppercase">
                  {activeCompany?.name || 'MY BUSINESS'}
                </h2>
                {activeCompany?.phone && <p className="text-[10px]">Ph: {activeCompany.phone}</p>}
                {activeCompany?.gstin && (
                  <p className="text-[10px] font-bold">GSTIN: {activeCompany.gstin}</p>
                )}
                <div className="font-bold text-xs mt-1 border-t border-b border-slate-300 py-0.5 uppercase">
                  {getDocTitle(transaction.txn_type)}
                </div>
              </div>

              <div className="py-2 text-[10px] border-b border-dashed border-slate-400 space-y-0.5">
                <p>
                  <span className="font-bold">Doc #:</span> {transaction.txn_ref_number_char}
                </p>
                <p>
                  <span className="font-bold">Date:</span> {transaction.txn_date}
                </p>
                <p>
                  <span className="font-bold">Supplier:</span>{' '}
                  {transaction.supplier_name || 'Cash'}
                </p>
                {transaction.supplier_gstin && <p>GST: {transaction.supplier_gstin}</p>}
                {transaction.supplier_invoice_number && (
                  <p>Supplier Inv: {transaction.supplier_invoice_number}</p>
                )}
              </div>

              <div className="py-2 border-b border-dashed border-slate-400">
                <table className="w-full text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-300 font-bold">
                      <th className="text-left">Item</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Rate</th>
                      <th className="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transaction.line_items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-0.5 max-w-[120px] truncate">{item.item_name}</td>
                        <td className="py-0.5 text-right">{item.quantity}</td>
                        <td className="py-0.5 text-right">
                          {(item.priceperunit || 0).toFixed(2)}
                        </td>
                        <td className="py-0.5 text-right font-medium">
                          {(item.total_amount || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="py-2 text-[10px] space-y-1 border-b border-dashed border-slate-400">
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-300">
                  <span>GRAND TOTAL:</span>
                  <span>₹{transaction.txn_total_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Paid:</span>
                  <span>₹{(transaction.txn_cash_amount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-700">
                  <span>Balance Due:</span>
                  <span>₹{(transaction.txn_balance_amount || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="text-center pt-3 text-[9px] text-slate-500">
                <p>Thank You!</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
