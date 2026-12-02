import React, { useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  Plus,
  Edit2,
  Trash2,
  Star,
  CheckCircle2,
  Copy,
  Check,
  Landmark,
  Search,
  X,
  AlertTriangle,
  Printer,
} from 'lucide-react';
import { useBankingStore } from '../../store/banking.store';
import { usePrintStore } from '../../store/print.store';
import { useCompanyStore } from '../../store/company.store';
import { UpiQrCode } from '../../components/common/UpiQrCode';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

export interface BusinessUpiProfile {
  id: string;
  upi_id: string;
  payee_name: string;
  label: string;
  bank_account_id?: number | null;
  notes?: string;
  is_primary: boolean;
  created_at: string;
}

const SETTING_KEY = 'business_upi_profiles';

export const BusinessUpiView: React.FC = () => {
  const { accounts: bankAccounts, loadAccounts } = useBankingStore();
  const { config: printConfig, loadConfig: loadPrintConfig, setBusinessUpi } = usePrintStore();
  const { activeCompany } = useCompanyStore();

  const [profiles, setProfiles] = useState<BusinessUpiProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [testAmount, setTestAmount] = useState<string>('500');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<BusinessUpiProfile | null>(null);
  const [formState, setFormState] = useState({
    upi_id: '',
    payee_name: '',
    label: '',
    bank_account_id: '' as string | number,
    notes: '',
    is_primary: false,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Load saved UPI profiles cleanly from kb_settings + seed from printConfig/bankAccounts if empty
  useEffect(() => {
    loadAccounts();
    loadPrintConfig();

    const loadProfiles = async () => {
      try {
        let raw = '';
        if (window.api?.getSetting) {
          raw = (await window.api.getSetting(SETTING_KEY, '')) || '';
        }
        if (!raw) {
          raw = localStorage.getItem('setting_' + SETTING_KEY) || '';
        }

        let parsed: BusinessUpiProfile[] = [];
        if (raw) {
          try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) parsed = arr;
          } catch {
            parsed = [];
          }
        }

        // If user already configured a business UPI ID in print settings before Phase 21, import it automatically
        const existingPrimaryUpi = printConfig.upiId?.trim();
        if (parsed.length === 0 && existingPrimaryUpi) {
          parsed = [
            {
              id: `upi-${Date.now()}`,
              upi_id: existingPrimaryUpi,
              payee_name: printConfig.upiPayeeName || activeCompany?.name || 'Business Merchant',
              label: 'Primary Business UPI',
              bank_account_id: null,
              notes: 'Imported from Print & Invoice Settings',
              is_primary: true,
              created_at: new Date().toISOString(),
            },
          ];
          await persistProfiles(parsed);
        }

        setProfiles(parsed);
        if (parsed.length > 0) {
          const primary = parsed.find((p) => p.is_primary) || parsed[0];
          setSelectedId(primary.id);
        }
      } catch (err) {
        console.error('[BusinessUpiView] Failed to load UPI profiles:', err);
      }
    };

    loadProfiles();
  }, [loadAccounts, loadPrintConfig, printConfig.upiId, printConfig.upiPayeeName, activeCompany?.name]);

  const persistProfiles = async (next: BusinessUpiProfile[], syncPrimary = true) => {
    setProfiles(next);
    const serialized = JSON.stringify(next);
    localStorage.setItem('setting_' + SETTING_KEY, serialized);
    if (window.api?.setSetting) {
      await window.api.setSetting(SETTING_KEY, serialized);
    }

    if (syncPrimary) {
      const primary = next.find((p) => p.is_primary) || null;
      if (primary) {
        await setBusinessUpi(primary.upi_id, primary.payee_name);
      } else {
        await setBusinessUpi('', '');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bgs:data-changed'));
      }
    }
  };

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.upi_id.toLowerCase().includes(q) ||
        p.payee_name.toLowerCase().includes(q) ||
        p.label.toLowerCase().includes(q)
    );
  }, [profiles, searchQuery]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) || profiles[0] || null,
    [profiles, selectedId]
  );

  const primaryProfile = useMemo(
    () => profiles.find((p) => p.is_primary) || null,
    [profiles]
  );

  const openAddModal = () => {
    setEditingProfile(null);
    setFormError(null);
    setFormState({
      upi_id: '',
      payee_name: activeCompany?.name || '',
      label: profiles.length === 0 ? 'Primary Merchant UPI' : '',
      bank_account_id: '',
      notes: '',
      is_primary: profiles.length === 0,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (p: BusinessUpiProfile) => {
    setEditingProfile(p);
    setFormError(null);
    setFormState({
      upi_id: p.upi_id,
      payee_name: p.payee_name,
      label: p.label,
      bank_account_id: p.bank_account_id ?? '',
      notes: p.notes || '',
      is_primary: p.is_primary,
    });
    setIsModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const vpa = formState.upi_id.trim();
    if (!vpa || !vpa.includes('@')) {
      setFormError('Enter a valid UPI ID / VPA (e.g. yourshop@okicici or 9876543210@ybl).');
      return;
    }

    const payee = formState.payee_name.trim() || activeCompany?.name || 'Business Merchant';
    const label = formState.label.trim() || vpa;
    const linkedBankId = formState.bank_account_id ? Number(formState.bank_account_id) : null;

    let next: BusinessUpiProfile[];
    if (editingProfile) {
      next = profiles.map((p) => {
        if (p.id === editingProfile.id) {
          return {
            ...p,
            upi_id: vpa,
            payee_name: payee,
            label,
            bank_account_id: linkedBankId,
            notes: formState.notes.trim(),
            is_primary: formState.is_primary,
          };
        }
        return formState.is_primary ? { ...p, is_primary: false } : p;
      });
      showToast(`Updated UPI ID "${vpa}"`);
    } else {
      const created: BusinessUpiProfile = {
        id: `upi-${Date.now()}`,
        upi_id: vpa,
        payee_name: payee,
        label,
        bank_account_id: linkedBankId,
        notes: formState.notes.trim(),
        is_primary: formState.is_primary || profiles.length === 0,
        created_at: new Date().toISOString(),
      };
      next = (created.is_primary ? profiles.map((p) => ({ ...p, is_primary: false })) : [...profiles]).concat(created);
      setSelectedId(created.id);
      showToast(`Added UPI ID "${vpa}"`);
    }

    await persistProfiles(next, true);
    setIsModalOpen(false);
  };

  const handleSetPrimary = async (profile: BusinessUpiProfile) => {
    const next = profiles.map((p) => ({
      ...p,
      is_primary: p.id === profile.id,
    }));
    await persistProfiles(next, true);
    setSelectedId(profile.id);
    showToast(`Set "${profile.upi_id}" as Primary Active UPI ID for Invoices & POS`);
  };

  const handleDelete = async (profile: BusinessUpiProfile) => {
    if (!window.confirm(`Delete UPI ID "${profile.upi_id}" (${profile.label})?`)) return;
    let remaining = profiles.filter((p) => p.id !== profile.id);
    if (profile.is_primary && remaining.length > 0) {
      remaining = remaining.map((p, idx) => ({ ...p, is_primary: idx === 0 }));
    }
    await persistProfiles(remaining, true);
    if (selectedId === profile.id) {
      setSelectedId(remaining[0]?.id || null);
    }
    showToast(`Deleted UPI ID "${profile.upi_id}"`);
  };

  const handleCopy = (vpa: string, id: string) => {
    navigator.clipboard?.writeText(vpa);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const linkedBank = (id?: number | null) =>
    bankAccounts.find((b) => b.account_id === id) || null;

  return (
    <div className="min-h-full flex flex-col bg-background text-foreground">
      {/* Top Header */}
      <div className="px-6 py-3.5 border-b border-border bg-card/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-bold text-foreground">Business UPI IDs</h1>
              {primaryProfile ? (
                <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono text-[11px]">
                  Active Primary: {primaryProfile.upi_id}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[11px] text-amber-600 border-amber-500/30">
                  No Primary UPI Configured
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Manage merchant UPI handles, set the active primary QR for GST invoices &amp; thermal slips
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toastMsg && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {toastMsg}
            </span>
          )}
          <Button size="sm" onClick={openAddModal} className="gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white">
            <Plus className="w-4 h-4" />
            <span>Add UPI ID</span>
          </Button>
        </div>
      </div>

      {/* Master-Detail Split Workspace (~34% Left / ~66% Right) */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* LEFT RAIL: Saved UPI Handles List */}
        <aside className="w-full md:w-[34%] md:min-w-[290px] md:max-w-[400px] border-r border-border bg-card/30 flex flex-col md:sticky md:top-0 md:self-start md:max-h-[calc(100vh-5.5rem)]">
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search UPI ID, label or payee..."
                className="w-full h-8 pl-8 pr-3 rounded-lg border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>

          <div className="px-3 py-1.5 bg-secondary/40 border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex justify-between">
            <span>Saved UPI IDs ({filteredProfiles.length})</span>
            <span>Status</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border/50">
            {filteredProfiles.length === 0 ? (
              <div className="p-8 text-center space-y-3 text-xs text-muted-foreground">
                <QrCode className="w-10 h-10 mx-auto opacity-30" />
                <p>No Business UPI IDs added yet.</p>
                <Button size="sm" variant="outline" onClick={openAddModal} className="gap-1">
                  <Plus className="w-3.5 h-3.5" />
                  Add First UPI ID
                </Button>
              </div>
            ) : (
              filteredProfiles.map((profile) => {
                const isSelected = activeProfile?.id === profile.id;
                const bank = linkedBank(profile.bank_account_id);
                return (
                  <div
                    key={profile.id}
                    onClick={() => setSelectedId(profile.id)}
                    className={`p-3.5 cursor-pointer transition-colors group border-l-2 ${
                      isSelected
                        ? 'bg-primary/10 border-l-primary'
                        : 'border-l-transparent hover:bg-secondary/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-foreground truncate">{profile.label}</span>
                          {profile.is_primary && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              <Star className="w-2.5 h-2.5 fill-current" /> Primary
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5 truncate">
                          {profile.upi_id}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                          Payee: {profile.payee_name}
                          {bank ? ` • Bank: ${bank.account_name}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openEditModal(profile)}
                          title="Edit UPI ID"
                          className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-secondary"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(profile)}
                          title="Delete UPI ID"
                          className="p-1 rounded-md text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT INSPECTOR: Live QR Preview & Actions */}
        <section className="flex-1 flex flex-col min-w-0 p-6 space-y-5 bg-background">
          {activeProfile ? (
            <>
              <div className="bg-card border border-border rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-foreground">{activeProfile.label}</h2>
                    {activeProfile.is_primary ? (
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Active Primary UPI
                      </Badge>
                    ) : (
                      <Badge variant="outline">Secondary / Backup UPI</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {activeProfile.upi_id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(activeProfile.upi_id, activeProfile.id)}
                      className="p-1 rounded-md border border-border hover:bg-secondary text-muted-foreground hover:text-foreground"
                      title="Copy UPI ID"
                    >
                      {copiedId === activeProfile.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Merchant Payee Name: <strong className="text-foreground">{activeProfile.payee_name}</strong>
                    {linkedBank(activeProfile.bank_account_id) && (
                      <>
                        {' '}
                        &bull; Linked Bank:{' '}
                        <strong className="text-foreground">{linkedBank(activeProfile.bank_account_id)?.account_name}</strong>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!activeProfile.is_primary && (
                    <Button
                      size="sm"
                      onClick={() => handleSetPrimary(activeProfile)}
                      className="gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      <Star className="w-3.5 h-3.5" />
                      Set as Primary Active UPI
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => openEditModal(activeProfile)} className="gap-1.5">
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(activeProfile)}
                    className="gap-1.5 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </Button>
                </div>
              </div>

              {/* Dynamic UPI QR Preview & Counter Standee Card */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-card border border-border rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Live Scan &amp; Pay UPI QR Preview
                  </div>
                  <UpiQrCode
                    upiId={activeProfile.upi_id}
                    payeeName={activeProfile.payee_name}
                    amount={parseFloat(testAmount) > 0 ? parseFloat(testAmount) : undefined}
                    size={210}
                    showDetails
                  />
                  <div className="w-full max-w-xs flex items-center gap-2 pt-2 border-t border-border text-xs">
                    <span className="text-muted-foreground shrink-0">Test QR Amount (₹):</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={testAmount}
                      onChange={(e) => setTestAmount(e.target.value)}
                      placeholder="Dynamic"
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-secondary border border-border font-mono text-right"
                    />
                  </div>
                </div>

                <div className="bg-card border border-border rounded-2xl p-6 space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-primary" />
                    How Business UPI Works Across Invoices &amp; POS
                  </h3>
                  <ul className="space-y-2.5 text-muted-foreground leading-relaxed">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>
                        Only one UPI ID is marked <strong className="text-foreground">Primary Active</strong> at a time.
                        It is automatically embedded as a dynamic amount-locked QR code on A4/A5 GST Tax Invoices and
                        Thermal POS receipts.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>
                        You can store multiple UPI handles (e.g. GPay, PhonePe, Paytm, ICICI/HDFC Merchant VPA) and switch
                        the active primary handle in 1 click without re-typing settings.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Printer className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>
                        Toggle UPI QR visibility anytime in <strong className="text-foreground">Settings → Print</strong>.
                      </span>
                    </li>
                  </ul>
                  {activeProfile.notes && (
                    <div className="p-3 rounded-xl bg-secondary/40 border border-border">
                      <span className="font-semibold text-foreground block mb-0.5">Internal Notes:</span>
                      <span className="text-muted-foreground">{activeProfile.notes}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <QrCode className="w-12 h-12 text-muted-foreground/30" />
              <h3 className="text-sm font-bold text-foreground">Set Up Your Business UPI ID</h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                Add one or more merchant UPI IDs to collect instant UPI payments directly via dynamic invoice QR codes.
              </p>
              <Button size="sm" onClick={openAddModal} className="gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white">
                <Plus className="w-4 h-4" />
                <span>Add UPI ID</span>
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* ADD / EDIT BUSINESS UPI MODAL (Click outside backdrop closes) */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-muted/40">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-indigo-500" />
                <h3 className="font-bold text-sm text-foreground">
                  {editingProfile ? 'Edit Business UPI ID' : 'Add New Business UPI ID'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-muted-foreground mb-1">UPI ID / VPA *</label>
                <input
                  type="text"
                  value={formState.upi_id}
                  onChange={(e) => setFormState({ ...formState, upi_id: e.target.value })}
                  placeholder="yourbusiness@okicici"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Payee / Merchant Name *</label>
                  <input
                    type="text"
                    value={formState.payee_name}
                    onChange={(e) => setFormState({ ...formState, payee_name: e.target.value })}
                    placeholder="Business Name"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Display Label *</label>
                  <input
                    type="text"
                    value={formState.label}
                    onChange={(e) => setFormState({ ...formState, label: e.target.value })}
                    placeholder="e.g. GPay Counter 1"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-muted-foreground mb-1">Linked Bank Account (Optional)</label>
                <select
                  value={formState.bank_account_id}
                  onChange={(e) => setFormState({ ...formState, bank_account_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="">-- Not Linked / Standalone --</option>
                  {bankAccounts
                    .filter((b) => b.account_type !== 'CASH')
                    .map((b) => (
                      <option key={b.account_id} value={b.account_id}>
                        {b.account_name} ({b.bank_name || 'Bank'})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-muted-foreground mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  placeholder="e.g. Retail cash counter standee"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formState.is_primary}
                  onChange={(e) => setFormState({ ...formState, is_primary: e.target.checked })}
                />
                <span className="font-semibold text-foreground">Set as Primary Active UPI ID for Invoices</span>
              </label>

              <div className="pt-3 border-t border-border flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white">
                  {editingProfile ? 'Update UPI ID' : 'Save UPI ID'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
