import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  GSTR1Report,
  Gstr1B2bItem,
  Gstr1B2clItem,
  Gstr1B2csItem,
  Gstr1CdnrItem,
  Gstr1HsnItem,
  GSTR2Report,
  Gstr2B2bItem,
  GSTR3BSummary,
  EWayBillPayload,
  EInvoicePayload,
} from '../../../src/types/reports';

export class GstComplianceRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  // Helper to get firm state code and name
  private getFirmDetails(): { gstin: string; name: string; state: string; stateCode: number; address: string; pincode: number } {
    const firm = this.getConn().prepare(`SELECT * FROM kb_firms WHERE firm_id = 1`).get() as any;
    const gstin = firm?.firm_gstin_number || firm?.firm_gstin || '29AAAAA0000A1Z5';
    const stateCode = parseInt(gstin.substring(0, 2), 10) || 29;
    return {
      gstin,
      name: firm?.firm_name || 'My Business',
      state: firm?.firm_state || 'Karnataka',
      stateCode,
      address: firm?.firm_address || 'Main Road',
      pincode: parseInt(firm?.firm_pincode, 10) || 560001,
    };
  }

  // -------------------------------------------------------------
  // 1. GSTR-1 REPORT
  // -------------------------------------------------------------

  public getGSTR1Report(startDate?: string, endDate?: string): GSTR1Report {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';
    const firm = this.getFirmDetails();

    // Fetch all sales (txn_type = 1)
    const salesInvoices = this.getConn()
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_ref_number_char as invoice_number,
          t.txn_date as invoice_date,
          (t.txn_cash_amount + t.txn_balance_amount) as invoice_value,
          COALESCE(t.txn_place_of_supply, ?) as place_of_supply,
          t.txn_reverse_charge as reverse_charge,
          t.txn_tax_amount,
          COALESCE(n.full_name, 'Cash Customer') as party_name,
          COALESCE(n.name_gstin_number, '') as gstin
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_type IN (1, 101) AND t.txn_status != 4
          AND DATE(SUBSTR(t.txn_date, 1, 10)) BETWEEN DATE(?) AND DATE(?)
        ORDER BY DATE(SUBSTR(t.txn_date, 1, 10)) ASC, t.txn_id ASC
      `)
      .all(firm.state, sDate, eDate) as any[];

    // Lineitems for tax breakdown per invoice
    const lineitemsStmt = this.getConn().prepare(`
      SELECT 
        COALESCE(tc.tax_rate, 18.0) as lineitem_tax_rate,
        COALESCE(l.lineitem_taxable_amount, (l.quantity * l.priceperunit)) as taxable_amount,
        COALESCE(l.lineitem_tax_amount, 0.0) as tax_amount,
        COALESCE(l.lineitem_cess_amount, 0.0) as cess_amount,
        CASE WHEN COALESCE(l.lineitem_igst_amount, 0) > 0 THEN 1 ELSE 0 END as lineitem_is_inter_state
      FROM kb_lineitems l
      LEFT JOIN kb_tax_code tc ON l.lineitem_tax_id = tc.tax_code_id
      WHERE l.lineitem_txn_id = ?
    `);

    const b2b: Gstr1B2bItem[] = [];
    const b2cl: Gstr1B2clItem[] = [];
    const b2csMap = new Map<string, Gstr1B2csItem>();

    let totalTaxableValue = 0.0;
    let totalIgst = 0.0;
    let totalCgst = 0.0;
    let totalSgst = 0.0;
    let totalCess = 0.0;
    let totalInvoiceValue = 0.0;

    for (const inv of salesInvoices) {
      totalInvoiceValue += inv.invoice_value;
      const gstinClean = inv.gstin.trim().toUpperCase();
      const hasGstin = gstinClean.length === 15;
      const isInterState = inv.place_of_supply.toLowerCase() !== firm.state.toLowerCase();
      const lines = lineitemsStmt.all(inv.txn_id) as any[];

      // If invoice has lineitems, use them; otherwise fallback to single row
      const lineRows = lines.length > 0 ? lines : [{
        lineitem_tax_rate: 18,
        taxable_amount: inv.invoice_value - inv.txn_tax_amount,
        tax_amount: inv.txn_tax_amount,
        cess_amount: 0.0,
        lineitem_is_inter_state: isInterState ? 1 : 0,
      }];

      for (const line of lineRows) {
        const taxable = Math.round(line.taxable_amount * 100) / 100;
        const taxRate = line.lineitem_tax_rate || 0;
        const isInter = line.lineitem_is_inter_state === 1 || isInterState;
        const igst = isInter ? Math.round(line.tax_amount * 100) / 100 : 0.0;
        const cgst = !isInter ? Math.round((line.tax_amount / 2) * 100) / 100 : 0.0;
        const sgst = !isInter ? Math.round((line.tax_amount / 2) * 100) / 100 : 0.0;
        const cess = Math.round(line.cess_amount * 100) / 100;

        totalTaxableValue += taxable;
        totalIgst += igst;
        totalCgst += cgst;
        totalSgst += sgst;
        totalCess += cess;

        if (hasGstin) {
          // 4A/4B - B2B
          b2b.push({
            gstin: gstinClean,
            partyName: inv.party_name,
            invoiceNumber: inv.invoice_number || `INV-${inv.txn_id}`,
            invoiceDate: inv.invoice_date,
            invoiceValue: Math.round(inv.invoice_value * 100) / 100,
            placeOfSupply: inv.place_of_supply,
            reverseCharge: inv.reverse_charge === 1,
            taxRate,
            taxableValue: taxable,
            igst,
            cgst,
            sgst,
            cess,
          });
        } else if (isInter && inv.invoice_value > 250000) {
          // 5A - B2CL (Inter-state unregistered > 2.5 Lakhs)
          b2cl.push({
            invoiceNumber: inv.invoice_number || `INV-${inv.txn_id}`,
            invoiceDate: inv.invoice_date,
            invoiceValue: Math.round(inv.invoice_value * 100) / 100,
            placeOfSupply: inv.place_of_supply,
            taxRate,
            taxableValue: taxable,
            igst,
            cess,
          });
        } else {
          // 7 - B2CS (Consolidated unregistered intra-state or small inter-state)
          const key = `${inv.place_of_supply}_${taxRate}`;
          if (!b2csMap.has(key)) {
            b2csMap.set(key, {
              placeOfSupply: inv.place_of_supply,
              taxRate,
              taxableValue: 0.0,
              igst: 0.0,
              cgst: 0.0,
              sgst: 0.0,
              cess: 0.0,
            });
          }
          const item = b2csMap.get(key)!;
          item.taxableValue += taxable;
          item.igst += igst;
          item.cgst += cgst;
          item.sgst += sgst;
          item.cess += cess;
        }
      }
    }

    const b2cs: Gstr1B2csItem[] = Array.from(b2csMap.values()).map((b) => ({
      placeOfSupply: b.placeOfSupply,
      taxRate: b.taxRate,
      taxableValue: Math.round(b.taxableValue * 100) / 100,
      igst: Math.round(b.igst * 100) / 100,
      cgst: Math.round(b.cgst * 100) / 100,
      sgst: Math.round(b.sgst * 100) / 100,
      cess: Math.round(b.cess * 100) / 100,
    }));

    // Credit / Debit Notes (txn_type = 21 for Sale Returns / Credit Notes)
    const returns = this.getConn()
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_ref_number_char as note_number,
          t.txn_date as note_date,
          (t.txn_cash_amount + t.txn_balance_amount) as note_value,
          (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) as taxable_value,
          t.txn_tax_amount,
          COALESCE(t.txn_place_of_supply, ?) as place_of_supply,
          COALESCE(n.full_name, 'Customer') as party_name,
          COALESCE(n.name_gstin_number, '') as gstin
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_type = 21 AND t.txn_status != 4
          AND DATE(SUBSTR(t.txn_date, 1, 10)) BETWEEN DATE(?) AND DATE(?)
        ORDER BY DATE(SUBSTR(t.txn_date, 1, 10)) ASC
      `)
      .all(firm.state, sDate, eDate) as any[];

    const cdnr: Gstr1CdnrItem[] = returns.map((r) => {
      const isInter = r.place_of_supply.toLowerCase() !== firm.state.toLowerCase();
      const igst = isInter ? r.txn_tax_amount : 0.0;
      const cgst = !isInter ? r.txn_tax_amount / 2 : 0.0;
      const sgst = !isInter ? r.txn_tax_amount / 2 : 0.0;

      return {
        gstin: r.gstin,
        partyName: r.party_name,
        noteType: 'C',
        noteNumber: r.note_number || `CR-${r.txn_id}`,
        noteDate: r.note_date,
        origInvoiceNumber: '',
        origInvoiceDate: '',
        noteValue: Math.round(r.note_value * 100) / 100,
        taxableValue: Math.round(r.taxable_value * 100) / 100,
        igst: Math.round(igst * 100) / 100,
        cgst: Math.round(cgst * 100) / 100,
        sgst: Math.round(sgst * 100) / 100,
        cess: 0.0,
      };
    });

    // Table 12: HSN Summary
    const hsnRows = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(i.item_hsn_sac_code, '9999') as hsn_code,
          i.item_name as description,
          COALESCE(u.unit_short_name, 'PCS') as uqc,
          SUM(l.quantity) as total_qty,
          SUM(l.total_amount) as total_val,
          SUM(COALESCE(l.lineitem_taxable_amount, l.quantity * l.priceperunit)) as taxable_val,
          SUM(COALESCE(l.lineitem_igst_amount, 0)) as igst,
          SUM(COALESCE(l.lineitem_cgst_amount, l.lineitem_tax_amount / 2)) as cgst,
          SUM(COALESCE(l.lineitem_sgst_amount, l.lineitem_tax_amount / 2)) as sgst,
          SUM(COALESCE(l.lineitem_cess_amount, 0)) as cess
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        JOIN kb_items i ON l.item_id = i.item_id
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        WHERE t.txn_type IN (1, 101) AND t.txn_status != 4
          AND DATE(SUBSTR(t.txn_date, 1, 10)) BETWEEN DATE(?) AND DATE(?)
        GROUP BY COALESCE(i.item_hsn_sac_code, '9999'), i.item_name, u.unit_short_name
        ORDER BY hsn_code ASC
      `)
      .all(sDate, eDate) as any[];

    const hsnSummary: Gstr1HsnItem[] = hsnRows.map((h) => ({
      hsnCode: h.hsn_code,
      description: h.description,
      uqc: h.uqc,
      totalQty: Math.round(h.total_qty * 100) / 100,
      totalValue: Math.round(h.total_val * 100) / 100,
      taxableValue: Math.round(h.taxable_val * 100) / 100,
      igst: Math.round(h.igst * 100) / 100,
      cgst: Math.round(h.cgst * 100) / 100,
      sgst: Math.round(h.sgst * 100) / 100,
      cess: Math.round(h.cess * 100) / 100,
    }));

    const totalTax = Math.round((totalIgst + totalCgst + totalSgst + totalCess) * 100) / 100;

    return {
      startDate: sDate,
      endDate: eDate,
      summary: {
        totalInvoices: salesInvoices.length,
        totalTaxableValue: Math.round(totalTaxableValue * 100) / 100,
        totalIgst: Math.round(totalIgst * 100) / 100,
        totalCgst: Math.round(totalCgst * 100) / 100,
        totalSgst: Math.round(totalSgst * 100) / 100,
        totalCess: Math.round(totalCess * 100) / 100,
        totalTax,
        totalInvoiceValue: Math.round(totalInvoiceValue * 100) / 100,
      },
      b2b,
      b2cl,
      b2cs,
      cdnr,
      hsnSummary,
    };
  }

  // -------------------------------------------------------------
  // 2. GSTR-2 REPORT
  // -------------------------------------------------------------

  public getGSTR2Report(startDate?: string, endDate?: string): GSTR2Report {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';
    const firm = this.getFirmDetails();

    const purchaseBills = this.getConn()
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_ref_number_char as bill_number,
          t.txn_date as bill_date,
          (t.txn_cash_amount + t.txn_balance_amount) as bill_value,
          (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) as taxable_value,
          t.txn_tax_amount,
          t.txn_itc_applicable,
          COALESCE(t.txn_place_of_supply, ?) as place_of_supply,
          COALESCE(n.full_name, 'Supplier') as supplier_name,
          COALESCE(n.name_gstin_number, '') as supplier_gstin
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_type = 2 AND t.txn_status != 4
          AND DATE(SUBSTR(t.txn_date, 1, 10)) BETWEEN DATE(?) AND DATE(?)
        ORDER BY DATE(SUBSTR(t.txn_date, 1, 10)) ASC, t.txn_id ASC
      `)
      .all(firm.state, sDate, eDate) as any[];

    let totalTaxableValue = 0.0;
    let totalIgst = 0.0;
    let totalCgst = 0.0;
    let totalSgst = 0.0;
    let totalCess = 0.0;
    let totalBillValue = 0.0;
    let totalEligibleItc = 0.0;
    let totalIneligibleItc = 0.0;

    const b2bPurchases: Gstr2B2bItem[] = purchaseBills.map((b) => {
      const isInter = b.place_of_supply.toLowerCase() !== firm.state.toLowerCase();
      const tax = b.txn_tax_amount;
      const igst = isInter ? tax : 0.0;
      const cgst = !isInter ? tax / 2 : 0.0;
      const sgst = !isInter ? tax / 2 : 0.0;
      const cess = 0.0;
      const isEligible = b.txn_itc_applicable === 1;

      totalBillValue += b.bill_value;
      totalTaxableValue += b.taxable_value;
      totalIgst += igst;
      totalCgst += cgst;
      totalSgst += sgst;

      if (isEligible) {
        totalEligibleItc += tax;
      } else {
        totalIneligibleItc += tax;
      }

      return {
        supplierGstin: b.supplier_gstin,
        supplierName: b.supplier_name,
        billNumber: b.bill_number || `BILL-${b.txn_id}`,
        billDate: b.bill_date,
        billValue: Math.round(b.bill_value * 100) / 100,
        taxableValue: Math.round(b.taxable_value * 100) / 100,
        igst: Math.round(igst * 100) / 100,
        cgst: Math.round(cgst * 100) / 100,
        sgst: Math.round(sgst * 100) / 100,
        cess: 0.0,
        itcEligibility: isEligible ? 'ELIGIBLE' : 'INELIGIBLE',
      };
    });

    const totalTax = Math.round((totalIgst + totalCgst + totalSgst + totalCess) * 100) / 100;

    return {
      startDate: sDate,
      endDate: eDate,
      summary: {
        totalBills: purchaseBills.length,
        totalTaxableValue: Math.round(totalTaxableValue * 100) / 100,
        totalIgst: Math.round(totalIgst * 100) / 100,
        totalCgst: Math.round(totalCgst * 100) / 100,
        totalSgst: Math.round(totalSgst * 100) / 100,
        totalCess: 0.0,
        totalTax,
        totalBillValue: Math.round(totalBillValue * 100) / 100,
        totalEligibleItc: Math.round(totalEligibleItc * 100) / 100,
        totalIneligibleItc: Math.round(totalIneligibleItc * 100) / 100,
      },
      b2bPurchases,
    };
  }

  // -------------------------------------------------------------
  // 3. GSTR-3B SUMMARY
  // -------------------------------------------------------------

  public getGSTR3BSummary(startDate?: string, endDate?: string): GSTR3BSummary {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';
    const gstr1 = this.getGSTR1Report(sDate, eDate);
    const gstr2 = this.getGSTR2Report(sDate, eDate);

    // Table 3.1: Outward Supplies
    const taxableOutward = {
      taxableValue: gstr1.summary.totalTaxableValue,
      igst: gstr1.summary.totalIgst,
      cgst: gstr1.summary.totalCgst,
      sgst: gstr1.summary.totalSgst,
      cess: gstr1.summary.totalCess,
    };

    const zeroRated = { taxableValue: 0.0, igst: 0.0, cess: 0.0 };
    const nilRatedExempt = { taxableValue: 0.0 };
    const inwardRcm = { taxableValue: 0.0, igst: 0.0, cgst: 0.0, sgst: 0.0, cess: 0.0 };

    // Table 4: Eligible ITC
    // Split eligible ITC into IGST, CGST, SGST
    let eligibleIgst = 0.0;
    let eligibleCgst = 0.0;
    let eligibleSgst = 0.0;
    let eligibleCess = 0.0;

    for (const b of gstr2.b2bPurchases) {
      if (b.itcEligibility === 'ELIGIBLE') {
        eligibleIgst += b.igst;
        eligibleCgst += b.cgst;
        eligibleSgst += b.sgst;
        eligibleCess += b.cess;
      }
    }

    const allOtherItc = {
      igst: Math.round(eligibleIgst * 100) / 100,
      cgst: Math.round(eligibleCgst * 100) / 100,
      sgst: Math.round(eligibleSgst * 100) / 100,
      cess: Math.round(eligibleCess * 100) / 100,
    };

    const inwardRcmItc = { igst: 0.0, cgst: 0.0, sgst: 0.0, cess: 0.0 };
    const itcReversedOrBlocked = { igst: 0.0, cgst: 0.0, sgst: 0.0, cess: 0.0 };

    const netItcAvailable = {
      igst: allOtherItc.igst,
      cgst: allOtherItc.cgst,
      sgst: allOtherItc.sgst,
      cess: allOtherItc.cess,
    };

    // Table 6.1: Tax payment (offset Output against Net ITC)
    const totalTaxPayable = {
      igst: taxableOutward.igst,
      cgst: taxableOutward.cgst,
      sgst: taxableOutward.sgst,
      cess: taxableOutward.cess,
    };

    const paidThroughItc = {
      igst: Math.min(totalTaxPayable.igst, netItcAvailable.igst),
      cgst: Math.min(totalTaxPayable.cgst, netItcAvailable.cgst),
      sgst: Math.min(totalTaxPayable.sgst, netItcAvailable.sgst),
      cess: Math.min(totalTaxPayable.cess, netItcAvailable.cess),
    };

    const taxPayableInCash = {
      igst: Math.round(Math.max(0, totalTaxPayable.igst - paidThroughItc.igst) * 100) / 100,
      cgst: Math.round(Math.max(0, totalTaxPayable.cgst - paidThroughItc.cgst) * 100) / 100,
      sgst: Math.round(Math.max(0, totalTaxPayable.sgst - paidThroughItc.sgst) * 100) / 100,
      cess: Math.round(Math.max(0, totalTaxPayable.cess - paidThroughItc.cess) * 100) / 100,
    };

    return {
      startDate: sDate,
      endDate: eDate,
      table31_outwardSupplies: {
        taxableOutward,
        zeroRated,
        nilRatedExempt,
        inwardRcm,
      },
      table4_eligibleItc: {
        itcAvailable: {
          allOtherItc,
          inwardRcmItc,
        },
        itcReversedOrBlocked,
        netItcAvailable,
      },
      table61_paymentOfTax: {
        totalTaxPayable,
        paidThroughItc,
        taxPayableInCash,
      },
    };
  }

  // -------------------------------------------------------------
  // 4. NIC E-WAY BILL & E-INVOICE PAYLOAD GENERATION
  // -------------------------------------------------------------

  public generateEWayBillJson(txnId: number): EWayBillPayload {
    const txn = this.getConn()
      .prepare(`
        SELECT 
          t.*,
          COALESCE(n.full_name, 'Customer') as party_name,
          COALESCE(n.name_gstin_number, '') as party_gstin,
          COALESCE(n.address, '') as party_address,
          COALESCE(n.pincode, '560001') as party_pincode,
          COALESCE(t.txn_place_of_supply, 'Karnataka') as place_of_supply
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_id = ?
      `)
      .get(txnId) as any;

    if (!txn) {
      throw new Error(`Transaction ${txnId} not found.`);
    }

    const firm = this.getFirmDetails();
    const toGstin = txn.party_gstin || 'URP';
    const toStateCode = parseInt(toGstin.substring(0, 2), 10) || firm.stateCode;

    const lineitems = this.getConn()
      .prepare(`
        SELECT 
          l.*,
          i.item_name,
          COALESCE(i.item_hsn_sac_code, '9999') as item_hsn,
          COALESCE(u.unit_short_name, 'PCS') as unit_name,
          COALESCE(tc.tax_rate, 18.0) as lineitem_tax_rate,
          CASE WHEN COALESCE(l.lineitem_igst_amount, 0) > 0 THEN 1 ELSE 0 END as lineitem_is_inter_state
        FROM kb_lineitems l
        JOIN kb_items i ON l.item_id = i.item_id
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        LEFT JOIN kb_tax_code tc ON l.lineitem_tax_id = tc.tax_code_id
        WHERE l.lineitem_txn_id = ?
      `)
      .all(txnId) as any[];

    let totTaxable = 0.0;
    let totCgst = 0.0;
    let totSgst = 0.0;
    let totIgst = 0.0;
    let totCess = 0.0;

    const itemList = lineitems.map((line, idx) => {
      const isInter = line.lineitem_is_inter_state === 1;
      const rate = line.lineitem_tax_rate || 0;
      const tax = line.lineitem_tax_amount || 0;
      const cess = line.lineitem_cess_amount || 0;

      const cgstVal = !isInter ? tax / 2 : 0;
      const sgstVal = !isInter ? tax / 2 : 0;
      const igstVal = isInter ? tax : 0;

      totTaxable += line.lineitem_taxable_amount;
      totCgst += cgstVal;
      totSgst += sgstVal;
      totIgst += igstVal;
      totCess += cess;

      return {
        itemNo: idx + 1,
        productName: line.item_name,
        productDesc: line.item_name,
        hsnCode: parseInt(line.item_hsn, 10) || 9999,
        quantity: line.quantity,
        qtyUnit: line.unit_name,
        taxableAmount: Math.round(line.lineitem_taxable_amount * 100) / 100,
        cgstRate: !isInter ? rate / 2 : 0,
        sgstRate: !isInter ? rate / 2 : 0,
        igstRate: isInter ? rate : 0,
        cessRate: 0,
      };
    });

    const totInvVal = Math.round((txn.txn_cash_amount + txn.txn_balance_amount) * 100) / 100;

    return {
      supplyType: 'O', // Outward
      subSupplyType: '1', // Supply
      docType: 'INV',
      docNo: txn.txn_ref_number_char || `INV-${txn.txn_id}`,
      docDate: txn.txn_date.split('-').reverse().join('/'),
      fromGstin: firm.gstin,
      fromTrdName: firm.name,
      fromAddr1: firm.address,
      fromPlace: firm.state,
      fromPincode: firm.pincode,
      fromStateCode: firm.stateCode,
      toGstin,
      toTrdName: txn.party_name,
      toAddr1: txn.party_address || txn.place_of_supply,
      toPlace: txn.place_of_supply,
      toPincode: parseInt(txn.party_pincode, 10) || firm.pincode,
      toStateCode,
      totalValue: Math.round(totTaxable * 100) / 100,
      cgstValue: Math.round(totCgst * 100) / 100,
      sgstValue: Math.round(totSgst * 100) / 100,
      igstValue: Math.round(totIgst * 100) / 100,
      cessValue: Math.round(totCess * 100) / 100,
      totInvValue: totInvVal,
      transporterId: txn.transporter_id || '',
      transporterName: txn.transporter_name || '',
      transMode: txn.transport_mode || '1',
      distance: txn.transport_distance_km || 50,
      vehicleNo: txn.vehicle_number || '',
      itemList,
    };
  }

  public generateEInvoiceIrnPayload(txnId: number): EInvoicePayload {
    const txn = this.getConn()
      .prepare(`
        SELECT 
          t.*,
          COALESCE(n.full_name, 'Customer') as party_name,
          COALESCE(n.name_gstin_number, '') as party_gstin,
          COALESCE(n.address, '') as party_address,
          COALESCE(n.pincode, '560001') as party_pincode,
          COALESCE(t.txn_place_of_supply, 'Karnataka') as place_of_supply
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_id = ?
      `)
      .get(txnId) as any;

    if (!txn) {
      throw new Error(`Transaction ${txnId} not found.`);
    }

    const firm = this.getFirmDetails();
    const toGstin = txn.party_gstin || '29BBBBB0000B1Z6';
    const toStateCodeStr = toGstin.substring(0, 2);

    const lineitems = this.getConn()
      .prepare(`
        SELECT 
          l.*,
          i.item_name,
          COALESCE(i.item_hsn_sac_code, '9999') as item_hsn,
          COALESCE(u.unit_short_name, 'PCS') as unit_name,
          COALESCE(tc.tax_rate, 18.0) as lineitem_tax_rate,
          CASE WHEN COALESCE(l.lineitem_igst_amount, 0) > 0 THEN 1 ELSE 0 END as lineitem_is_inter_state
        FROM kb_lineitems l
        JOIN kb_items i ON l.item_id = i.item_id
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        LEFT JOIN kb_tax_code tc ON l.lineitem_tax_id = tc.tax_code_id
        WHERE l.lineitem_txn_id = ?
      `)
      .all(txnId) as any[];

    let assVal = 0.0;
    let cgstVal = 0.0;
    let sgstVal = 0.0;
    let igstVal = 0.0;
    let cesVal = 0.0;

    const ItemList = lineitems.map((line, idx) => {
      const isInter = line.lineitem_is_inter_state === 1;
      const rate = line.lineitem_tax_rate || 0;
      const tax = line.lineitem_tax_amount || 0;
      const cess = line.lineitem_cess_amount || 0;

      const cgst = !isInter ? tax / 2 : 0;
      const sgst = !isInter ? tax / 2 : 0;
      const igst = isInter ? tax : 0;

      assVal += line.lineitem_taxable_amount;
      cgstVal += cgst;
      sgstVal += sgst;
      igstVal += igst;
      cesVal += cess;

      return {
        SlNo: `${idx + 1}`,
        PrdDesc: line.item_name,
        IsServc: 'N',
        HsnCd: line.item_hsn,
        Qty: line.quantity,
        Unit: line.unit_name,
        UnitPrice: line.priceperunit,
        TotAmt: line.total_amount,
        Discount: line.lineitem_discount_amount || 0,
        AssAmt: line.lineitem_taxable_amount,
        GstRt: rate,
        IgstAmt: Math.round(igst * 100) / 100,
        CgstAmt: Math.round(cgst * 100) / 100,
        SgstAmt: Math.round(sgst * 100) / 100,
        CesAmt: Math.round(cess * 100) / 100,
        TotItemVal: Math.round(line.lineitem_total_amount * 100) / 100,
      };
    });

    const totInvVal = Math.round((txn.txn_cash_amount + txn.txn_balance_amount) * 100) / 100;

    return {
      Version: '1.1',
      TranDtls: {
        TaxSch: 'GST',
        SupTyp: 'B2B',
        RegRev: txn.txn_reverse_charge === 1 ? 'Y' : 'N',
      },
      DocDtls: {
        Typ: 'INV',
        No: txn.txn_ref_number_char || `INV-${txn.txn_id}`,
        Dt: txn.txn_date.split('-').reverse().join('/'),
      },
      SellerDtls: {
        Gstin: firm.gstin,
        LglNm: firm.name,
        TrdNm: firm.name,
        Addr1: firm.address,
        Loc: firm.state,
        Pin: firm.pincode,
        Stcd: firm.stateCode.toString().padStart(2, '0'),
      },
      BuyerDtls: {
        Gstin: toGstin,
        LglNm: txn.party_name,
        TrdNm: txn.party_name,
        Pos: toStateCodeStr,
        Addr1: txn.party_address || txn.place_of_supply,
        Loc: txn.place_of_supply,
        Pin: parseInt(txn.party_pincode, 10) || firm.pincode,
        Stcd: toStateCodeStr,
      },
      ValDtls: {
        AssVal: Math.round(assVal * 100) / 100,
        CgstVal: Math.round(cgstVal * 100) / 100,
        SgstVal: Math.round(sgstVal * 100) / 100,
        IgstVal: Math.round(igstVal * 100) / 100,
        CesVal: Math.round(cesVal * 100) / 100,
        RndOffAmt: txn.txn_round_off_amount || 0,
        TotInvVal: totInvVal,
      },
      ItemList,
    };
  }

  public updateEWayBillDetails(
    txnId: number,
    details: {
      ewayBillNumber: string;
      ewayBillDate: string;
      vehicleNumber?: string;
      transporterId?: string;
      transporterName?: string;
      distanceKm?: number;
      transportMode?: string;
    }
  ): { success: boolean } {
    this.getConn()
      .prepare(`
        UPDATE kb_transactions 
        SET 
          txn_eway_bill_number = ?,
          txn_eway_bill_date = ?,
          vehicle_number = COALESCE(?, vehicle_number),
          transporter_id = COALESCE(?, transporter_id),
          transporter_name = COALESCE(?, transporter_name),
          transport_distance_km = COALESCE(?, transport_distance_km),
          transport_mode = COALESCE(?, transport_mode),
          txn_date_modified = CURRENT_TIMESTAMP
        WHERE txn_id = ?
      `)
      .run(
        details.ewayBillNumber,
        details.ewayBillDate,
        details.vehicleNumber || null,
        details.transporterId || null,
        details.transporterName || null,
        details.distanceKm || null,
        details.transportMode || null,
        txnId
      );

    return { success: true };
  }

  public updateEInvoiceDetails(
    txnId: number,
    details: {
      irnNumber: string;
      ackNumber: string;
      ackDate: string;
      signedQrCode?: string;
    }
  ): { success: boolean } {
    this.getConn()
      .prepare(`
        UPDATE kb_transactions 
        SET 
          txn_irn_number = ?,
          txn_ack_number = ?,
          txn_ack_date = ?,
          txn_einvoice_qr = COALESCE(?, txn_einvoice_qr),
          txn_date_modified = CURRENT_TIMESTAMP
        WHERE txn_id = ?
      `)
      .run(
        details.irnNumber,
        details.ackNumber,
        details.ackDate,
        details.signedQrCode || null,
        txnId
      );

    return { success: true };
  }
}
