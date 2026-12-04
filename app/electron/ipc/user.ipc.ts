import { ipcMain } from 'electron';
import { UserRepository } from '../db/repositories/user.repo';
import { CreateUserInput, CredentialType } from '../../src/types/user';
import { ActivityLoggerService } from '../services/activity-logger.service';
import { canRoleCreateStaff } from '../../src/utils/role-permissions';

export function registerUserIPC(): void {
  const repo = new UserRepository();

  ipcMain.handle('user:list', async (_, includeInactive = false) => {
    try {
      const users = repo.listUsers(Boolean(includeInactive));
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

  ipcMain.handle('user:setPin', async (_, userId: number, pin: string | null, ownerPassword?: string) => {
    try {
      const changed = repo.setPin(userId, pin, ownerPassword);
      return { success: changed };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:verifyOwnerPassword', async (_, ownerPassword: string) => {
    try {
      const res = repo.verifyOwnerSecret(ownerPassword);
      return {
        success: true,
        valid: res.valid,
        ownerName: res.ownerName,
        error: res.error,
      };
    } catch (err: any) {
      return { success: false, valid: false, error: err.message };
    }
  });

  ipcMain.handle('user:create', async (_, input: CreateUserInput) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      if (!canRoleCreateStaff(actor.userRole)) {
        return { success: false, error: 'Permission denied: Only Owner or Manager can create staff users.' };
      }
      const user = repo.createUser({ ...input, created_by_user_id: actor.userId });
      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:update', async (_, userId: number, input: Partial<CreateUserInput>) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      const user = repo.updateUser(userId, input, actor.userRole);
      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:delete', async (_, userId: number) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      const deleted = repo.deleteUser(userId, actor.userRole);
      return { success: deleted };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('user:getEditableCredential', async (_, userId: number) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      if (actor.userRole !== 'OWNER' && !canRoleCreateStaff(actor.userRole)) {
        return { success: false, error: 'Permission denied: Only Owner or Manager can inspect staff credentials.' };
      }
      const target = repo.getUser(userId);
      if (!target) {
        return { success: false, error: 'User account not found.' };
      }
      if (target.role === 'OWNER' && actor.userRole !== 'OWNER') {
        return { success: false, error: 'Permission denied: Only Owner can view Master Owner credentials.' };
      }
      return { success: true, ...repo.getEditableCredential(userId) };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'auth:loginQuickUser',
    async (_, input: { userId: number; passwordOrPin?: string; rememberDevice?: boolean }) => {
      try {
        return await repo.loginWithQuickUser(input);
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle('auth:switchUser', async (_, input: { userId: number; secretOrPin?: string }) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      return repo.switchActiveUser(input.userId, input.secretOrPin, actor.userRole);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // Live App Auth & 2FA Endpoints
  ipcMain.handle('auth:getStatus', async () => {
    try {
      return { success: true, ...repo.getAuthBootstrapStatus() };
    } catch (err: any) {
      return {
        success: false,
        needsOnboarding: false,
        hasRememberedSession: false,
        rememberedUser: null,
        hasGoogleOAuthConfigured: false,
        smtpConfigured: false,
        error: err.message,
      };
    }
  });

  ipcMain.handle(
    'auth:completeOnboarding',
    async (_, input: { username: string; email: string; password: string; rememberDevice?: boolean }) => {
      try {
        const res = repo.completeOnboarding(input);
        return { success: true, user: res.user };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle(
    'auth:loginWithPassword',
    async (_, input: { identifier: string; password: string; rememberDevice?: boolean }) => {
      try {
        return await repo.loginWithPassword(input);
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle('auth:loginWithGoogle', async (_, rememberDevice = true) => {
    try {
      return await repo.loginWithGoogle(rememberDevice);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:verify2FA', async (_, input: { challengeToken: string; code: string }) => {
    try {
      return await repo.verify2FALogin(input);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:resend2FAEmailOtp', async (_, challengeToken: string) => {
    try {
      return await repo.resend2FAEmailOtp(challengeToken);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('auth:sendPasswordResetOtp', async (_, email: string) => {
    try {
      return await repo.sendPasswordResetOtp(email);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'auth:resetPasswordWithOtp',
    async (_, input: { email: string; otp: string; newPassword: string; credentialType?: CredentialType }) => {
      try {
        return repo.resetPasswordWithOtp(input);
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle('auth:logout', async () => {
    try {
      repo.logoutSession();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('twoFactor:startTotpSetup', async (_, userId: number) => {
    try {
      const setup = await repo.startTotpSetup(userId);
      return { success: true, ...setup };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('twoFactor:verifyEnableTotp', async (_, userId: number, code: string) => {
    try {
      return repo.verifyAndEnableTotp(userId, code);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('twoFactor:sendEmailVerifyOtp', async (_, userId: number, email: string) => {
    try {
      return await repo.sendEmailVerificationOtp(userId, email);
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'twoFactor:confirmEmailVerifyOtp',
    async (_, userId: number, email: string, otp: string, enableAs2FA = true) => {
      try {
        return repo.confirmEmailAndEnable2FA(userId, email, otp, enableAs2FA);
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle(
    'twoFactor:disable',
    async (_, userId: number, passwordOrCode: string, channel?: 'ALL' | 'TOTP' | 'EMAIL') => {
      try {
        return repo.disableTwoFactor(userId, passwordOrCode, channel || 'ALL');
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle('security:getCentralSummary', async (_, userId?: number) => {
    try {
      return { success: true, summary: repo.getCentralSecuritySummary(userId) };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'security:saveGoogleToggles',
    async (
      _,
      input: { googleGmailEnabled?: boolean; googleDriveEnabled?: boolean; googleOtpEnabled?: boolean }
    ) => {
      try {
        return { success: true, summary: repo.saveGoogleServiceToggles(input) };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle('security:saveRecoveryEmail', async (_, email: string) => {
    try {
      return { success: true, summary: repo.saveRecoveryEmail(email) };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('security:generateMasterRecoveryKey', async () => {
    try {
      return { success: true, ...repo.generateMasterRecoveryKey() };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });
}
