/**
 * Deterministic GST & Invoice Calculation Engine
 * Shared across frontend live previews and backend transactional persistence.
 * Implements 100% calculation parity with Indian GST laws and BGS Billing specifications.
 */

export const TAX_EXCLUSIVE = 1;
export const TAX_INCLUSIVE = 2;

export const PAYMENT_STATUS_UNPAID = 1;
export const PAYMENT_STATUS_PARTIAL = 2;
export const PAYMENT_STATUS_PAID = 3;
export const PAYMENT_STATUS_CANCELLED = 4;

export interface LineItemInput {
  quantity: number;
  pricePerUnit: number;
  discountPercent?: number; // 0 to 100
  discountAmount?: number;  // Fixed discount in ₹
  taxRatePercent: number;   // e.g., 0, 0.25, 3, 5, 12, 18, 28
  taxType: 1 | 2;           // 1 = Exclusive, 2 = Inclusive
  cessPercent?: number;     // e.g., 12%
  cessPerUnit?: number;     // e.g., ₹1.5 per unit
  isInterState?: boolean;   // true if Place of Supply !== Business State
}

export interface LineItemResult {
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  cessAmount: number;
  lineTotal: number;
  effectiveTaxRate: number;
}

export interface AdditionalChargeInput {
  name: string;
  baseAmount: number;
  taxRatePercent?: number;
  sacCode?: string;
}

export interface AdditionalChargeResult {
  name: string;
  baseAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
  sacCode?: string;
}

export interface InvoiceCalculationInput {
  lineItems: LineItemInput[];
  additionalCharges?: AdditionalChargeInput[];
  billDiscountPercent?: number;
  billDiscountAmount?: number;
  autoRoundOff?: boolean;
  amountReceived?: number;
  isInterState?: boolean;
}

export interface InvoiceCalculationResult {
  lines: LineItemResult[];
  subtotalTaxable: number;
  totalTax: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  additionalCharges: AdditionalChargeResult[];
  additionalChargesTotal: number;
  additionalChargesTax: number;
  billDiscountAmount: number;
  rawTotal: number;
  roundOffAmount: number;
  finalTotal: number;
  amountReceived: number;
  balanceDue: number;
  paymentStatus: 1 | 2 | 3;
}

/** Round to 2 decimal places deterministically (nearest paisa) */
export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates a single line item based on Exclusive or Inclusive tax model.
 */
export function calculateLineItem(item: LineItemInput): LineItemResult {
  const qty = Math.max(0, item.quantity || 0);
  const price = Math.max(0, item.pricePerUnit || 0);
  const taxRate = Math.max(0, item.taxRatePercent || 0);
  const cessPct = Math.max(0, item.cessPercent || 0);
  const cessFlat = Math.max(0, item.cessPerUnit || 0);
  const isInter = Boolean(item.isInterState);

  let gross = round2(qty * price);
  let discount = 0;

  if (item.discountPercent && item.discountPercent > 0) {
    discount = round2(gross * (item.discountPercent / 100));
  } else if (item.discountAmount && item.discountAmount > 0) {
    discount = round2(Math.min(gross, item.discountAmount));
  }

  let taxable = 0;
  let tax = 0;
  let netLine = 0;

  if (item.taxType === TAX_INCLUSIVE) {
    // Inclusive Tax: Price per unit includes GST
    const netInclusive = round2(Math.max(0, gross - discount));
    if (taxRate > 0) {
      taxable = round2(netInclusive / (1 + taxRate / 100));
      tax = round2(netInclusive - taxable);
    } else {
      taxable = netInclusive;
      tax = 0;
    }
    netLine = netInclusive;
  } else {
    // Exclusive Tax: Price per unit excludes GST
    taxable = round2(Math.max(0, gross - discount));
    tax = round2(taxable * (taxRate / 100));
    netLine = round2(taxable + tax);
  }

  // CGST, SGST, IGST split
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (isInter) {
    igst = tax;
  } else {
    cgst = round2(tax / 2);
    sgst = round2(tax - cgst); // Ensure sum(cgst, sgst) === tax exactly
  }

  // CESS calculation
  const cessPctAmount = round2(taxable * (cessPct / 100));
  const cessFlatAmount = round2(qty * cessFlat);
  const totalCess = round2(cessPctAmount + cessFlatAmount);

  // Line Total: Net + Cess
  const lineTotal = round2(netLine + totalCess);

  return {
    grossAmount: gross,
    discountAmount: discount,
    taxableAmount: taxable,
    taxAmount: tax,
    cgst,
    sgst,
    igst,
    cessAmount: totalCess,
    lineTotal,
    effectiveTaxRate: taxRate,
  };
}

/**
 * Calculates complete bill totals including line items, additional charges,
 * bill discounts, round-off, and balance due.
 */
export function calculateInvoice(input: InvoiceCalculationInput): InvoiceCalculationResult {
  const isInter = Boolean(input.isInterState);

  // 1. Calculate each line item
  const lines = (input.lineItems || []).map((line) =>
    calculateLineItem({
      ...line,
      isInterState: isInter,
    })
  );

  let subtotalTaxable = 0;
  let totalTax = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let totalCess = 0;

  for (const l of lines) {
    subtotalTaxable = round2(subtotalTaxable + l.taxableAmount);
    totalTax = round2(totalTax + l.taxAmount);
    totalCgst = round2(totalCgst + l.cgst);
    totalSgst = round2(totalSgst + l.sgst);
    totalIgst = round2(totalIgst + l.igst);
    totalCess = round2(totalCess + l.cessAmount);
  }

  // 2. Additional Charges (Freight, Packaging, Delivery)
  const additionalCharges: AdditionalChargeResult[] = (input.additionalCharges || []).map((ac) => {
    const base = round2(Math.max(0, ac.baseAmount || 0));
    const rate = Math.max(0, ac.taxRatePercent || 0);
    const taxAmt = round2(base * (rate / 100));
    const total = round2(base + taxAmt);
    return {
      name: ac.name,
      baseAmount: base,
      taxRatePercent: rate,
      taxAmount: taxAmt,
      totalAmount: total,
      sacCode: ac.sacCode,
    };
  });

  let additionalChargesTotal = 0;
  let additionalChargesTax = 0;
  for (const ac of additionalCharges) {
    additionalChargesTotal = round2(additionalChargesTotal + ac.totalAmount);
    additionalChargesTax = round2(additionalChargesTax + ac.taxAmount);
  }

  // 3. Bill-level Discount
  let billDiscount = 0;
  if (input.billDiscountPercent && input.billDiscountPercent > 0) {
    billDiscount = round2(subtotalTaxable * (input.billDiscountPercent / 100));
  } else if (input.billDiscountAmount && input.billDiscountAmount > 0) {
    billDiscount = round2(Math.min(subtotalTaxable, input.billDiscountAmount));
  }

  // 4. Raw Total before Round-Off
  const rawTotal = round2(
    Math.max(0, subtotalTaxable + totalTax + totalCess + additionalChargesTotal - billDiscount)
  );

  // 5. Auto Round-Off
  let finalTotal = rawTotal;
  let roundOff = 0;

  if (input.autoRoundOff !== false) {
    finalTotal = Math.round(rawTotal);
    roundOff = round2(finalTotal - rawTotal);
  }

  // 6. Payment status & balance due
  const received = round2(Math.max(0, input.amountReceived || 0));
  const balanceDue = round2(Math.max(0, finalTotal - received));

  let paymentStatus: 1 | 2 | 3 = PAYMENT_STATUS_UNPAID;
  if (received >= finalTotal && finalTotal > 0) {
    paymentStatus = PAYMENT_STATUS_PAID;
  } else if (received > 0 && received < finalTotal) {
    paymentStatus = PAYMENT_STATUS_PARTIAL;
  }

  return {
    lines,
    subtotalTaxable,
    totalTax,
    totalCgst,
    totalSgst,
    totalIgst,
    totalCess,
    additionalCharges,
    additionalChargesTotal,
    additionalChargesTax,
    billDiscountAmount: billDiscount,
    rawTotal,
    roundOffAmount: roundOff,
    finalTotal,
    amountReceived: received,
    balanceDue,
    paymentStatus,
  };
}

/**
 * Converts numbers to Indian Currency Words (e.g., ₹1,250.50 -> "One Thousand Two Hundred Fifty Rupees and Fifty Paise Only")
 */
export function numberToWordsINR(amount: number): string {
  if (!amount || isNaN(amount)) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];

  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  function convertChunk(num: number): string {
    let str = '';
    if (num > 99) {
      str += ones[Math.floor(num / 100)] + ' Hundred ';
      num %= 100;
    }
    if (num > 19) {
      str += tens[Math.floor(num / 10)] + ' ';
      num %= 10;
    }
    if (num > 0) {
      str += ones[num] + ' ';
    }
    return str.trim();
  }

  const rounded = round2(amount);
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';

  let result = '';

  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const remainder = rupees % 1000;

  if (crore > 0) result += convertChunk(crore) + ' Crore ';
  if (lakh > 0) result += convertChunk(lakh) + ' Lakh ';
  if (thousand > 0) result += convertChunk(thousand) + ' Thousand ';
  if (remainder > 0) result += convertChunk(remainder) + ' ';

  result = result.trim() + ' Rupees';

  if (paise > 0) {
    result += ' and ' + convertChunk(paise) + ' Paise';
  }

  return result + ' Only';
}
