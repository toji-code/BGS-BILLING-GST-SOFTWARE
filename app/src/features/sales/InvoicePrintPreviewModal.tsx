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
  SalesTransaction,
  TXN_TYPE_DELIVERY_CHALLAN,
  TXN_TYPE_ESTIMATE,
  TXN_TYPE_PROFORMA_INVOICE,
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_SALE_ORDER,
  TXN_TYPE_SALE_RETURN,
} from '../../types/transaction';
import { numberToWordsINR } from '../../utils/gst-calculator';
import { useCompanyStore } from '../../store/company.store';

interface InvoicePrintPreviewModalProps {
  transaction: SalesTransaction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const InvoicePrintPreviewModal: React.FC<InvoicePrintPreviewModalProps> = ({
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
      case TXN_TYPE_ESTIMATE:
        return 'ESTIMATE / QUOTATION';
      case TXN_TYPE_SALE_ORDER:
        return 'SALE ORDER';
      case TXN_TYPE_DELIVERY_CHALLAN:
        return 'DELIVERY CHALLAN';
      case TXN_TYPE_SALE_RETURN:
        return 'CREDIT NOTE / SALE RETURN';
      case TXN_TYPE_PROFORMA_INVOICE:
        return 'PROFORMA INVOICE';
      case TXN_TYPE_SALE_INVOICE:
      default:
        return 'TAX INVOICE';
    }
  };

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const isThermal = printFormat === 'thermal';
      const containerId = isThermal ? 'printable-thermal' : 'printable-invoice';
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
    #printable-invoice, #printable-thermal {
      box-shadow: none !important;
      border: ${isThermal ? 'none' : '1px solid #e2e8f0'} !important;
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
      console.error('[InvoicePrintPreview] Native print failed, falling back to window.print:', err);
      window.print();
    } finally {
      setIsPrinting(false);
    }
  };

  const isInterState = (transaction.txn_igst_amount || 0) > 0;
  const isEstimate = transaction.txn_type === TXN_TYPE_ESTIMATE;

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
            {/* Format Toggle: A4 vs Thermal */}
            <div className="flex items-center bg-secondary/80 p-0.5 rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setPrintFormat('a4')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  printFormat === 'a4'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>A4 Standard</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('thermal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  printFormat === 'thermal'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>80mm Thermal</span>
              </button>
            </div>

            <button
              onClick={handlePrint}
              disabled={isPrinting}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-xl shadow-md shadow-primary/20 hover:bg-primary/90 disabled:opacity-50 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>{isPrinting ? 'Printing...' : 'Print'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document View Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-muted/20 flex justify-center">
          {printFormat === 'a4' ? (
            /* ============================================================== */
            /* A4 STANDARD TAX INVOICE FORMAT                                  */
            /* ============================================================== */
            <div
              id="printable-invoice"
              className="w-full max-w-3xl bg-white text-zinc-900 shadow-xl border border-zinc-200 rounded-lg p-8 space-y-6 text-xs font-sans print:shadow-none print:border-none print:p-0 print:m-0"
            >
              {/* Header: Title & Company Profile */}
              <div className="border-b border-zinc-300 pb-4 flex justify-between items-start">
                <div>
                  <h1 className="text-xl font-black tracking-tight text-zinc-900 uppercase">
                    {activeCompany?.name || 'My Business Enterprise'}
                  </h1>
                  <p className="text-[11px] text-zinc-600 mt-1 max-w-sm">
                    {activeCompany?.state ? `State: ${activeCompany.state}` : 'Main Commercial Street, City Center'}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-[11px] font-mono text-zinc-700">
                    {activeCompany?.gstin && (
                      <span>
                        GSTIN: <strong>{activeCompany.gstin}</strong>
                      </span>
                    )}
                    {activeCompany?.phone && <span>Phone: {activeCompany.phone}</span>}
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-zinc-100 border border-zinc-300 rounded font-bold text-xs uppercase tracking-wider text-zinc-800">
                    {getDocTitle(transaction.txn_type)}
                  </span>
                  <div className="mt-2 text-[11px] space-y-0.5 font-mono">
                    <p>
                      Invoice No:{' '}
                      <strong className="text-zinc-900 text-xs">
                        {transaction.txn_ref_number_char}
                      </strong>
                    </p>
                    <p>Date: {transaction.txn_date}</p>
                    {transaction.txn_due_date && <p>Due Date: {transaction.txn_due_date}</p>}
                    {transaction.converted_from_ref_number && (
                      <p className="text-zinc-500">
                        Ref: {transaction.converted_from_ref_number}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bill To & Ship To Grid */}
              <div className="grid grid-cols-2 gap-4 border border-zinc-200 rounded p-3 bg-zinc-50/50">
                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">
                    Billed To:
                  </span>
                  <p className="font-bold text-zinc-900 text-sm mt-0.5">
                    {transaction.customer_name}
                  </p>
                  {transaction.customer_phone && (
                    <p className="text-[11px] text-zinc-600 font-mono">
                      Phone: {transaction.customer_phone}
                    </p>
                  )}
                  {transaction.customer_address && (
                    <p className="text-[11px] text-zinc-600 mt-0.5">
                      {transaction.customer_address}
                    </p>
                  )}
                  {transaction.customer_gstin && (
                    <p className="text-[11px] font-mono text-zinc-800 mt-0.5">
                      GSTIN: <strong>{transaction.customer_gstin}</strong>
                    </p>
                  )}
                </div>

                <div className="text-right flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">
                      Place of Supply:
                    </span>
                    <p className="font-semibold text-zinc-900">
                      {transaction.txn_place_of_supply || '29-Karnataka'}
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-600">
                    <p>Payment Mode: {transaction.payment_type_name || 'Cash'}</p>
                    <p>
                      Status:{' '}
                      <strong
                        className={
                          transaction.txn_status === 3
                            ? 'text-emerald-700'
                            : transaction.txn_status === 1
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }
                      >
                        {transaction.txn_status === 3
                          ? 'PAID'
                          : transaction.txn_status === 1
                          ? 'UNPAID'
                          : 'PARTIAL'}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-zinc-300 rounded overflow-hidden">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-zinc-100 border-b border-zinc-300 font-bold text-zinc-700 uppercase text-[9px] tracking-wider">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">#</th>
                      <th className="py-2 px-3">Item Description</th>
                      <th className="py-2 px-3 text-center">HSN</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Taxable</th>
                      {!isInterState && (
                        <>
                          <th className="py-2 px-3 text-right">CGST</th>
                          <th className="py-2 px-3 text-right">SGST</th>
                        </>
                      )}
                      {isInterState && <th className="py-2 px-3 text-right">IGST</th>}
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {transaction.line_items.map((li, idx) => (
                      <tr key={li.lineitem_id || idx} className="hover:bg-zinc-50/50">
                        <td className="py-2 px-3 text-center text-zinc-500 font-mono">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-zinc-900">{li.item_name}</span>
                          {li.discount_percent && li.discount_percent > 0 ? (
                            <span className="text-[10px] text-zinc-500 block">
                              Disc: {li.discount_percent}%
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-zinc-600">
                          {li.hsn_sac_code || '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-medium">
                          {li.quantity} {li.unit_name || 'PCS'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          ₹{li.priceperunit.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-medium">
                          ₹{(li.lineitem_taxable_amount || 0).toFixed(2)}
                        </td>
                        {!isInterState && (
                          <>
                            <td className="py-2 px-3 text-right font-mono text-zinc-600">
                              ₹{(li.lineitem_cgst_amount || 0).toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-zinc-600">
                              ₹{(li.lineitem_sgst_amount || 0).toFixed(2)}
                            </td>
                          </>
                        )}
                        {isInterState && (
                          <td className="py-2 px-3 text-right font-mono text-zinc-600">
                            ₹{(li.lineitem_igst_amount || 0).toFixed(2)}
                          </td>
                        )}
                        <td className="py-2 px-3 text-right font-mono font-bold text-zinc-900">
                          ₹{li.total_amount.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Bottom Summary & Words */}
              <div className="grid grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-zinc-500">
                      Amount In Words:
                    </span>
                    <p className="font-semibold text-zinc-900 mt-0.5 leading-tight">
                      {numberToWordsINR(transaction.txn_total_amount)}
                    </p>
                  </div>

                  {transaction.txn_notes && (
                    <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200">
                      <span className="text-[10px] font-bold text-zinc-600 uppercase">
                        Notes:
                      </span>
                      <p className="text-[11px] text-zinc-600 mt-0.5 whitespace-pre-wrap">
                        {transaction.txn_notes}
                      </p>
                    </div>
                  )}

                  {transaction.txn_terms && (
                    <div>
                      <span className="text-[10px] font-bold text-zinc-500 uppercase">
                        Terms & Conditions:
                      </span>
                      <p className="text-[10px] text-zinc-500 mt-0.5 whitespace-pre-wrap leading-relaxed">
                        {transaction.txn_terms}
                      </p>
                    </div>
                  )}
                </div>

                {/* Calculation Summary Box */}
                <div className="border border-zinc-200 rounded p-3 bg-zinc-50 space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between text-zinc-600">
                    <span>Taxable Subtotal:</span>
                    <span>
                      ₹
                      {(
                        transaction.txn_total_amount -
                        transaction.txn_tax_amount -
                        transaction.txn_round_off_amount
                      ).toFixed(2)}
                    </span>
                  </div>

                  {!isInterState && (
                    <>
                      <div className="flex justify-between text-zinc-600">
                        <span>CGST Total:</span>
                        <span>₹{(transaction.txn_cgst_amount || 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>SGST Total:</span>
                        <span>₹{(transaction.txn_sgst_amount || 0).toFixed(2)}</span>
                      </div>
                    </>
                  )}

                  {isInterState && (
                    <div className="flex justify-between text-zinc-600">
                      <span>IGST Total:</span>
                      <span>₹{(transaction.txn_igst_amount || 0).toFixed(2)}</span>
                    </div>
                  )}

                  {transaction.txn_round_off_amount !== 0 && (
                    <div className="flex justify-between text-zinc-600">
                      <span>Round-Off:</span>
                      <span>
                        {transaction.txn_round_off_amount > 0 ? '+' : ''}₹
                        {transaction.txn_round_off_amount.toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-zinc-300 pt-1.5 flex justify-between text-sm font-bold text-zinc-900">
                    <span>Grand Total:</span>
                    <span>₹{transaction.txn_total_amount.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-700 pt-1 border-t border-dashed border-zinc-200">
                    <span>Received Amount:</span>
                    <span>₹{transaction.txn_cash_amount.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-zinc-900 font-bold">
                    <span>Balance Due:</span>
                    <span className="text-rose-600">
                      ₹{transaction.txn_balance_amount.toFixed(2)}
                    </span>
                  </div>

                  {(transaction as any).party_balance !== undefined && (transaction as any).party_balance !== null && (transaction as any).party_balance !== 0 && (
                    <div className="flex justify-between items-center py-1.5 px-2 mt-2 bg-amber-50/60 border border-amber-200/80 rounded text-[10px]">
                      <span className="text-zinc-600 font-sans font-medium">Previous Pending Balance (Reminder):</span>
                      <span className={(transaction as any).party_balance > 0 ? "font-mono font-bold text-emerald-700" : "font-mono font-bold text-rose-700"}>
                        ₹{Math.abs((transaction as any).party_balance).toFixed(2)} {(transaction as any).party_balance > 0 ? '(Receivable)' : '(Payable)'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Signatory */}
              <div className="border-t border-zinc-300 pt-6 flex justify-between items-end text-[10px] text-zinc-600">
                <p>This is a computer generated invoice and requires no physical signature.</p>
                <div className="text-center font-semibold">
                  <div className="w-36 border-b border-zinc-400 mb-1"></div>
                  <span>Authorized Signatory</span>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================== */
            /* 80mm THERMAL RECEIPT FORMAT                                     */
            /* ============================================================== */
            <div
              id="printable-thermal"
              className="w-[80mm] bg-white text-zinc-900 shadow-xl border border-zinc-200 rounded p-4 font-mono text-[11px] leading-tight space-y-3 print:shadow-none print:border-none print:p-0 print:m-0"
            >
              <div className="text-center border-b border-dashed border-zinc-400 pb-2">
                <h2 className="font-bold text-sm tracking-tight">
                  {activeCompany?.name || 'My Business'}
                </h2>
                <p className="text-[10px] text-zinc-600 mt-0.5">
                  {activeCompany?.state ? `State: ${activeCompany.state}` : 'Store Location'}
                </p>
                {activeCompany?.gstin && (
                  <p className="text-[10px]">GSTIN: {activeCompany.gstin}</p>
                )}
                <span className="inline-block mt-1 font-bold text-xs uppercase">
                  {getDocTitle(transaction.txn_type)}
                </span>
              </div>

              <div className="text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Receipt #:</span>
                  <span className="font-bold">{transaction.txn_ref_number_char}</span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>{transaction.txn_date}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span>{transaction.customer_name}</span>
                </div>
              </div>

              <div className="border-t border-b border-dashed border-zinc-400 py-1.5 space-y-1">
                <div className="flex justify-between font-bold text-[10px]">
                  <span>Item & Qty</span>
                  <span>Amount</span>
                </div>
                {transaction.line_items.map((li, idx) => (
                  <div key={idx} className="flex justify-between text-[10px]">
                    <div>
                      <span>{li.item_name}</span>
                      <span className="block text-[9px] text-zinc-600">
                        {li.quantity} x ₹{li.priceperunit.toFixed(2)}
                      </span>
                    </div>
                    <span className="font-bold">₹{li.total_amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between font-bold text-sm pt-1">
                  <span>TOTAL:</span>
                  <span>₹{transaction.txn_total_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Paid ({transaction.payment_type_name || 'Cash'}):</span>
                  <span>₹{transaction.txn_cash_amount.toFixed(2)}</span>
                </div>
                {transaction.txn_balance_amount > 0 && (
                  <div className="flex justify-between font-bold text-rose-600">
                    <span>Balance Due:</span>
                    <span>₹{transaction.txn_balance_amount.toFixed(2)}</span>
                  </div>
                )}
                {(transaction as any).party_balance !== undefined && (transaction as any).party_balance !== null && (transaction as any).party_balance !== 0 && (
                  <div className="flex justify-between text-[10px] pt-1 border-t border-dotted border-zinc-400 text-zinc-600">
                    <span>Prev Bal (Reminder):</span>
                    <span className="font-bold">
                      ₹{Math.abs((transaction as any).party_balance).toFixed(2)} {(transaction as any).party_balance > 0 ? '(Dr)' : '(Cr)'}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-center border-t border-dashed border-zinc-400 pt-2 text-[10px] text-zinc-500">
                <p>Thank you for your business!</p>
                <p className="text-[9px] mt-0.5">Powered by Offline Desktop Billing</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
