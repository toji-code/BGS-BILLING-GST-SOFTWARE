import React from 'react';
import { BarChart3, FileSpreadsheet, Printer, Search } from 'lucide-react';
import { DateRangePickers } from './CalendarDatePicker';
import { toLocalYMD } from '../../utils/date';

export type StandardDatePreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'half_year'
  | 'this_year'
  | 'custom';

export const PRESET_LABELS: { id: Exclude<StandardDatePreset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_quarter', label: 'This Quarter' },
  { id: 'half_year', label: 'Half Year' },
  { id: 'this_year', label: 'This Year' },
];

/** Compute timezone-safe local YYYY-MM-DD bounds for a preset */
export function getPresetDateRange(preset: Exclude<StandardDatePreset, 'custom'>): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const todayStr = toLocalYMD(now);

  switch (preset) {
    case 'today': {
      return { startDate: todayStr, endDate: todayStr };
    }
    case 'this_week': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
      return { startDate: toLocalYMD(start), endDate: todayStr };
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: toLocalYMD(start), endDate: todayStr };
    }
    case 'last_month': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { startDate: toLocalYMD(start), endDate: toLocalYMD(end) };
    }
    case 'this_quarter': {
      const q = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), q * 3, 1);
      return { startDate: toLocalYMD(start), endDate: todayStr };
    }
    case 'half_year': {
      const start = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
      return { startDate: toLocalYMD(start), endDate: todayStr };
    }
    case 'this_year': {
      return { startDate: `${now.getFullYear()}-01-01`, endDate: todayStr };
    }
  }
}

interface TransactionFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  searchPlaceholder?: string;

  activePreset: StandardDatePreset;
  onPresetChange: (preset: Exclude<StandardDatePreset, 'custom'>, startDate: string, endDate: string) => void;

  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;

  onAnalyticsClick: () => void;
  analyticsTitle?: string;
  onExportClick: () => void;
  exportTitle?: string;
  onPrintClick: () => void;
  printTitle?: string;

  extraLeftControls?: React.ReactNode;
  children?: React.ReactNode; // Optional second row (e.g. status filter pills)
}

export const TransactionFilterBar: React.FC<TransactionFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  onSearchKeyDown,
  searchPlaceholder = 'Search Reference ID, party...',
  activePreset,
  onPresetChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onAnalyticsClick,
  analyticsTitle = 'Open Analytics Dashboard',
  onExportClick,
  exportTitle = 'Export to Excel / CSV',
  onPrintClick,
  printTitle = 'Print Register',
  extraLeftControls,
  children,
}) => {
  return (
    <div className="bg-card border border-border/80 rounded-2xl p-3.5 shadow-sm space-y-3">
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
        {/* Left: Compact Horizontal Search Bar + Optional Category/Filter Control */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-40 xl:w-44">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder={searchPlaceholder}
              className="w-full bg-secondary/30 border border-border rounded-xl pl-8 pr-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          {extraLeftControls}
        </div>

        {/* Middle: Time Presets (Default: This Month) */}
        <div className="inline-flex flex-wrap items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-border text-[11px] font-medium">
          {PRESET_LABELS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const range = getPresetDateRange(preset.id);
                  onPresetChange(preset.id, range.startDate, range.endDate);
                }}
                className={`px-2 py-1 rounded-lg transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Right: Dual Calendar From/To Pickers + Functional Analytics, Excel, Print Icons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <DateRangePickers
            startDate={startDate}
            endDate={endDate}
            onStartChange={onStartDateChange}
            onEndChange={onEndDateChange}
            variant="compact"
          />

          <div className="h-5 w-px bg-border mx-0.5 hidden sm:block" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAnalyticsClick}
              className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-blue-600 hover:bg-secondary transition-colors"
              title={analyticsTitle}
            >
              <BarChart3 className="w-4 h-4 text-blue-600" />
            </button>

            <button
              type="button"
              onClick={onExportClick}
              className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-emerald-600 hover:bg-secondary transition-colors"
              title={exportTitle}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            </button>

            <button
              type="button"
              onClick={onPrintClick}
              className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              title={printTitle}
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
};
