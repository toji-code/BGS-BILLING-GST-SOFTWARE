import { ipcMain } from 'electron';
import { ActivityLoggerService, LogActivityInput } from '../services/activity-logger.service';
import { ActivityLogFilter } from '../../src/types/user';
import { canRoleViewActivityLogs } from '../../src/utils/role-permissions';

export function registerActivityLogsIPC(): void {
  ipcMain.handle('logs:record', async (_, input: LogActivityInput) => {
    try {
      const logId = ActivityLoggerService.log(input);
      return { success: true, logId };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('logs:list', async (_, filter?: ActivityLogFilter) => {
    try {
      const actor = ActivityLoggerService.getCurrentActor();
      if (!canRoleViewActivityLogs(actor.userRole)) {
        return {
          success: false,
          logs: [],
          total: 0,
          summary: {
            totalToday: 0,
            createdOrUpdated: 0,
            deletionsAndCancellations: 0,
            activeUsersCount: 0,
            uniqueUsers: [],
          },
          error: 'Access Denied: Forensic Activity Logs are restricted strictly to the Owner account.',
        };
      }
      const res = ActivityLoggerService.listLogs(filter || {});
      return { success: true, ...res };
    } catch (err: any) {
      return {
        success: false,
        logs: [],
        total: 0,
        summary: {
          totalToday: 0,
          createdOrUpdated: 0,
          deletionsAndCancellations: 0,
          activeUsersCount: 0,
          uniqueUsers: [],
        },
        error: err.message,
      };
    }
  });
}
