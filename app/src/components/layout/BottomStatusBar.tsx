import React from 'react';
import { Database, HardDrive, WifiOff } from 'lucide-react';
import { useUIStore } from '../../store/ui.store';

export const BottomStatusBar: React.FC = () => {
  const { dbHealth } = useUIStore();

  return (
    <footer className="h-7 border-t border-border bg-card/70 px-4 flex items-center justify-between text-[11px] text-muted-foreground select-none z-20">
      <div className="flex items-center gap-4">
        {/* Database Status */}
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <Database className="w-3 h-3 text-emerald-500" />
          <span className="font-medium text-foreground">
            SQLite Database: <span className="text-emerald-500 font-semibold">Online (WAL Mode)</span>
          </span>
        </div>

        {/* Latency */}
        {dbHealth && (
          <div className="hidden sm:flex items-center gap-1">
            <span>Latency: {dbHealth.latencyMs}ms</span>
          </div>
        )}

        {/* Table count */}
        {dbHealth && (
          <div className="hidden md:flex items-center gap-1">
            <span>Tables: {dbHealth.tablesCount}</span>
            <span>•</span>
            <span>Slabs: {dbHealth.taxesCount}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* Offline indicator */}
        <div className="flex items-center gap-1">
          <WifiOff className="w-3 h-3 text-muted-foreground" />
          <span>Offline-First (100% Local Storage)</span>
        </div>

        {/* Last backup indicator */}
        <div className="hidden sm:flex items-center gap-1 text-foreground">
          <HardDrive className="w-3 h-3 text-primary" />
          <span>Automatic Backups Active</span>
        </div>
      </div>
    </footer>
  );
};
