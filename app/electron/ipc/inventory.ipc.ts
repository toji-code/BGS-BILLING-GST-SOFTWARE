import { ipcMain } from 'electron';
import { InventoryRepository } from '../db/repositories/inventory.repo';
import { ActivityLoggerService } from '../services/activity-logger.service';
import { SyncEngineService } from '../services/sync-engine.service';
import { BatchFilter, SerialFilter, StockMovementFilter, StoreInput, StoreTransferInput, UpsertBatchInput } from '../../src/types/inventory';

export function registerInventoryIPC(): void {
  const invRepo = new InventoryRepository();

  // Stores
  ipcMain.handle('inventory:listStores', async () => {
    try {
      return invRepo.listStores();
    } catch (err: any) {
      console.error('[IPC] inventory:listStores error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:createStore', async (_event, input: StoreInput) => {
    try {
      const store = invRepo.createStore(input);
      SyncEngineService.recordSyncMutation({ tableName: 'stores', pkValue: store.store_id, operation: 'UPSERT' });
      ActivityLoggerService.log({
        actionType: 'CREATE',
        moduleName: 'Inventory',
        description: `Created warehouse/godown "${store.store_name}"`,
        entityType: 'warehouse',
        entityId: store.store_id,
      });
      return { success: true, store };
    } catch (err: any) {
      console.error('[IPC] inventory:createStore error:', err);
      return { success: false, error: err.message || 'Failed to create warehouse' };
    }
  });

  ipcMain.handle('inventory:updateStore', async (_event, id: number, input: Partial<StoreInput>) => {
    try {
      const store = invRepo.updateStore(id, input);
      SyncEngineService.recordSyncMutation({ tableName: 'stores', pkValue: id, operation: 'UPSERT' });
      return { success: true, store };
    } catch (err: any) {
      console.error('[IPC] inventory:updateStore error:', err);
      return { success: false, error: err.message || 'Failed to update warehouse' };
    }
  });

  ipcMain.handle('inventory:storeStockSummary', async (_event, storeId?: number) => {
    try {
      return invRepo.getStoreStockSummary(storeId);
    } catch (err: any) {
      console.error('[IPC] inventory:storeStockSummary error:', err);
      throw err;
    }
  });

  // Transfers
  ipcMain.handle('inventory:transferStock', async (_event, input: StoreTransferInput) => {
    try {
      const transfer = invRepo.transferStock(input);
      SyncEngineService.recordSyncMutation({ tableName: 'store_transfers', pkValue: transfer.transfer_id, operation: 'UPSERT' });
      for (const ti of input.items || []) {
        if (ti.item_id) SyncEngineService.recordItemGraph(ti.item_id);
      }
      ActivityLoggerService.log({
        actionType: 'CREATE',
        moduleName: 'Inventory',
        description: `Transferred stock between warehouses (Ref: ${input.reference_no || `#${transfer.transfer_id}`})`,
        entityType: 'stock_transfer',
        entityId: transfer.transfer_id,
      });
      return { success: true, transfer };
    } catch (err: any) {
      console.error('[IPC] inventory:transferStock error:', err);
      return { success: false, error: err.message || 'Failed to transfer stock' };
    }
  });

  ipcMain.handle('inventory:listTransfers', async () => {
    try {
      return invRepo.listStoreTransfers();
    } catch (err: any) {
      console.error('[IPC] inventory:listTransfers error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:getTransferById', async (_event, transferId: number) => {
    try {
      return invRepo.getStoreTransferById(transferId);
    } catch (err: any) {
      console.error('[IPC] inventory:getTransferById error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:getWarehouseInventory', async (_event, storeId?: number) => {
    try {
      return invRepo.getWarehouseInventory(storeId);
    } catch (err: any) {
      console.error('[IPC] inventory:getWarehouseInventory error:', err);
      throw err;
    }
  });

  ipcMain.handle(
    'inventory:updateStoreRackBin',
    async (_event, storeId: number, itemId: number, rackBinLocation: string, minStockLevel?: number) => {
      try {
        invRepo.updateStoreRackBin(storeId, itemId, rackBinLocation, minStockLevel);
        return { success: true };
      } catch (err: any) {
        console.error('[IPC] inventory:updateStoreRackBin error:', err);
        return { success: false, error: err.message || 'Failed to update rack/bin' };
      }
    }
  );

  ipcMain.handle('inventory:listStockMovements', async (_event, filter?: StockMovementFilter) => {
    try {
      return invRepo.listStockMovements(filter);
    } catch (err: any) {
      console.error('[IPC] inventory:listStockMovements error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:reconcileStock', async () => {
    try {
      const result = invRepo.reconcileWarehouseStock();
      return { success: true, ...result };
    } catch (err: any) {
      console.error('[IPC] inventory:reconcileStock error:', err);
      return { success: false, error: err.message || 'Failed to reconcile stock' };
    }
  });

  // Batches
  ipcMain.handle('inventory:listBatches', async (_event, filter?: BatchFilter) => {
    try {
      return invRepo.listBatches(filter);
    } catch (err: any) {
      console.error('[IPC] inventory:listBatches error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:upsertBatch', async (_event, input: UpsertBatchInput) => {
    try {
      const batch = invRepo.upsertItemBatch(input);
      return { success: true, batch };
    } catch (err: any) {
      console.error('[IPC] inventory:upsertBatch error:', err);
      return { success: false, error: err.message || 'Failed to save batch' };
    }
  });

  ipcMain.handle('inventory:deleteBatch', async (_event, batchId: number) => {
    try {
      const success = invRepo.deleteItemBatch(batchId);
      if (success) {
        ActivityLoggerService.log({
          actionType: 'DELETE',
          moduleName: 'Inventory',
          description: `Deleted batch #${batchId}`,
          entityType: 'batch',
          entityId: batchId,
        });
      }
      return { success };
    } catch (err: any) {
      console.error('[IPC] inventory:deleteBatch error:', err);
      return { success: false, error: err.message || 'Failed to delete batch' };
    }
  });

  // Serials
  ipcMain.handle('inventory:listSerials', async (_event, filter?: SerialFilter) => {
    try {
      return invRepo.listSerials(filter);
    } catch (err: any) {
      console.error('[IPC] inventory:listSerials error:', err);
      throw err;
    }
  });

  ipcMain.handle('inventory:lookupSerial', async (_event, serialNumber: string) => {
    try {
      return invRepo.lookupSerial(serialNumber);
    } catch (err: any) {
      console.error('[IPC] inventory:lookupSerial error:', err);
      throw err;
    }
  });
}
