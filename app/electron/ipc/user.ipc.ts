import { ipcMain } from 'electron';
import { UserRepository } from '../db/repositories/user.repo';
import { CreateUserInput } from '../../src/types/user';

export function registerUserIPC(): void {
  const repo = new UserRepository();

  ipcMain.handle('user:list', async () => {
    try {
      const users = repo.listUsers();
      return { success: true, users };
    } catch (err: any) {
      return { success: false, users: [], error: err.message };
    }
  });

  ipcMain.handle('user:verifyPin', async (_, userId: number, pin: string) => {
    try {
      const isValid = repo.verifyPin(userId, pin);
      return { success: true, isValid };
    } catch (err: any) {
      return { success: false, isValid: false, error: err.message };
    }
  });

  ipcMain.handle('user:setPin', async (_, userId: number, pin: string | null) => {
    try {
      const changed = repo.setPin(userId, pin);
      return { success: changed };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:create', async (_, input: CreateUserInput) => {
    try {
      const user = repo.createUser(input);
      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:update', async (_, userId: number, input: Partial<CreateUserInput>) => {
    try {
      const user = repo.updateUser(userId, input);
      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });
}
