import { ipcMain } from 'electron';
import {
  CompanyAnalyticsDrilldownKey,
  CompanyHubAnalyticsPeriod,
  PublishSocialPostInput,
  SaveSocialChannelInput,
  SocialPlatformId,
} from '../../src/types/company-hub';
import { CompanyHubService } from '../services/company-hub.service';

export function registerCompanyHubIPC(): void {
  ipcMain.handle(
    'companyHub:getAnalytics',
    async (_, period: CompanyHubAnalyticsPeriod = 'this_fy', customStart?: string, customEnd?: string) => {
      try {
        const analytics = CompanyHubService.getAnalytics(period, undefined, customStart, customEnd);
        return { success: true, analytics };
      } catch (err: any) {
        console.error('[IPC] companyHub:getAnalytics error:', err);
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle(
    'companyHub:getDrilldown',
    async (
      _,
      metricKey: CompanyAnalyticsDrilldownKey,
      period: CompanyHubAnalyticsPeriod = 'this_fy',
      customStart?: string,
      customEnd?: string,
      filterParam?: string
    ) => {
      try {
        const drilldown = CompanyHubService.getDrilldown(
          metricKey,
          period,
          undefined,
          customStart,
          customEnd,
          filterParam
        );
        return { success: true, drilldown };
      } catch (err: any) {
        console.error('[IPC] companyHub:getDrilldown error:', err);
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('companyHub:listSocialChannels', async () => {
    try {
      const channels = CompanyHubService.listSocialChannels();
      return { success: true, channels };
    } catch (err: any) {
      console.error('[IPC] companyHub:listSocialChannels error:', err);
      return { success: false, channels: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('companyHub:saveSocialChannel', async (_, input: SaveSocialChannelInput) => {
    try {
      const channel = CompanyHubService.saveSocialChannel(input);
      return { success: true, channel };
    } catch (err: any) {
      console.error('[IPC] companyHub:saveSocialChannel error:', err);
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle(
    'companyHub:openSocialAuthWindow',
    async (_, platform: Exclude<SocialPlatformId, 'whatsapp'>) => {
      try {
        return await CompanyHubService.openSocialAuthWindow(platform);
      } catch (err: any) {
        console.error('[IPC] companyHub:openSocialAuthWindow error:', err);
        return { success: false, url: '', error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('companyHub:listSocialPosts', async (_, limit = 30) => {
    try {
      const posts = CompanyHubService.listSocialPosts(limit);
      return { success: true, posts };
    } catch (err: any) {
      console.error('[IPC] companyHub:listSocialPosts error:', err);
      return { success: false, posts: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('companyHub:publishSocialPost', async (_, input: PublishSocialPostInput) => {
    try {
      return await CompanyHubService.publishSocialPost(input);
    } catch (err: any) {
      console.error('[IPC] companyHub:publishSocialPost error:', err);
      return { success: false, results: {}, error: err?.message || String(err) };
    }
  });
}
