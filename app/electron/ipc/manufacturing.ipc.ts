import { ipcMain } from 'electron';
import { ManufacturingRepository } from '../db/repositories/manufacturing.repo';
import { CreateBOMInput, ExecuteProductionInput } from '../../src/types/manufacturing';

export function registerManufacturingIPC(): void {
  const mfgRepo = new ManufacturingRepository();

  // BOM
  ipcMain.handle('manufacturing:listBOMs', async () => {
    try {
      return mfgRepo.listBOMs();
    } catch (err: any) {
      console.error('[IPC] manufacturing:listBOMs error:', err);
      throw err;
    }
  });

  ipcMain.handle('manufacturing:getBOM', async (_event, id: number) => {
    try {
      return mfgRepo.getBOMById(id);
    } catch (err: any) {
      console.error('[IPC] manufacturing:getBOM error:', err);
      throw err;
    }
  });

  ipcMain.handle('manufacturing:createBOM', async (_event, input: CreateBOMInput) => {
    try {
      const bom = mfgRepo.createBOM(input);
      return { success: true, bom };
    } catch (err: any) {
      console.error('[IPC] manufacturing:createBOM error:', err);
      return { success: false, error: err.message || 'Failed to create BOM recipe' };
    }
  });

  ipcMain.handle('manufacturing:updateBOM', async (_event, id: number, input: CreateBOMInput) => {
    try {
      const bom = mfgRepo.updateBOM(id, input);
      return { success: true, bom };
    } catch (err: any) {
      console.error('[IPC] manufacturing:updateBOM error:', err);
      return { success: false, error: err.message || 'Failed to update BOM recipe' };
    }
  });

  ipcMain.handle('manufacturing:deleteBOM', async (_event, id: number) => {
    try {
      const success = mfgRepo.deleteBOM(id);
      return { success };
    } catch (err: any) {
      console.error('[IPC] manufacturing:deleteBOM error:', err);
      return { success: false, error: err.message || 'Failed to delete BOM recipe' };
    }
  });

  // Production Execution
  ipcMain.handle('manufacturing:executeProduction', async (_event, input: ExecuteProductionInput) => {
    try {
      const order = mfgRepo.executeProduction(input);
      return { success: true, order };
    } catch (err: any) {
      console.error('[IPC] manufacturing:executeProduction error:', err);
      return { success: false, error: err.message || 'Failed to execute production' };
    }
  });

  ipcMain.handle('manufacturing:listOrders', async () => {
    try {
      return mfgRepo.listManufacturingOrders();
    } catch (err: any) {
      console.error('[IPC] manufacturing:listOrders error:', err);
      throw err;
    }
  });
}
