import { ipcMain } from 'electron';
import { SalesRepository } from '../db/repositories/sales.repo';
import { OnlineStoreRepository } from '../db/repositories/online-store.repo';
import { CreateSalesTransactionInput, SalesFilter, TXN_TYPE_SALE_ORDER } from '../../src/types/transaction';

export function registerSalesIPC(): void {
  const repo = new SalesRepository();
  const onlineStoreRepo = new OnlineStoreRepository();

  ipcMain.handle('sales:create', async (_, data: CreateSalesTransactionInput) => {
    try {
      const transaction = repo.createSalesTransaction(data);
      return { success: true, transaction };
    } catch (err: any) {
      console.error('[IPC] sales:create error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('sales:update', async (_, txnId: number, data: CreateSalesTransactionInput) => {
    try {
      const transaction = repo.updateSalesTransaction(txnId, data);
      return { success: true, transaction };
    } catch (err: any) {
      console.error('[IPC] sales:update error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('sales:list', async (_, filter?: SalesFilter) => {
    try {
      if (!filter?.txn_type || filter.txn_type === TXN_TYPE_SALE_ORDER) {
        try {
          onlineStoreRepo.ensureMissingLinkedSaleOrders();
        } catch {
          // ignore if online_store_orders table is not yet seeded
        }
      }
      return repo.listSalesTransactions(filter);
    } catch (err: any) {
      console.error('[IPC] sales:list error:', err);
      return [];
    }
  });

  ipcMain.handle('sales:get', async (_, id: number) => {
    try {
      return repo.getSalesTransactionById(id);
    } catch (err: any) {
      console.error('[IPC] sales:get error:', err);
      return null;
    }
  });

  ipcMain.handle('sales:convert', async (_, sourceId: number, targetType: number) => {
    try {
      const transaction = repo.convertTransaction(sourceId, targetType);
      return { success: true, transaction };
    } catch (err: any) {
      console.error('[IPC] sales:convert error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('sales:cancel', async (_, id: number) => {
    try {
      const success = repo.cancelSalesTransaction(id);
      return { success };
    } catch (err: any) {
      console.error('[IPC] sales:cancel error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('sales:stats', async () => {
    try {
      return repo.getSalesSummaryStats();
    } catch (err: any) {
      console.error('[IPC] sales:stats error:', err);
      return {
        totalSalesAmount: 0,
        totalReceivedAmount: 0,
        totalBalanceDue: 0,
        totalInvoicesCount: 0,
        paidInvoicesCount: 0,
        unpaidInvoicesCount: 0,
        partialInvoicesCount: 0,
      };
    }
  });

  ipcMain.handle('sales:paymentTypes', async () => {
    try {
      return repo.listPaymentTypes();
    } catch (err: any) {
      console.error('[IPC] sales:paymentTypes error:', err);
      return [];
    }
  });

  ipcMain.handle('sales:nextNumber', async (_, txnType: number) => {
    try {
      return repo.getNextVoucherNumber(txnType);
    } catch (err: any) {
      console.error('[IPC] sales:nextNumber error:', err);
      return { refNumber: 'INV-0001', prefixVal: 'INV-' };
    }
  });
}
