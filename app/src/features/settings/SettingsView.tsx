import React, { useEffect, useState, useMemo } from 'react';
import {
  Sliders,
  Receipt,
  Printer,
  FileSpreadsheet,
  MessageSquare,
  Users,
  Package,
  ShieldCheck,
  BookOpen,
  Globe,
  Check,
  Save,
  RefreshCw,
  Search,
  ExternalLink,
  ChevronRight,
  Info,
  DollarSign,
  QrCode,
  Smartphone,
  Send,
  AlertCircle,
  KeyRound,
  Lock,
} from 'lucide-react';
import { Card, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { SettingsMap } from '../../types/settings';
import { useTaxStore } from '../../store/tax.store';
import { useItemStore } from '../../store/item.store';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore, TextSizeOption, SidebarSizeOption } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';

type SettingsCategory =
  | 'general'
  | 'transaction'
  | 'print'
  | 'taxes'
  | 'message'
  | 'party'
  | 'item'
  | 'users'
  | 'accounting'
  | 'multi-currency';

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <div
    onClick={() => onChange(!checked)}
    className="flex items-start justify-between gap-3 cursor-pointer py-1.5 select-none group"
  >
    <div className="flex-1 pr-2">
      <div className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors">{label}</div>
      {description && <div className="text-[11px] text-muted-foreground">{description}</div>}
    </div>
    <div
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
        checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </div>
  </div>
);

export const SettingsView: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general');
  const [settings, setSettings] = useState<SettingsMap>({});
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Print sub-tab
  const [printTab, setPrintTab] = useState<'regular' | 'thermal'>('regular');
  const [selectedInvoiceTheme, setSelectedInvoiceTheme] = useState('tally');
  const [selectedThermalTheme, setSelectedThermalTheme] = useState('theme3');
  const [thermalPageSize, setThermalPageSize] = useState<'2inch' | '3inch' | '4inch'>('3inch');

  // Message sub-state
  const [messageChannel, setMessageChannel] = useState<'vyapar' | 'whatsapp'>('vyapar');
  const [selectedTxnTypeMsg, setSelectedTxnTypeMsg] = useState('Sale');

  // Stores
  const { textSize, setTextSize, sidebarSize, setSidebarSize } = useUIStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();
  const { units, categories, loadUnits, loadCategories } = useItemStore();
  const { activeCompany, companies } = useCompanyStore();
  const { users, currentUser, loadUsers, lockScreen } = useAuthStore();
  const { theme, toggleTheme } = useUIStore();

  useEffect(() => {
    loadSettings();
    loadTaxCodes();
    loadUnits();
    loadCategories();
    loadUsers();
  }, [loadTaxCodes, loadUnits, loadCategories, loadUsers]);

  const loadSettings = async () => {
    if (window.api) {
      const data = await window.api.getSettings();
      setSettings(data || {});
      if (data) {
        Object.entries(data).forEach(([k, v]) => localStorage.setItem('setting_' + k, String(v)));
      }
    }
  };

  const getBool = (key: string, defaultVal: boolean = false): boolean => {
    if (settings[key] === undefined) return defaultVal;
    return settings[key] === '1' || settings[key] === 'true';
  };

  const getVal = (key: string, defaultVal: string = ''): string => {
    return settings[key] !== undefined ? settings[key] : defaultVal;
  };

  const updateSetting = async (key: string, value: string | boolean) => {
    const strVal = typeof value === 'boolean' ? (value ? '1' : '0') : value;
    // Optimistic update
    setSettings((prev) => ({ ...prev, [key]: strVal }));
    localStorage.setItem('setting_' + key, strVal);

    if (window.api) {
      await window.api.setSetting(key, strVal);
      setSaveToast(`Setting updated: ${key.replace(/_/g, ' ')}`);
      setTimeout(() => setSaveToast(null), 2500);
    }
  };

  // Nav items matching Vyapar's left sidebar
  const navItems: { id: SettingsCategory; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'general', label: 'GENERAL', icon: Sliders },
    { id: 'transaction', label: 'TRANSACTION', icon: Receipt },
    { id: 'print', label: 'PRINT', icon: Printer },
    { id: 'taxes', label: 'TAXES & GST', icon: FileSpreadsheet },
    { id: 'message', label: 'TRANSACTION MESSAGE', icon: MessageSquare },
    { id: 'party', label: 'PARTY', icon: Users },
    { id: 'item', label: 'ITEM', icon: Package },
    { id: 'users', label: 'USER ROLES & PIN', icon: ShieldCheck },
    { id: 'accounting', label: 'ACCOUNTING', icon: BookOpen },
    { id: 'multi-currency', label: 'MULTI CURRENCY', icon: Globe },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-7.5rem)] max-w-[1600px] mx-auto rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
      {/* Top Header Bar */}
      <div className="h-14 px-6 border-b border-border bg-card flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-foreground tracking-tight">Settings Suite</h1>
            <p className="text-xs text-muted-foreground">Configure business parameters, GST, invoice designer, and print templates</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {saveToast && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium animate-in fade-in duration-200">
              <Check className="w-3.5 h-3.5" />
              <span>{saveToast}</span>
            </div>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={loadSettings}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className="w-3 h-3" />
            Reload
          </Button>
        </div>
      </div>

      {/* Main Container: Left Navigation Sidebar + Right Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Category Menu */}
        <div className="w-64 border-r border-border bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex flex-col py-2 shrink-0 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeCategory === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveCategory(item.id)}
                className={`flex items-center justify-between px-4 py-3 text-xs font-semibold tracking-wider transition-all text-left ${isActive
                  ? 'bg-blue-600 text-white font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
              </button>
            );
          })}
        </div>

        {/* Right Content Pane */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-card/20">
          {/* 1. GENERAL SETTINGS */}
          {activeCategory === 'general' && (
            <div className="space-y-6 max-w-5xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Application Section */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-4">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Application
                    </h3>
                    <div className="space-y-3">
                      <ToggleSwitch
                        checked={getBool('app_passcode_enabled')}
                        onChange={(val) => updateSetting('app_passcode_enabled', val)}
                        label="Enable Passcode"
                        description="Require user PIN on launch and unlock"
                      />

                      <div className="pt-1">
                        <label className="text-xs font-semibold text-foreground block mb-1">
                          Business Currency
                        </label>
                        <select
                          value={getVal('app_currency', '₹')}
                          onChange={(e) => updateSetting('app_currency', e.target.value)}
                          className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground"
                        >
                          <option value="₹">₹ - Indian Rupee (INR)</option>
                          <option value="$">$ - US Dollar (USD)</option>
                          <option value="€">€ - Euro (EUR)</option>
                          <option value="£">£ - British Pound (GBP)</option>
                          <option value="AED">AED - UAE Dirham</option>
                        </select>
                      </div>

                      <div className="pt-1">
                        <label className="text-xs font-semibold text-foreground block mb-1">
                          Decimal Places (Amounts)
                        </label>
                        <select
                          value={getVal('app_decimal_places', '2')}
                          onChange={(e) => updateSetting('app_decimal_places', e.target.value)}
                          className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground"
                        >
                          <option value="0">0 (e.g. ₹ 100)</option>
                          <option value="2">2 (e.g. ₹ 100.00)</option>
                          <option value="3">3 (e.g. ₹ 100.000)</option>
                          <option value="4">4 (e.g. ₹ 100.0000)</option>
                        </select>
                      </div>

                      {/* Point 9: App Text Size & Sidebar Size */}
                      <div className="pt-1">
                        <label className="text-xs font-semibold text-foreground block mb-1">
                          App Text Size
                        </label>
                        <select
                          value={textSize}
                          onChange={(e) => setTextSize(e.target.value as TextSizeOption)}
                          className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground font-medium"
                        >
                          <option value="compact">Compact (95%)</option>
                          <option value="comfortable">Comfortable - Default (105%)</option>
                          <option value="large">Large (115%)</option>
                          <option value="extra-large">Extra Large (125%)</option>
                        </select>
                      </div>

                      <div className="pt-1">
                        <label className="text-xs font-semibold text-foreground block mb-1">
                          Sidebar Size
                        </label>
                        <select
                          value={sidebarSize}
                          onChange={(e) => setSidebarSize(e.target.value as SidebarSizeOption)}
                          className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground font-medium"
                        >
                          <option value="standard">Standard (Compact)</option>
                          <option value="large">Large - Default (Comfortable)</option>
                          <option value="extra-large">Extra Large (Wide)</option>
                        </select>
                      </div>

                      {/* Point 24: Keep Left Sidebar sub-menus expanded on startup */}
                      <ToggleSwitch
                        checked={getBool('sidebarSubmenusExpandedByDefault', false)}
                        onChange={(val) => {
                          updateSetting('sidebarSubmenusExpandedByDefault', val);
                          localStorage.setItem('sidebarSubmenusExpandedByDefault', String(val));
                          window.dispatchEvent(new Event('sidebarSubmenusPreferenceChanged'));
                        }}
                        label="Keep Left Sidebar sub-menus expanded on startup"
                        description="When enabled, Sale, Purchase, Cash & Bank, and Inventory submenus will stay expanded by default on launch"
                      />

                      <label className="flex items-start gap-2.5 cursor-pointer text-xs pt-1">
                        <input
                          type="checkbox"
                          checked={getBool('app_show_gstin', true)}
                          onChange={(e) => updateSetting('app_show_gstin', e.target.checked)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                        />
                        <div>
                          <span className="font-semibold text-foreground">GSTIN Number</span>
                          <p className="text-[11px] text-muted-foreground">Show and validate GSTIN fields across parties</p>
                        </div>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={getBool('app_stop_negative_stock', false)}
                          onChange={(e) => updateSetting('app_stop_negative_stock', e.target.checked)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                        />
                        <div>
                          <span className="font-semibold text-foreground">Stop Sale on Negative Stock</span>
                          <p className="text-[11px] text-muted-foreground">Block billing when item inventory is insufficient</p>
                        </div>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={getBool('app_block_new_items', false)}
                          onChange={(e) => updateSetting('app_block_new_items', e.target.checked)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                        />
                        <div>
                          <span className="font-semibold text-foreground">Block New Items from Txn Form</span>
                          <p className="text-[11px] text-muted-foreground">Disallow ad-hoc item creation inside invoice editor</p>
                        </div>
                      </label>
                    </div>
                  </CardContent>
                </Card>

                {/* Multi-Firm & Godowns */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-4">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Multi-Firm & Godowns
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={getBool('app_multi_firm_enabled', true)}
                          onChange={(e) => updateSetting('app_multi_firm_enabled', e.target.checked)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                        />
                        <div>
                          <span className="font-semibold text-foreground">Multi Firm Support</span>
                          <p className="text-[11px] text-muted-foreground">Operate multiple business entities in one app</p>
                        </div>
                      </label>

                      <div className="p-3 bg-secondary/40 rounded-lg border border-border text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">{activeCompany?.name || 'My Company'}</span>
                          <Badge variant="default" className="text-[10px]">DEFAULT</Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">State: {activeCompany?.state || 'GST Registered'}</p>
                        {activeCompany?.gstin && (
                          <p className="text-[10px] font-mono text-muted-foreground">GSTIN: {activeCompany.gstin}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-border">
                        <span className="text-xs font-semibold text-foreground block mb-1">
                          Stock Transfer Between Godowns
                        </span>
                        <p className="text-[11px] text-muted-foreground mb-2">
                          Manage multiple warehouses and inter-store inventory transfers.
                        </p>
                        <label className="flex items-center gap-2 cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={getBool('app_godowns_enabled', true)}
                            onChange={(e) => updateSetting('app_godowns_enabled', e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary"
                          />
                          <span className="font-medium text-foreground">Godown management & Stock transfer</span>
                        </label>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Backup & View Customization */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-4">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Backup & View
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={getBool('app_auto_backup', true)}
                            onChange={(e) => updateSetting('app_auto_backup', e.target.checked)}
                            className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                          />
                          <div>
                            <span className="font-semibold text-foreground">Auto Backup on Close</span>
                            <p className="text-[11px] text-muted-foreground">Generate encrypted SQLite snapshot upon app exit</p>
                          </div>
                        </label>
                      </div>

                      <div>
                        <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={getBool('app_audit_trail', true)}
                            onChange={(e) => updateSetting('app_audit_trail', e.target.checked)}
                            className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                          />
                          <div>
                            <span className="font-semibold text-foreground">Statutory Audit Trail</span>
                            <p className="text-[11px] text-muted-foreground">Log every modification in compliance with MCA norms</p>
                          </div>
                        </label>
                      </div>

                      <div className="pt-2 border-t border-border space-y-2">
                        <span className="text-xs font-semibold text-foreground block">
                          Desktop Theme Mode
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant={theme === 'light' ? 'primary' : 'outline'}
                            onClick={() => theme !== 'light' && toggleTheme()}
                            className="text-xs h-7 flex-1"
                          >
                            Light Theme
                          </Button>
                          <Button
                            size="sm"
                            variant={theme === 'dark' ? 'primary' : 'outline'}
                            onClick={() => theme !== 'dark' && toggleTheme()}
                            className="text-xs h-7 flex-1"
                          >
                            Dark Mode
                          </Button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border space-y-2">
                        <span className="text-xs font-semibold text-foreground block">
                          Screen Zoom Scale
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {['90%', '100%', '110%', '120%'].map((scale) => (
                            <button
                              key={scale}
                              onClick={() => updateSetting('app_screen_scale', scale)}
                              className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${getVal('app_screen_scale', '100%') === scale
                                ? 'bg-primary text-primary-foreground border-primary font-bold'
                                : 'border-border hover:bg-secondary text-foreground'
                                }`}
                            >
                              {scale}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* More Transactions Row */}
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5">
                  <h3 className="text-sm font-bold text-foreground mb-3">
                    Transaction Types Enabled
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_enable_estimate', true)}
                        onChange={(e) => updateSetting('txn_enable_estimate', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Estimate / Quotation</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_enable_proforma', true)}
                        onChange={(e) => updateSetting('txn_enable_proforma', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Proforma Invoice</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_enable_orders', true)}
                        onChange={(e) => updateSetting('txn_enable_orders', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Sale & Purchase Orders</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_enable_delivery_challan', true)}
                        onChange={(e) => updateSetting('txn_enable_delivery_challan', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Delivery Challan</span>
                    </label>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 2. TRANSACTION SETTINGS */}
          {activeCategory === 'transaction' && (
            <div className="space-y-6 max-w-5xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Header & General */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-3 text-xs">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Transaction Header
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_header_invoice_no', true)}
                        onChange={(e) => updateSetting('txn_header_invoice_no', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span className="font-medium text-foreground">Auto-generate Invoice No.</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_header_add_time', true)}
                        onChange={(e) => updateSetting('txn_header_add_time', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Add Timestamp on Transactions</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_cash_sale_default', false)}
                        onChange={(e) => updateSetting('txn_cash_sale_default', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Default to Cash Sale party</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_po_details', true)}
                        onChange={(e) => updateSetting('txn_po_details', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Customer P.O. Details on Form</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_eway_bill', true)}
                        onChange={(e) => updateSetting('txn_eway_bill', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>E-Way Bill & Distance Fields</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer pt-2 border-t border-border">
                      <input
                        type="checkbox"
                        checked={getBool('autoFocusItemsAfterParty', true)}
                        onChange={(e) => updateSetting('autoFocusItemsAfterParty', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-medium text-foreground">Jump cursor directly to Items after selecting Party</span>
                        <p className="text-[10px] text-muted-foreground">Skip Phone and Address if Party is already saved</p>
                      </div>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer pt-2 border-t border-border">
                      <input
                        type="checkbox"
                        checked={getBool('confirmCloseVoucher', true)}
                        onChange={(e) => updateSetting('confirmCloseVoucher', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-medium text-foreground">Confirm before closing Sale / Purchase bills</span>
                        <p className="text-[10px] text-muted-foreground">Show discard warning dialog when clicking X on an open bill form</p>
                      </div>
                    </label>
                  </CardContent>
                </Card>

                {/* Items Table Formatting */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-3 text-xs">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Items Table Columns
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_item_tax_inclusive', true)}
                        onChange={(e) => updateSetting('txn_item_tax_inclusive', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span className="font-medium text-foreground">Inclusive / Exclusive Tax Rate</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_show_purchase_price', true)}
                        onChange={(e) => updateSetting('txn_show_purchase_price', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Display Item Purchase Price</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_show_last_sale_price', true)}
                        onChange={(e) => updateSetting('txn_show_last_sale_price', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Show Last 5 Sale Prices</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_item_free_qty', false)}
                        onChange={(e) => updateSetting('txn_item_free_qty', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Free Item Quantity (Buy X Get Y)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_item_show_profit', true)}
                        onChange={(e) => updateSetting('txn_item_show_profit', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span>Show Profit Margin while billing</span>
                    </label>
                  </CardContent>
                </Card>

                {/* Totals & Rounding */}
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-3 text-xs">
                    <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                      Taxes, Round-off & Billing
                    </h3>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('txn_round_off', true)}
                        onChange={(e) => updateSetting('txn_round_off', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span className="font-semibold text-foreground">Auto Round Off Total</span>
                    </label>
                    <p className="text-[11px] text-muted-foreground">Nearest to ₹ 1.00 decimal precision</p>

                    <div className="pt-2 border-t border-border">
                      <span className="font-semibold text-foreground block mb-1.5">Billing Interface Mode</span>
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="billing_mode"
                            value="full"
                            checked={getVal('txn_billing_mode', 'full') === 'full'}
                            onChange={(e) => updateSetting('txn_billing_mode', e.target.value)}
                            className="text-primary"
                          />
                          <span>Full GST Enterprise Mode</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="billing_mode"
                            value="lite"
                            checked={getVal('txn_billing_mode', 'full') === 'lite'}
                            onChange={(e) => updateSetting('txn_billing_mode', e.target.value)}
                            className="text-primary"
                          />
                          <span>Lite / Retail Quick Mode</span>
                        </label>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Prefixes Section */}
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5">
                  <h3 className="text-sm font-bold text-foreground mb-3">
                    Transaction Document Prefixes
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    {[
                      { key: 'prefix_sale', label: 'Sale Invoice', def: 'INV-' },
                      { key: 'prefix_pos', label: 'POS Receipt', def: 'POS-' },
                      { key: 'prefix_purchase', label: 'Purchase Bill', def: 'PUR-' },
                      { key: 'prefix_credit_note', label: 'Credit Note', def: 'CN-' },
                      { key: 'prefix_debit_note', label: 'Debit Note', def: 'DN-' },
                      { key: 'prefix_quotation', label: 'Estimate / Quote', def: 'EST-' },
                      { key: 'prefix_proforma', label: 'Proforma Invoice', def: 'PI-' },
                      { key: 'prefix_receipt', label: 'Payment-In', def: 'REC-' },
                    ].map((item) => (
                      <div key={item.key} className="space-y-1">
                        <label className="font-semibold text-foreground text-[11px]">{item.label}</label>
                        <Input
                          value={getVal(item.key, item.def)}
                          onChange={(e) => updateSetting(item.key, e.target.value)}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 3. PRINT & INVOICE DESIGNER WITH LIVE PREVIEW */}
          {activeCategory === 'print' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Controls: 5 cols */}
              <div className="lg:col-span-5 space-y-4">
                {/* Print Sub-Tabs */}
                <div className="flex border-b border-border bg-card rounded-t-lg overflow-hidden">
                  <button
                    onClick={() => setPrintTab('regular')}
                    className={`flex-1 py-2.5 text-xs font-bold tracking-wider border-b-2 transition-all ${printTab === 'regular'
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    REGULAR PRINTER (A4 / A5)
                  </button>
                  <button
                    onClick={() => setPrintTab('thermal')}
                    className={`flex-1 py-2.5 text-xs font-bold tracking-wider border-b-2 transition-all ${printTab === 'thermal'
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    THERMAL PRINTER (ESC/POS)
                  </button>
                </div>

                {printTab === 'regular' ? (
                  <Card className="border-border shadow-sm bg-card">
                    <CardContent className="p-5 space-y-4 text-xs">
                      <div>
                        <span className="font-bold text-foreground block mb-2">Invoice Themes</span>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: 'tally', name: 'Tally Theme' },
                            { id: 'gst', name: 'GST Classic' },
                            { id: 'modern', name: 'Minimal Modern' },
                          ].map((t) => (
                            <button
                              key={t.id}
                              onClick={() => setSelectedInvoiceTheme(t.id)}
                              className={`p-2.5 rounded-lg border text-center font-medium transition-all ${selectedInvoiceTheme === t.id
                                ? 'border-primary bg-primary/10 text-primary font-bold shadow-sm'
                                : 'border-border hover:bg-secondary text-foreground'
                                }`}
                            >
                              {t.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-border">
                        <span className="font-bold text-foreground block">Header & Business Details</span>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_logo', true)}
                            onChange={(e) => updateSetting('print_show_logo', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Company Logo</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_address', true)}
                            onChange={(e) => updateSetting('print_show_address', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Company Address & State</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_gstin', true)}
                            onChange={(e) => updateSetting('print_show_gstin', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print GSTIN on Invoices</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_bank_details', true)}
                            onChange={(e) => updateSetting('print_show_bank_details', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Bank Account & IFSC Code</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_upi_qr', true)}
                            onChange={(e) => updateSetting('print_show_upi_qr', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Dynamic UPI Payment QR Code</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('print_show_terms', true)}
                            onChange={(e) => updateSetting('print_show_terms', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Terms & Conditions & Signature</span>
                        </label>
                      </div>

                      <div className="pt-2 border-t border-border">
                        <label className="font-bold text-foreground block mb-1">Paper Size</label>
                        <select
                          value={getVal('print_paper_size', 'A4')}
                          onChange={(e) => updateSetting('print_paper_size', e.target.value)}
                          className="w-full h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground"
                        >
                          <option value="A4">A4 (Standard 210 x 297 mm)</option>
                          <option value="A5">A5 (Half 148 x 210 mm)</option>
                          <option value="Letter">US Letter</option>
                        </select>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="border-border shadow-sm bg-card">
                    <CardContent className="p-5 space-y-4 text-xs">
                      <div>
                        <span className="font-bold text-foreground block mb-2">Thermal Paper Width</span>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: '2inch', label: '2 Inch (58mm)' },
                            { id: '3inch', label: '3 Inch (68mm)' },
                            { id: '4inch', label: '4 Inch (88mm)' },
                          ].map((size) => (
                            <button
                              key={size.id}
                              onClick={() => setThermalPageSize(size.id as any)}
                              className={`p-2 rounded-lg border text-center font-medium transition-all ${thermalPageSize === size.id
                                ? 'border-blue-600 bg-blue-600 text-white font-bold'
                                : 'border-border hover:bg-secondary text-foreground'
                                }`}
                            >
                              {size.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-border">
                        <span className="font-bold text-foreground block">Thermal Receipt Hardware</span>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('thermal_bold_styling', true)}
                            onChange={(e) => updateSetting('thermal_bold_styling', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Use Bold Text Styling for Headers</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('thermal_auto_cut', true)}
                            onChange={(e) => updateSetting('thermal_auto_cut', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Auto Cut Paper After Printing (ESC/POS)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('thermal_open_cash_drawer', false)}
                            onChange={(e) => updateSetting('thermal_open_cash_drawer', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Kick Cash Drawer via RJ11 pulse</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={getBool('thermal_print_upi_qr', true)}
                            onChange={(e) => updateSetting('thermal_print_upi_qr', e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>Print Dynamic UPI QR on Thermal Slip</span>
                        </label>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Right: LIVE INVOICE / THERMAL PREVIEW PANE: 7 cols */}
              <div className="lg:col-span-7 bg-white text-slate-900 border border-border shadow-md rounded-xl p-6 min-h-[560px]">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Live Rendered Preview ({printTab === 'regular' ? 'Tax Invoice' : 'Thermal Receipt'})
                  </span>
                  <Badge variant="outline" className="text-[10px] text-slate-600 bg-slate-50">
                    {printTab === 'regular' ? `${selectedInvoiceTheme.toUpperCase()} THEME` : `${thermalPageSize.toUpperCase()}`}
                  </Badge>
                </div>

                {printTab === 'regular' ? (
                  /* Regular A4 Invoice Preview */
                  <div className="text-xs font-sans border border-slate-300 rounded p-4 space-y-3 bg-white">
                    {/* Header */}
                    <div className="flex justify-between items-start border-b border-slate-300 pb-3">
                      <div>
                        <h2 className="text-base font-black text-slate-900">{activeCompany?.name || 'MY ENTERPRISE'}</h2>
                        {getBool('print_show_address', true) && (
                          <p className="text-[11px] text-slate-600">{activeCompany?.state ? `Commercial Hub, ${activeCompany.state}` : '123 Market Street, Commercial Hub'}</p>
                        )}
                        {getBool('print_show_gstin', true) && (
                          <p className="text-[11px] font-mono text-slate-800">GSTIN: {activeCompany?.gstin || '29AAAAA0000A1Z5'}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-black text-blue-700 tracking-wider">TAX INVOICE</span>
                        <p className="text-[11px] font-mono">Invoice #: INV-2026-001</p>
                        <p className="text-[11px] text-slate-600">Date: 27/11/2026</p>
                      </div>
                    </div>

                    {/* Bill To & Ship To */}
                    <div className="grid grid-cols-2 gap-4 bg-slate-50 p-2.5 rounded border border-slate-200 text-[11px]">
                      <div>
                        <span className="font-bold text-slate-800 block">BILL TO:</span>
                        <p className="font-semibold text-slate-900">ACME Retailers Ltd</p>
                        <p className="text-slate-600">MG Road, Bengaluru, Karnataka</p>
                        <p className="font-mono text-slate-700">GSTIN: 29ABCDE1234F1Z5</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-800 block">DETAILS:</span>
                        <p className="text-slate-700">Place of Supply: Karnataka (29)</p>
                        <p className="text-slate-700">Payment Terms: Immediate / Cash</p>
                      </div>
                    </div>

                    {/* Items Table */}
                    <table className="w-full text-[11px] border border-slate-300 border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-left">
                          <th className="p-1.5 border-r border-slate-300">#</th>
                          <th className="p-1.5 border-r border-slate-300">Item Description</th>
                          <th className="p-1.5 border-r border-slate-300">HSN</th>
                          <th className="p-1.5 border-r border-slate-300 text-right">Qty</th>
                          <th className="p-1.5 border-r border-slate-300 text-right">Rate</th>
                          <th className="p-1.5 border-r border-slate-300 text-right">GST %</th>
                          <th className="p-1.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-slate-200">
                          <td className="p-1.5 border-r border-slate-200">1</td>
                          <td className="p-1.5 border-r border-slate-200 font-medium">BGS Premium Cotton Shirt</td>
                          <td className="p-1.5 border-r border-slate-200 font-mono">6205</td>
                          <td className="p-1.5 border-r border-slate-200 text-right font-mono">2.00 PCS</td>
                          <td className="p-1.5 border-r border-slate-200 text-right font-mono">₹ 900.00</td>
                          <td className="p-1.5 border-r border-slate-200 text-right font-mono">5.0%</td>
                          <td className="p-1.5 text-right font-mono font-semibold">₹ 1,890.00</td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Tax & Totals Breakdown */}
                    <div className="flex justify-between items-start pt-2">
                      <div className="w-1/2 space-y-1.5 text-[10px]">
                        {getBool('print_show_bank_details', true) && (
                          <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                            <span className="font-bold text-slate-800 block">Bank Details:</span>
                            <p>Bank: HDFC Bank | A/C: 50200012345678</p>
                            <p>IFSC: HDFC0001234 | Branch: Indiranagar</p>
                          </div>
                        )}
                        {getBool('print_show_terms', true) && (
                          <p className="text-slate-500 italic">Terms: Goods once sold will not be taken back without valid bill.</p>
                        )}
                      </div>

                      <div className="w-48 text-[11px] space-y-1 font-mono">
                        <div className="flex justify-between text-slate-600">
                          <span>Taxable Value:</span>
                          <span>₹ 1,800.00</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST (2.5%):</span>
                          <span>₹ 45.00</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST (2.5%):</span>
                          <span>₹ 45.00</span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-1 text-xs">
                          <span>Grand Total:</span>
                          <span className="text-blue-700">₹ 1,890.00</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Thermal Receipt Preview */
                  <div className="mx-auto max-w-xs font-mono text-[11px] p-4 bg-white border border-dashed border-slate-400 rounded shadow-sm text-slate-900 space-y-2">
                    <div className="text-center space-y-0.5">
                      <p className="font-bold text-sm tracking-wider">{activeCompany?.name || 'MY STORE'}</p>
                      <p className="text-[10px] text-slate-600">Tax Invoice / Cash Receipt</p>
                      <p className="text-[10px]">Ph: +91 9876543210</p>
                      <div className="border-b border-dashed border-slate-400 my-1.5" />
                    </div>

                    <div className="flex justify-between text-[10px]">
                      <span>Rcpt: #POS-0042</span>
                      <span>27/11/26 14:32</span>
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-1" />

                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span>1x Cotton Shirt</span>
                        <span>₹ 945.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>2x Milk 500ml</span>
                        <span>₹ 60.00</span>
                      </div>
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-1" />

                    <div className="space-y-0.5 text-right font-bold">
                      <div className="flex justify-between">
                        <span>ITEMS: 2 (QTY: 3)</span>
                        <span>₹ 1,005.00</span>
                      </div>
                      <div className="flex justify-between text-slate-600 font-normal text-[10px]">
                        <span>INCL. GST (5%):</span>
                        <span>₹ 47.85</span>
                      </div>
                      <div className="flex justify-between text-blue-700 text-xs pt-1 border-t border-slate-200">
                        <span>NET PAYABLE:</span>
                        <span>₹ 1,005.00</span>
                      </div>
                    </div>

                    {getBool('thermal_print_upi_qr', true) && (
                      <div className="text-center pt-2">
                        <div className="inline-block p-1 border border-slate-400 rounded bg-slate-50">
                          <QrCode className="w-16 h-16 text-slate-800 mx-auto" />
                        </div>
                        <p className="text-[9px] text-slate-500 mt-1">Scan & Pay via UPI</p>
                      </div>
                    )}

                    <div className="text-center pt-2 border-t border-dashed border-slate-400 text-[10px]">
                      <p>*** THANK YOU VISIT AGAIN ***</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. TAXES & GST */}
          {activeCategory === 'taxes' && (
            <div className="space-y-6 max-w-5xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                    GST & Statutory Tax Settings
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_enable_gst', true)}
                        onChange={(e) => updateSetting('tax_enable_gst', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Enable Goods & Services Tax (GST)</span>
                        <p className="text-[11px] text-muted-foreground">Calculate IGST, CGST, and SGST across vouchers</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_enable_hsn', true)}
                        onChange={(e) => updateSetting('tax_enable_hsn', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Enable HSN / SAC Codes</span>
                        <p className="text-[11px] text-muted-foreground">Require classification codes on products and services</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_reverse_charge', false)}
                        onChange={(e) => updateSetting('tax_reverse_charge', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Reverse Charge Mechanism (RCM)</span>
                        <p className="text-[11px] text-muted-foreground">Enable reverse charge liability handling on purchases</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_place_of_supply', true)}
                        onChange={(e) => updateSetting('tax_place_of_supply', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">State Place of Supply Determination</span>
                        <p className="text-[11px] text-muted-foreground">Automatically toggle Intra-State (CGST+SGST) vs Inter-State (IGST)</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_composition_scheme', false)}
                        onChange={(e) => updateSetting('tax_composition_scheme', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Composition Scheme Dealer</span>
                        <p className="text-[11px] text-muted-foreground">Suppresses tax collection from buyers per Section 10</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('tax_enable_tcs', false)}
                        onChange={(e) => updateSetting('tax_enable_tcs', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Enable TCS (Tax Collected at Source)</span>
                        <p className="text-[11px] text-muted-foreground">Collect statutory 206C(1H) on high-value turnovers</p>
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>

              {/* Active Tax Codes Table */}
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5">
                  <h3 className="text-sm font-bold text-foreground mb-3 flex items-center justify-between">
                    <span>Configured Tax Slabs</span>
                    <Badge variant="outline" className="text-xs">{taxCodes.length} Slabs</Badge>
                  </h3>
                  <div className="border border-border rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-secondary/50 border-b border-border text-left font-semibold text-muted-foreground">
                          <th className="p-2.5">Tax Slab Name</th>
                          <th className="p-2.5 text-right">Combined Rate</th>
                          <th className="p-2.5 text-right">CGST %</th>
                          <th className="p-2.5 text-right">SGST %</th>
                          <th className="p-2.5 text-right">IGST %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {taxCodes.map((tc) => {
                          const rate = Number(tc.tax_rate ?? tc.rate_percent ?? 0);
                          const half = rate / 2;
                          return (
                            <tr key={tc.tax_code_id} className="hover:bg-secondary/30 transition-colors">
                              <td className="p-2.5 font-medium text-foreground">{tc.tax_code_name || tc.tax_name}</td>
                              <td className="p-2.5 text-right font-mono font-bold text-primary">{rate.toFixed(1)}%</td>
                              <td className="p-2.5 text-right font-mono text-muted-foreground">{half.toFixed(2)}%</td>
                              <td className="p-2.5 text-right font-mono text-muted-foreground">{half.toFixed(2)}%</td>
                              <td className="p-2.5 text-right font-mono text-muted-foreground">{rate.toFixed(1)}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 5. TRANSACTION MESSAGE (WHATSAPP / SMS) */}
          {activeCategory === 'message' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-6xl">
              <div className="lg:col-span-7 space-y-4">
                <Card className="border-border shadow-sm bg-card">
                  <CardContent className="p-5 space-y-4 text-xs">
                    <div>
                      <span className="font-bold text-foreground block mb-2">Message Provider</span>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => setMessageChannel('vyapar')}
                          className={`p-3 rounded-lg border flex items-center justify-between transition-all ${messageChannel === 'vyapar'
                            ? 'border-primary bg-primary/10 text-primary font-bold shadow-sm'
                            : 'border-border hover:bg-secondary text-foreground'
                            }`}
                        >
                          <div className="flex items-center gap-2">
                            <Send className="w-4 h-4 text-red-500" />
                            <span>Send via BGS SMS</span>
                          </div>
                          <Badge variant="default" className="text-[10px] bg-amber-500 text-white">100 CREDITS</Badge>
                        </button>

                        <button
                          onClick={() => setMessageChannel('whatsapp')}
                          className={`p-3 rounded-lg border flex items-center justify-between transition-all ${messageChannel === 'whatsapp'
                            ? 'border-emerald-600 bg-emerald-500/10 text-emerald-600 font-bold shadow-sm'
                            : 'border-border hover:bg-secondary text-foreground'
                            }`}
                        >
                          <div className="flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-emerald-500" />
                            <span>Personal WhatsApp</span>
                          </div>
                          <span className="text-[10px] text-emerald-600 font-medium">Free</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-border">
                      <span className="font-bold text-foreground block">Automatic Triggers</span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'msg_auto_sale', label: 'Sales Invoices' },
                          { key: 'msg_auto_payment_in', label: 'Payment-In Receipt' },
                          { key: 'msg_auto_orders', label: 'Sale Orders' },
                          { key: 'msg_auto_estimate', label: 'Quotations' },
                        ].map((m) => (
                          <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={getBool(m.key, true)}
                              onChange={(e) => updateSetting(m.key, e.target.checked)}
                              className="rounded border-border text-primary"
                            />
                            <span>{m.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-border">
                      <span className="font-bold text-foreground block">Message Template Body</span>
                      <textarea
                        rows={4}
                        value={getVal('msg_template_sale', 'Thanks for your purchase with us! Purchase Details: Invoice: {invoice_no}, Amount: ₹ {amount}, Balance: ₹ {balance}.')}
                        onChange={(e) => updateSetting('msg_template_sale', e.target.value)}
                        className="w-full p-2.5 text-xs rounded-lg border border-border bg-background text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground">Available variables: {'{invoice_no}'}, {'{amount}'}, {'{received}'}, {'{balance}'}, {'{company}'}</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right: Simulated WhatsApp Chat Bubble */}
              <div className="lg:col-span-5 bg-[#EFEAE2] dark:bg-slate-900 border border-border rounded-xl p-5 shadow-sm space-y-3 min-h-[420px]">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 border-b border-black/10 dark:border-white/10 pb-2">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>Customer WhatsApp View</span>
                </div>

                <div className="pt-4 flex flex-col items-end">
                  <div className="bg-[#DCF8C6] dark:bg-emerald-950 text-slate-900 dark:text-slate-100 p-3.5 rounded-2xl rounded-tr-none shadow-sm max-w-sm text-xs space-y-2 border border-emerald-300/40">
                    <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-semibold text-[11px] pb-1 border-b border-emerald-400/20">
                      <span>📎 PDF Invoice Attached</span>
                    </div>
                    <p className="leading-relaxed">
                      Thanks for your purchase with <strong>{activeCompany?.name || 'My Enterprise'}</strong>!
                    </p>
                    <div className="bg-white/60 dark:bg-black/20 p-2 rounded text-[11px] font-mono space-y-0.5">
                      <p>Invoice: #INV-2026-001</p>
                      <p>Total Amount: ₹ 1,890.00</p>
                      <p>Received: ₹ 1,890.00</p>
                      <p className="text-emerald-700 dark:text-emerald-400 font-bold">Outstanding Balance: ₹ 0.00</p>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">View live invoice: bgs.bill/v/4982</p>
                    <span className="text-[9px] text-slate-400 block text-right mt-1">14:35 ✓✓</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. PARTY SETTINGS */}
          {activeCategory === 'party' && (
            <div className="space-y-6 max-w-4xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                    Party Master Settings
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('party_grouping', true)}
                        onChange={(e) => updateSetting('party_grouping', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Party Grouping</span>
                        <p className="text-[11px] text-muted-foreground">Classify parties by Retailer, Wholesaler, VIP, Distributor</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('party_shipping_address', true)}
                        onChange={(e) => updateSetting('party_shipping_address', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Shipping Addresses</span>
                        <p className="text-[11px] text-muted-foreground">Support separate billing and delivery destination addresses</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('party_loyalty_points', false)}
                        onChange={(e) => updateSetting('party_loyalty_points', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Customer Loyalty Points</span>
                        <p className="text-[11px] text-muted-foreground">Reward retail shoppers with points redeemable at checkout</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('party_payment_reminder', true)}
                        onChange={(e) => updateSetting('party_payment_reminder', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Payment Reminders</span>
                        <p className="text-[11px] text-muted-foreground">Alert for due receivable balances after specified days</p>
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 7. ITEM SETTINGS */}
          {activeCategory === 'item' && (
            <div className="space-y-6 max-w-4xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                    Item & Inventory Preferences
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('item_barcode_scanning', true)}
                        onChange={(e) => updateSetting('item_barcode_scanning', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Barcode & SKU Scanner</span>
                        <p className="text-[11px] text-muted-foreground">Auto-focus barcode input for rapid USB / Laser scanner</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('item_low_stock_dialog', true)}
                        onChange={(e) => updateSetting('item_low_stock_dialog', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Low Stock Alert Dialog</span>
                        <p className="text-[11px] text-muted-foreground">Warn biller when item quantity reaches reorder threshold</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('item_batch_tracking', true)}
                        onChange={(e) => updateSetting('item_batch_tracking', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Batch & Expiry Date Tracking</span>
                        <p className="text-[11px] text-muted-foreground">Track pharmaceutical & FMCG batch numbers and expiration dates</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('item_serial_tracking', true)}
                        onChange={(e) => updateSetting('item_serial_tracking', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Serial / IMEI Tracking</span>
                        <p className="text-[11px] text-muted-foreground">Track individual serial numbers for electronics & warranty</p>
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 8. USER MANAGEMENT & RBAC */}
          {activeCategory === 'users' && (
            <div className="space-y-6 max-w-4xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">User Roles & Access Control (RBAC)</h3>
                      <p className="text-xs text-muted-foreground">Manage biller, accountant, and admin access privileges</p>
                    </div>
                    <Button size="sm" onClick={lockScreen} className="text-xs h-8 gap-1.5 bg-red-600 hover:bg-red-700 text-white">
                      <Lock className="w-3.5 h-3.5" />
                      Lock Terminal
                    </Button>
                  </div>

                  <div className="divide-y divide-border">
                    {users.map((u) => (
                      <div key={u.user_id} className="py-3 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{u.username}</span>
                            <Badge variant={u.role === 'ADMIN' ? 'default' : 'secondary'} className="text-[10px]">
                              {u.role}
                            </Badge>
                            {u.has_pin && (
                              <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                                <KeyRound className="w-3 h-3" /> PIN Protected
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {u.role === 'ADMIN'
                              ? 'Unrestricted access to all accounting, settings, and reports'
                              : u.role === 'ACCOUNTANT'
                                ? 'Access to ledgers, reports, and tax compliance without destructive settings'
                                : 'Restricted to POS and sales billing only'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 9. ACCOUNTING */}
          {activeCategory === 'accounting' && (
            <div className="space-y-6 max-w-4xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                    Double-Entry Accounting & Ledger
                  </h3>
                  <div className="space-y-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('acc_enabled', true)}
                        onChange={(e) => updateSetting('acc_enabled', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Enable Double-Entry Accounting Module</span>
                        <p className="text-[11px] text-muted-foreground">Post balanced debit and credit ledger journals for all transactions</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('acc_show_gstr1_errors', true)}
                        onChange={(e) => updateSetting('acc_show_gstr1_errors', e.target.checked)}
                        className="mt-0.5 rounded border-border text-primary"
                      />
                      <div>
                        <span className="font-semibold text-foreground">Show GSTR-1 Mismatch Badges</span>
                        <p className="text-[11px] text-muted-foreground">Highlight missing party GSTINs or invalid HSNs directly on invoices</p>
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 10. MULTI CURRENCY */}
          {activeCategory === 'multi-currency' && (
            <div className="space-y-6 max-w-4xl">
              <Card className="border-border shadow-sm bg-card">
                <CardContent className="p-5 space-y-4 text-xs">
                  <div className="p-4 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900 flex items-start gap-3">
                    <Globe className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-blue-900 dark:text-blue-100">Multi-Currency International Billing</h4>
                      <p className="text-[11px] text-blue-700 dark:text-blue-300 mt-0.5 leading-relaxed">
                        Manage export transactions, overseas clients, and cross-border currencies with custom conversion rates.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={getBool('currency_live_exchange', false)}
                        onChange={(e) => updateSetting('currency_live_exchange', e.target.checked)}
                        className="rounded border-border text-primary"
                      />
                      <span className="font-semibold text-foreground">Auto-fetch Live RBI / Forex Exchange Rates</span>
                    </label>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
