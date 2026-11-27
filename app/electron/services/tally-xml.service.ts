import { XMLParser } from 'fast-xml-parser';
import { getDatabaseConnection } from '../db/connection';
import { TallyExportOptions, TallyImportResult } from '../../src/types/migration';

function escapeXml(str: string | number | null | undefined): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export class TallyXmlService {
  /**
   * Generates a TallyPrime / Tally.ERP 9 compliant <ENVELOPE> XML string.
   */
  public static exportTallyXml(options: TallyExportOptions): string {
    const conn = getDatabaseConnection();
    const xmlMessages: string[] = [];

    // Get company profile name
    let companyName = 'My Business Enterprise';
    try {
      const firm = conn.prepare('SELECT firm_name FROM kb_firms LIMIT 1').get() as any;
      if (firm?.firm_name) companyName = firm.firm_name;
    } catch {
      // ignore
    }

    // 1. Export Masters if enabled
    if (options.exportMasters) {
      // A. Ledgers (Parties)
      try {
        const parties = conn.prepare('SELECT * FROM kb_names WHERE name_is_active = 1').all() as any[];
        for (const p of parties) {
          const parentGroup = p.name_type === 2 ? 'Sundry Creditors' : 'Sundry Debtors';
          const openingBalance = Number(p.amount) || Number(p.opening_balance) || 0;
          // In Tally: Dr is positive debit (receivable/customer), Cr is credit (payable/supplier)
          const balSign = openingBalance >= 0 ? openingBalance : Math.abs(openingBalance);
          const balType = openingBalance >= 0 ? '' : ' (Cr)';

          xmlMessages.push(`
            <TALLYMESSAGE xmlns:UDF="TallyUDF">
              <LEDGER NAME="${escapeXml(p.full_name)}" ACTION="Create">
                <NAME>${escapeXml(p.full_name)}</NAME>
                <PARENT>${parentGroup}</PARENT>
                <ISBILLWISEON>Yes</ISBILLWISEON>
                <OPENINGBALANCE>${balSign}${balType}</OPENINGBALANCE>
                <PARTYGSTIN>${escapeXml(p.name_gstin_number || '')}</PARTYGSTIN>
                <LEDSTATENAME>${escapeXml(p.name_state || '')}</LEDSTATENAME>
                <LEDGERPHONE>${escapeXml(p.phone_number || '')}</LEDGERPHONE>
                <EMAIL>${escapeXml(p.email || '')}</EMAIL>
                <PINCODE>${escapeXml(p.pincode || '')}</PINCODE>
                <ADDRESS.LIST>
                  <ADDRESS>${escapeXml(p.address || '')}</ADDRESS>
                </ADDRESS.LIST>
              </LEDGER>
            </TALLYMESSAGE>
          `);
        }
      } catch (err) {
        console.error('[TallyXmlService] Error exporting party ledgers:', err);
      }

      // B. Ledgers (Bank Accounts)
      try {
        const banks = conn.prepare('SELECT * FROM kb_bank_accounts WHERE is_active = 1').all() as any[];
        for (const b of banks) {
          const parent = b.account_type === 2 ? 'Cash-in-Hand' : 'Bank Accounts';
          const bal = Number(b.current_balance) || Number(b.opening_balance) || 0;
          xmlMessages.push(`
            <TALLYMESSAGE xmlns:UDF="TallyUDF">
              <LEDGER NAME="${escapeXml(b.account_display_name)}" ACTION="Create">
                <NAME>${escapeXml(b.account_display_name)}</NAME>
                <PARENT>${parent}</PARENT>
                <OPENINGBALANCE>${Math.abs(bal)}</OPENINGBALANCE>
                <BANKNAME>${escapeXml(b.bank_name || '')}</BANKNAME>
                <ACCOUNTNUMBER>${escapeXml(b.account_number || '')}</ACCOUNTNUMBER>
                <IFSCODE>${escapeXml(b.ifsc_code || '')}</IFSCODE>
              </LEDGER>
            </TALLYMESSAGE>
          `);
        }
      } catch (err) {
        console.error('[TallyXmlService] Error exporting bank ledgers:', err);
      }

      // C. Stock Items
      try {
        const items = conn.prepare(`
          SELECT i.*, u.unit_short_name 
          FROM kb_items i 
          LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id 
          WHERE i.item_is_active = 1
        `).all() as any[];

        for (const it of items) {
          const unit = it.unit_short_name || 'NOS';
          const qty = Number(it.item_stock_quantity) || 0;
          const rate = Number(it.item_purchase_unit_price) || Number(it.item_sale_unit_price) || 0;
          const val = Number(it.item_stock_value) || (qty * rate);

          xmlMessages.push(`
            <TALLYMESSAGE xmlns:UDF="TallyUDF">
              <STOCKITEM NAME="${escapeXml(it.item_name)}" ACTION="Create">
                <NAME>${escapeXml(it.item_name)}</NAME>
                <BASEUNITS>${escapeXml(unit)}</BASEUNITS>
                <OPENINGBALANCE>${qty} ${escapeXml(unit)}</OPENINGBALANCE>
                <OPENINGRATE>${rate}/${escapeXml(unit)}</OPENINGRATE>
                <OPENINGVALUE>-${val}</OPENINGVALUE>
                <HSNCODE>${escapeXml(it.item_hsn_sac_code || '')}</HSNCODE>
                <STANDARDCOSTLIST.LIST>
                  <RATE>${Number(it.item_purchase_unit_price) || 0}/${escapeXml(unit)}</RATE>
                </STANDARDCOSTLIST.LIST>
                <STANDARDPRICELIST.LIST>
                  <RATE>${Number(it.item_sale_unit_price) || 0}/${escapeXml(unit)}</RATE>
                </STANDARDPRICELIST.LIST>
              </STOCKITEM>
            </TALLYMESSAGE>
          `);
        }
      } catch (err) {
        console.error('[TallyXmlService] Error exporting stock items:', err);
      }
    }

    // 2. Export Vouchers if enabled
    if (options.exportVouchers) {
      try {
        let sql = `
          SELECT t.*, p.full_name as party_name, p.name_type as party_type
          FROM kb_transactions t
          LEFT JOIN kb_names p ON t.txn_name_id = p.name_id
          WHERE 1=1
        `;
        const params: any[] = [];
        if (options.fromDate) {
          sql += ' AND t.txn_date >= ?';
          params.push(options.fromDate);
        }
        if (options.toDate) {
          sql += ' AND t.txn_date <= ?';
          params.push(options.toDate);
        }
        sql += ' ORDER BY t.txn_date ASC, t.txn_id ASC';

        const txns = conn.prepare(sql).all(...params) as any[];

        for (const tx of txns) {
          const tallyDate = (tx.txn_date || '').replace(/-/g, '');
          const party = tx.party_name || 'Cash';
          const totalAmount = (Number(tx.txn_cash_amount) || 0) + (Number(tx.txn_balance_amount) || 0);

          let vchType = 'Sales';
          if (tx.txn_type === 1) vchType = 'Sales';
          else if (tx.txn_type === 2) vchType = 'Purchase';
          else if (tx.txn_type === 3) vchType = 'Receipt';
          else if (tx.txn_type === 4) vchType = 'Payment';
          else continue;

          xmlMessages.push(`
            <TALLYMESSAGE xmlns:UDF="TallyUDF">
              <VOUCHER VCHTYPE="${vchType}" ACTION="Create">
                <DATE>${tallyDate}</DATE>
                <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>
                <VOUCHERNUMBER>${escapeXml(tx.txn_ref_number_char || String(tx.txn_id))}</VOUCHERNUMBER>
                <PARTYLEDGERNAME>${escapeXml(party)}</PARTYLEDGERNAME>
                <NARRATION>${escapeXml(tx.txn_description || '')}</NARRATION>
                <ALLLEDGERENTRIES.LIST>
                  <LEDGERNAME>${escapeXml(party)}</LEDGERNAME>
                  <ISDEEMEDPOSITIVE>${vchType === 'Sales' || vchType === 'Payment' ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
                  <AMOUNT>${vchType === 'Sales' || vchType === 'Payment' ? `-${totalAmount.toFixed(2)}` : totalAmount.toFixed(2)}</AMOUNT>
                </ALLLEDGERENTRIES.LIST>
                <ALLLEDGERENTRIES.LIST>
                  <LEDGERNAME>${vchType === 'Sales' ? 'Sales Account' : vchType === 'Purchase' ? 'Purchase Account' : 'Cash'}</LEDGERNAME>
                  <ISDEEMEDPOSITIVE>${vchType === 'Sales' || vchType === 'Payment' ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE>
                  <AMOUNT>${vchType === 'Sales' || vchType === 'Payment' ? totalAmount.toFixed(2) : `-${totalAmount.toFixed(2)}`}</AMOUNT>
                </ALLLEDGERENTRIES.LIST>
              </VOUCHER>
            </TALLYMESSAGE>
          `);
        }
      } catch (err) {
        console.error('[TallyXmlService] Error exporting vouchers:', err);
      }
    }

    return `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters and Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        ${xmlMessages.join('\n')}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  }

  /**
   * Ingests TallyPrime Masters (<LEDGER> and <STOCKITEM>) into the active company DB.
   */
  public static importTallyXml(xmlContent: string): TallyImportResult {
    const conn = getDatabaseConnection();
    const errors: string[] = [];
    let importedLedgers = 0;
    let importedItems = 0;

    try {
      const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        trimValues: true,
      });

      const parsed = parser.parse(xmlContent);
      const envelope = parsed.ENVELOPE || parsed.envelope;
      if (!envelope) {
        throw new Error('Invalid Tally XML: Missing root <ENVELOPE> element');
      }

      const body = envelope.BODY || envelope.body;
      const importData = body?.IMPORTDATA || body?.importdata;
      const reqData = importData?.REQUESTDATA || importData?.requestdata;

      if (!reqData) {
        throw new Error('Invalid Tally XML: Missing <REQUESTDATA> container');
      }

      let messages = reqData.TALLYMESSAGE || reqData.tallymessage || [];
      if (!Array.isArray(messages)) {
        messages = [messages];
      }

      conn.transaction(() => {
        for (const msg of messages) {
          // Check for Ledger
          const ledger = msg.LEDGER || msg.ledger;
          if (ledger) {
            try {
              const name = ledger.NAME || ledger['@_NAME'] || ledger.LANGUAGENAME?.NAME;
              if (!name) continue;

              const parent = String(ledger.PARENT || '').toLowerCase();
              let nameType = 1; // Default customer
              if (parent.includes('creditor') || parent.includes('supplier')) {
                nameType = 2; // Supplier
              }

              const gstin = ledger.PARTYGSTIN || ledger.GSTIN || '';
              const state = ledger.LEDSTATENAME || ledger.STATENAME || '';
              const phone = ledger.LEDGERPHONE || ledger.PHONE || '';
              const email = ledger.EMAIL || '';
              const pincode = ledger.PINCODE || '';
              let address = '';
              if (ledger['ADDRESS.LIST']?.ADDRESS) {
                const addrs = ledger['ADDRESS.LIST'].ADDRESS;
                address = Array.isArray(addrs) ? addrs.join(', ') : String(addrs);
              }

              let openingBalance = 0;
              if (ledger.OPENINGBALANCE) {
                const rawBal = String(ledger.OPENINGBALANCE).trim();
                const isCr = rawBal.toLowerCase().includes('cr');
                const num = parseFloat(rawBal.replace(/[^0-9.-]/g, '')) || 0;
                openingBalance = isCr ? -Math.abs(num) : Math.abs(num);
              }

              // Upsert party
              const existing = conn.prepare('SELECT name_id FROM kb_names WHERE LOWER(full_name) = LOWER(?)').get(name) as any;
              if (existing) {
                conn.prepare(`
                  UPDATE kb_names SET
                    amount = ?, name_gstin_number = COALESCE(NULLIF(?, ''), name_gstin_number),
                    name_state = COALESCE(NULLIF(?, ''), name_state), phone_number = COALESCE(NULLIF(?, ''), phone_number),
                    email = COALESCE(NULLIF(?, ''), email), address = COALESCE(NULLIF(?, ''), address),
                    pincode = COALESCE(NULLIF(?, ''), pincode), name_type = ?
                  WHERE name_id = ?
                `).run(openingBalance, gstin, state, phone, email, address, pincode, nameType, existing.name_id);
              } else {
                conn.prepare(`
                  INSERT INTO kb_names (full_name, phone_number, email, amount, name_gstin_number, name_state, address, pincode, name_type, name_is_active, opening_balance)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                `).run(name, phone || null, email || null, openingBalance, gstin || null, state || null, address || null, pincode || null, nameType, openingBalance);
              }
              importedLedgers++;
            } catch (err: any) {
              errors.push(`Ledger import failed: ${err.message}`);
            }
          }

          // Check for StockItem
          const stockItem = msg.STOCKITEM || msg.stockitem;
          if (stockItem) {
            try {
              const name = stockItem.NAME || stockItem['@_NAME'];
              if (!name) continue;

              const hsn = stockItem.HSNCODE || stockItem.HSN || '';
              let salePrice = 0;
              let purchasePrice = 0;

              if (stockItem['STANDARDPRICELIST.LIST']?.RATE) {
                const r = String(stockItem['STANDARDPRICELIST.LIST'].RATE);
                salePrice = parseFloat(r.replace(/[^0-9.-]/g, '')) || 0;
              }
              if (stockItem['STANDARDCOSTLIST.LIST']?.RATE) {
                const r = String(stockItem['STANDARDCOSTLIST.LIST'].RATE);
                purchasePrice = parseFloat(r.replace(/[^0-9.-]/g, '')) || 0;
              }

              let stockQty = 0;
              if (stockItem.OPENINGBALANCE) {
                const rawBal = String(stockItem.OPENINGBALANCE);
                stockQty = parseFloat(rawBal.replace(/[^0-9.-]/g, '')) || 0;
              }

              let stockVal = 0;
              if (stockItem.OPENINGVALUE) {
                const rawVal = String(stockItem.OPENINGVALUE);
                stockVal = Math.abs(parseFloat(rawVal.replace(/[^0-9.-]/g, '')) || 0);
              }

              const existing = conn.prepare('SELECT item_id FROM kb_items WHERE LOWER(item_name) = LOWER(?)').get(name) as any;
              if (existing) {
                conn.prepare(`
                  UPDATE kb_items SET
                    item_sale_unit_price = ?, item_purchase_unit_price = ?,
                    item_stock_quantity = ?, item_stock_value = ?, item_hsn_sac_code = COALESCE(NULLIF(?, ''), item_hsn_sac_code)
                  WHERE item_id = ?
                `).run(salePrice, purchasePrice, stockQty, stockVal, hsn, existing.item_id);
              } else {
                conn.prepare(`
                  INSERT INTO kb_items (item_name, item_type, item_hsn_sac_code, item_sale_unit_price, item_purchase_unit_price, item_stock_quantity, item_stock_value, base_unit_id, item_tax_id, item_tax_type, item_is_active)
                  VALUES (?, 1, ?, ?, ?, ?, ?, 1, 1, 1, 1)
                `).run(name, hsn || null, salePrice, purchasePrice, stockQty, stockVal);
              }
              importedItems++;
            } catch (err: any) {
              errors.push(`Stock item import failed: ${err.message}`);
            }
          }
        }
      });

      return {
        success: errors.length === 0 || importedLedgers > 0 || importedItems > 0,
        importedLedgers,
        importedItems,
        errors,
      };
    } catch (err: any) {
      return {
        success: false,
        importedLedgers: 0,
        importedItems: 0,
        errors: [err.message || 'Failed to parse Tally XML file'],
      };
    }
  }
}
