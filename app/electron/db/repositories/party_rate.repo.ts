import { getDatabaseConnection, SQLiteConnection } from '../connection';

export interface BulkUpdateItemPayload {
  item_ids: number[];
  category_id?: number;
  tax_rate?: number;
  tax_code_id?: number;
  price_adjustment_type?: 'PERCENT_INCREASE' | 'PERCENT_DECREASE' | 'FLAT_SET';
  price_adjustment_value?: number;
}

export class PartyRateRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  public getPartyRate(partyId: number, itemId: number): number | null {
    const row = this.getConn().prepare(`
      SELECT custom_rate FROM kb_party_rates 
      WHERE party_id = ? AND item_id = ?
    `).get(partyId, itemId);

    return row ? Number(row.custom_rate) : null;
  }

  public setPartyRate(partyId: number, itemId: number, customRate: number): boolean {
    this.getConn().prepare(`
      INSERT INTO kb_party_rates (party_id, item_id, custom_rate, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(party_id, item_id) DO UPDATE SET
        custom_rate = excluded.custom_rate,
        updated_at = CURRENT_TIMESTAMP
    `).run(partyId, itemId, customRate);
    return true;
  }

  public listPartyRates(partyId: number): any[] {
    return this.getConn().prepare(`
      SELECT pr.*, i.item_name, i.item_code, i.sales_price, i.hsn_code
      FROM kb_party_rates pr
      JOIN kb_items i ON pr.item_id = i.item_id
      WHERE pr.party_id = ?
      ORDER BY i.item_name ASC
    `).all(partyId);
  }

  public deletePartyRate(partyId: number, itemId: number): boolean {
    this.getConn().prepare('DELETE FROM kb_party_rates WHERE party_id = ? AND item_id = ?').run(partyId, itemId);
    return true;
  }

  public bulkUpdateItems(payload: BulkUpdateItemPayload): { updated_count: number } {
    if (!payload.item_ids || payload.item_ids.length === 0) {
      return { updated_count: 0 };
    }

    return this.getConn().transaction(() => {
      let count = 0;
      for (const id of payload.item_ids) {
        const item = this.getConn().prepare('SELECT sales_price FROM kb_items WHERE item_id = ?').get(id);
        if (!item) continue;

        let newPrice = Number(item.sales_price);
        if (payload.price_adjustment_type === 'PERCENT_INCREASE' && payload.price_adjustment_value) {
          newPrice = Math.round((newPrice * (1 + payload.price_adjustment_value / 100)) * 100) / 100;
        } else if (payload.price_adjustment_type === 'PERCENT_DECREASE' && payload.price_adjustment_value) {
          newPrice = Math.round((newPrice * (1 - payload.price_adjustment_value / 100)) * 100) / 100;
        } else if (payload.price_adjustment_type === 'FLAT_SET' && payload.price_adjustment_value !== undefined) {
          newPrice = payload.price_adjustment_value;
        }

        const updates: string[] = ['sales_price = ?'];
        const params: any[] = [newPrice];

        if (payload.category_id !== undefined) {
          updates.push('category_id = ?');
          params.push(payload.category_id);
        }

        if (payload.tax_rate !== undefined) {
          updates.push('tax_rate = ?');
          params.push(payload.tax_rate);
        }

        if (payload.tax_code_id !== undefined) {
          updates.push('tax_code_id = ?');
          params.push(payload.tax_code_id);
        }

        params.push(id);
        const sql = `UPDATE kb_items SET ${updates.join(', ')} WHERE item_id = ?`;
        this.getConn().prepare(sql).run(...params);
        count++;
      }

      return { updated_count: count };
    });
  }
}
