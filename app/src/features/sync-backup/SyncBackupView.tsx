import React from 'react';
import { LiveMultiPcSyncView } from './LiveMultiPcSyncView';

/**
 * Legacy compatibility export — defaults to pure Live Multi-PC Sync view.
 */
export const SyncBackupView: React.FC = () => {
  return <LiveMultiPcSyncView />;
};
