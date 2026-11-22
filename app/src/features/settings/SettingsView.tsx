import React, { useEffect, useState } from 'react';
import { Settings, Search, Check, Save } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { SettingsMap } from '../../types/settings';

export const SettingsView: React.FC = () => {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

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

  const filteredEntries = Object.entries(settings).filter(([key, val]) => {
    const q = searchQuery.toLowerCase();
    return key.toLowerCase().includes(q) || String(val).toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" />
            Application Configuration Registry
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Managing {Object.keys(settings).length} reverse-engineered configuration settings in `kb_settings`
          </p>
        </div>

        <div className="w-full sm:w-72">
          <Input
            placeholder="Search setting key or value..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9"
          />
        </div>
      </div>

      {saveStatus && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs rounded-xl flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{saveStatus}</span>
        </div>
      )}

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
              <thead className="bg-secondary/70 sticky top-0 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none">
                <tr>
                  <th className="py-2.5 px-4 font-semibold w-12">#</th>
                  <th className="py-2.5 px-4 font-semibold w-1/2">Setting Key</th>
                  <th className="py-2.5 px-4 font-semibold">Value</th>
                  <th className="py-2.5 px-4 font-semibold text-right w-24">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono">
                {filteredEntries.slice(0, 150).map(([key, val], idx) => {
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
    </div>
  );
};
