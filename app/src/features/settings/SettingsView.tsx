import React, { useEffect, useState } from 'react';
import {
  Settings,
  Check,
  Save,
  Percent,
  Ruler,
  Plus,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { SettingsMap } from '../../types/settings';
import { UnitConversion } from '../../types/item';
import { useTaxStore } from '../../store/tax.store';
import { useItemStore } from '../../store/item.store';

type SettingsTab = 'registry' | 'tax' | 'units';

export const SettingsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('registry');
  const [settings, setSettings] = useState<SettingsMap>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Tax store
  const { taxCodes, loadTaxCodes, loadTaxMappings } = useTaxStore();

  // Units store
  const {
    units,
    unitConversions,
    loadUnits,
    loadUnitConversions,
    createUnit,
  } = useItemStore();

  // Unit creation state
  const [isAddingUnit, setIsAddingUnit] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitShort, setNewUnitShort] = useState('');

  useEffect(() => {
    loadSettings();
    loadTaxCodes();
    loadTaxMappings();
    loadUnits();
    loadUnitConversions();
  }, [loadTaxCodes, loadTaxMappings, loadUnits, loadUnitConversions]);

  const loadSettings = async () => {
    if (window.api) {
      const data = await window.api.getSettings();
      setSettings(data);
    }
  };

  const handleEdit = (key: string, val: string) => {
    setEditingKey(key);
    setEditValue(val);
  };

  const handleSave = async (key: string) => {
    if (window.api) {
      await window.api.setSetting(key, editValue);
      setSettings((prev) => ({ ...prev, [key]: editValue }));
      setEditingKey(null);
      setSaveStatus(`Saved ${key}`);
      setTimeout(() => setSaveStatus(null), 2000);
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim() || !newUnitShort.trim()) return;
    const res = await createUnit({
      unit_name: newUnitName.trim(),
      short_name: newUnitShort.trim().toUpperCase(),
    });
    if (res) {
      setNewUnitName('');
      setNewUnitShort('');
      setIsAddingUnit(false);
      loadUnits();
    }
  };

  const filteredEntries = Object.entries(settings).filter(([key, val]) => {
    const q = searchQuery.toLowerCase();
    return key.toLowerCase().includes(q) || String(val).toLowerCase().includes(q);
  });

  const filteredTaxes = taxCodes.filter((t) => {
    const q = searchQuery.toLowerCase();
    const name = t.tax_code_name || t.tax_name || '';
    const rate = String(t.tax_rate ?? t.rate_percent ?? 0);
    return name.toLowerCase().includes(q) || rate.includes(q);
  });

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" />
            Business & Application Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure system parameters, GST tax slab references, and multi-unit measurement standards
          </p>
        </div>

        {activeTab === 'registry' && (
          <div className="w-full sm:w-72">
            <Input
              placeholder="Search setting key or value..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        )}

        {activeTab === 'tax' && (
          <div className="w-full sm:w-72">
            <Input
              placeholder="Search tax slab or rate %..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          onClick={() => {
            setActiveTab('registry');
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'registry'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Config Registry ({Object.keys(settings).length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('tax');
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'tax'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Percent className="w-4 h-4" />
          <span>GST Tax Slabs ({taxCodes.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('units');
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'units'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Ruler className="w-4 h-4" />
          <span>Units & Conversions ({units.length})</span>
        </button>
      </div>

      {saveStatus && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs rounded-xl flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* TAB 1: Key-Value Registry */}
      {activeTab === 'registry' && (
        <Card className="border-border/80 shadow-md">
          <CardHeader className="flex flex-row items-center justify-between py-3">
            <div>
              <CardTitle className="text-sm">Active Settings Registry ({filteredEntries.length} entries)</CardTitle>
              <CardDescription>Persistent key-value parameters governing tax, print, and business logic</CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              kb_settings table
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-secondary/70 sticky top-0 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
                  <tr>
                    <th className="py-2.5 px-4 w-12">#</th>
                    <th className="py-2.5 px-4 w-1/2">Setting Key</th>
                    <th className="py-2.5 px-4">Value</th>
                    <th className="py-2.5 px-4 text-right w-24">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 font-mono">
                  {filteredEntries.map(([key, val], idx) => {
                    const isEditing = editingKey === key;

                    return (
                      <tr key={key} className="hover:bg-secondary/40 transition-colors">
                        <td className="py-2 px-4 text-muted-foreground">{idx + 1}</td>
                        <td className="py-2 px-4 font-medium text-foreground truncate max-w-xs">{key}</td>
                        <td className="py-2 px-4">
                          {isEditing ? (
                            <input
                              className="w-full h-7 px-2 border border-primary rounded bg-background text-foreground text-xs font-mono"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSave(key);
                                if (e.key === 'Escape') setEditingKey(null);
                              }}
                            />
                          ) : (
                            <span
                              className={`truncate max-w-sm block ${
                                val === '1'
                                  ? 'text-emerald-500 font-semibold'
                                  : val === '0'
                                  ? 'text-muted-foreground'
                                  : 'text-foreground'
                              }`}
                            >
                              {val === '' ? <span className="text-muted-foreground italic">(empty)</span> : val}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-4 text-right">
                          {isEditing ? (
                            <Button size="sm" className="h-6 px-2 text-[10px]" onClick={() => handleSave(key)}>
                              <Save className="w-3 h-3 mr-1" /> Save
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[10px] text-muted-foreground hover:text-foreground"
                              onClick={() => handleEdit(key, val)}
                            >
                              Edit
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: GST Tax Slabs */}
      {activeTab === 'tax' && (
        <Card className="border-border/80 shadow-md">
          <CardHeader className="flex flex-row items-center justify-between py-3">
            <div>
              <CardTitle className="text-sm">GST Tax Code Master ({filteredTaxes.length} slabs)</CardTitle>
              <CardDescription>
                Seeded 33 standard Indian GST tax codes with intra-state (CGST + SGST) and inter-state (IGST) split rules
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              kb_tax_code & kb_tax_mapping
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-secondary/70 sticky top-0 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
                  <tr>
                    <th className="py-2.5 px-4 w-12">ID</th>
                    <th className="py-2.5 px-4">Tax Name / Slab</th>
                    <th className="py-2.5 px-4 text-center">Tax Type</th>
                    <th className="py-2.5 px-4 text-right">Total Rate %</th>
                    <th className="py-2.5 px-4 text-center">Intra-State Split</th>
                    <th className="py-2.5 px-4 text-center">Inter-State Split</th>
                    <th className="py-2.5 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {filteredTaxes.map((tax) => {
                    const taxId = tax.tax_code_id || tax.id || 0;
                    const taxName = tax.tax_code_name || tax.tax_name || '';
                    const rate = tax.tax_rate ?? tax.rate_percent ?? 0;
                    const halfRate = rate / 2;
                    return (
                      <tr key={taxId} className="hover:bg-secondary/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-muted-foreground">{taxId}</td>
                        <td className="py-2.5 px-4 font-semibold text-foreground">{taxName}</td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary">
                            {tax.tax_code_type === 1 || tax.tax_type === 1 ? 'GST Group' : 'Standard'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-foreground">
                          {rate}%
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono text-muted-foreground">
                          {rate === 0 ? (
                            '0%'
                          ) : (
                            <span className="text-[11px]">
                              CGST {halfRate}% + SGST {halfRate}%
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono text-muted-foreground">
                          <span className="text-[11px]">IGST {rate}%</span>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-500">
                            Active
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Units & Conversions */}
      {activeTab === 'units' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Units List Card */}
          <Card className="border-border/80 shadow-md">
            <CardHeader className="flex flex-row items-center justify-between py-3">
              <div>
                <CardTitle className="text-sm">Measurement Units ({units.length})</CardTitle>
                <CardDescription>Base units for stock inventory and billing line items</CardDescription>
              </div>
              <Button
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => setIsAddingUnit(!isAddingUnit)}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingUnit ? 'Cancel' : 'Add Unit'}</span>
              </Button>
            </CardHeader>

            {isAddingUnit && (
              <form onSubmit={handleCreateUnit} className="p-4 bg-secondary/30 border-b border-border space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground">Unit Full Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Kilograms"
                      value={newUnitName}
                      onChange={(e) => setNewUnitName(e.target.value)}
                      className="w-full mt-1 bg-background border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground">Short Symbol *</label>
                    <input
                      type="text"
                      placeholder="e.g. KGS"
                      value={newUnitShort}
                      onChange={(e) => setNewUnitShort(e.target.value)}
                      className="w-full mt-1 bg-background border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground uppercase font-mono focus:ring-1 focus:ring-primary"
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setIsAddingUnit(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className="h-7 text-xs">
                    Save Unit
                  </Button>
                </div>
              </form>
            )}

            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-secondary/70 sticky top-0 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
                    <tr>
                      <th className="py-2 px-4 w-12">ID</th>
                      <th className="py-2 px-4">Unit Name</th>
                      <th className="py-2 px-4">Short Code</th>
                      <th className="py-2 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    {units.map((u) => {
                      const uId = u.unit_id || u.id || 0;
                      const uShort = u.unit_short_name || u.short_name || '';
                      return (
                        <tr key={uId} className="hover:bg-secondary/40 transition-colors">
                          <td className="py-2 px-4 text-muted-foreground">{uId}</td>
                          <td className="py-2 px-4 font-semibold text-foreground font-sans">{u.unit_name}</td>
                          <td className="py-2 px-4 font-bold text-primary">{uShort}</td>
                          <td className="py-2 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-500 font-sans font-medium">
                              Active
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Unit Conversion Mappings Card */}
          <Card className="border-border/80 shadow-md">
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Unit Conversion Ratios</CardTitle>
              <CardDescription>
                Multi-unit packaging mappings (e.g., 1 BOX = 10 PCS) for inventory calculation
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-secondary/70 sticky top-0 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
                    <tr>
                      <th className="py-2 px-4">Primary Unit</th>
                      <th className="py-2 px-4 text-center">&rarr;</th>
                      <th className="py-2 px-4">Secondary Unit</th>
                      <th className="py-2 px-4 text-right">Conversion Ratio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    {unitConversions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-muted-foreground font-sans">
                          No conversion rules mapped yet. You can configure conversion ratios directly when adding items.
                        </td>
                      </tr>
                    ) : (
                      unitConversions.map((uc: UnitConversion) => {
                        const base = units.find((u) => (u.unit_id || u.id) === uc.base_unit_id);
                        const sec = units.find((u) => (u.unit_id || u.id) === uc.secondary_unit_id);
                        const baseCode = base?.unit_short_name || base?.short_name || 'PCS';
                        const secCode = sec?.unit_short_name || sec?.short_name || 'PACK';
                        const mapKey = uc.unit_mapping_id || `${uc.base_unit_id}-${uc.secondary_unit_id}`;
                        return (
                          <tr key={mapKey} className="hover:bg-secondary/40 transition-colors">
                            <td className="py-2.5 px-4 font-semibold text-foreground">
                              1 {secCode}
                            </td>
                            <td className="py-2.5 px-4 text-center text-muted-foreground">&equiv;</td>
                            <td className="py-2.5 px-4 font-bold text-primary">
                              {uc.conversion_rate} {baseCode}
                            </td>
                            <td className="py-2.5 px-4 text-right text-muted-foreground">
                              1:{uc.conversion_rate}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
