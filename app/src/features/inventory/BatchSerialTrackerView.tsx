import React, { useEffect, useState } from 'react';
import {
  Boxes,
  Barcode,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Warehouse,
  Calendar,
  DollarSign,
  Tag,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useInventoryStore } from '../../store/inventory.store';
import {
  ItemBatch,
  SERIAL_STATUS_DEFECTIVE,
  SERIAL_STATUS_IN_STOCK,
  SERIAL_STATUS_RETURNED,
  SERIAL_STATUS_SOLD,
  SerialDetail,
} from '../../types/inventory';

export const BatchSerialTrackerView: React.FC = () => {
  const {
    batches,
    serials,
    stores,
    isLoading,
    loadBatches,
    loadSerials,
    loadStores,
    lookupSerial,
  } = useInventoryStore();

  const [activeTab, setActiveTab] = useState<'batches' | 'serials'>('batches');

  // Batch Filter state
  const [batchSearch, setBatchSearch] = useState('');
  const [batchStoreId, setBatchStoreId] = useState<number | undefined>(undefined);
  const [expiryFilterDays, setExpiryFilterDays] = useState<number | undefined>(undefined);
  const [includeExpired, setIncludeExpired] = useState<boolean>(true);

  // Serial Filter state
  const [serialSearch, setSerialSearch] = useState('');
  const [serialStatus, setSerialStatus] = useState<number | undefined>(undefined);
  const [serialLookupQuery, setSerialLookupQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<SerialDetail | null | undefined>(
    undefined
  );

  useEffect(() => {
    loadStores();
    loadBatches();
    loadSerials();
  }, [loadStores, loadBatches, loadSerials]);

  const handleApplyBatchFilter = () => {
    loadBatches({
      search: batchSearch.trim() || undefined,
      store_id: batchStoreId,
      expiringSoonDays: expiryFilterDays,
      includeExpired,
    });
  };

  const handleApplySerialFilter = () => {
    loadSerials({
      search: serialSearch.trim() || undefined,
      status: serialStatus,
    });
  };

  const handleLookupSerial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialLookupQuery.trim()) return;
    const res = await lookupSerial(serialLookupQuery.trim());
    setLookupResult(res);
  };

  // Batch stats
  const expiredCount = batches.filter((b) => b.expiry_status === 'expired').length;
  const expiringSoonCount = batches.filter((b) => b.expiry_status === 'expiring_soon').length;
  const healthyCount = batches.filter((b) => b.expiry_status === 'healthy').length;

  const getSerialStatusBadge = (status: number) => {
    switch (status) {
      case SERIAL_STATUS_IN_STOCK:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> In Stock
          </span>
        );
      case SERIAL_STATUS_SOLD:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Tag className="w-3 h-3" /> Sold
          </span>
        );
      case SERIAL_STATUS_RETURNED:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3" /> Returned
          </span>
        );
      case SERIAL_STATUS_DEFECTIVE:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <XCircle className="w-3 h-3" /> Defective
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 border-b border-border bg-card/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Barcode className="w-6 h-6 text-primary" />
            Batch, Expiry & Serial Tracker
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time batch lifecycle, shelf-life monitoring, and serial / IMEI movement audit trail
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              loadBatches();
              loadSerials();
            }}
            disabled={isLoading}
            className="p-2 border border-border rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="px-6 pt-4 flex gap-3 border-b border-border">
        <button
          onClick={() => setActiveTab('batches')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'batches'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Batch & Expiry Monitoring ({batches.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('serials')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'serials'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Barcode className="w-4 h-4" />
          <span>Serial & IMEI Lifecycle ({serials.length})</span>
        </button>
      </div>

      {/* Tab 1: Batch Monitoring */}
      {activeTab === 'batches' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-medium text-muted-foreground mb-1">
                Active Batches
              </div>
              <div className="text-xl font-bold text-foreground">{batches.length}</div>
              <div className="text-[11px] text-muted-foreground mt-1">Across all warehouses</div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-medium text-rose-500 mb-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Expired Batches
              </div>
              <div className="text-xl font-bold text-rose-600">{expiredCount}</div>
              <div className="text-[11px] text-rose-500/80 mt-1">Unfit for sale / billing</div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-medium text-amber-500 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Expiring in 60 Days
              </div>
              <div className="text-xl font-bold text-amber-600">{expiringSoonCount}</div>
              <div className="text-[11px] text-amber-600/80 mt-1">Prioritize in sales POS</div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-medium text-emerald-500 mb-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Healthy Shelf-Life
              </div>
              <div className="text-xl font-bold text-emerald-600">{healthyCount}</div>
              <div className="text-[11px] text-emerald-600/80 mt-1">Normal shelf inventory</div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-2xl p-4 shadow-sm">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search batch # or item name..."
                value={batchSearch}
                onChange={(e) => setBatchSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyBatchFilter()}
                className="w-full pl-9 pr-4 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none"
              />
            </div>

            <select
              value={batchStoreId || ''}
              onChange={(e) =>
                setBatchStoreId(e.target.value ? Number(e.target.value) : undefined)
              }
              className="px-3 py-2 text-xs bg-background border border-border rounded-xl"
            >
              <option value="">All Warehouses</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>
                  {s.store_name}
                </option>
              ))}
            </select>

            <select
              value={expiryFilterDays || ''}
              onChange={(e) =>
                setExpiryFilterDays(e.target.value ? Number(e.target.value) : undefined)
              }
              className="px-3 py-2 text-xs bg-background border border-border rounded-xl"
            >
              <option value="">All Expiry Dates</option>
              <option value="30">Expiring in 30 Days</option>
              <option value="60">Expiring in 60 Days</option>
              <option value="90">Expiring in 90 Days</option>
            </select>

            <button
              onClick={handleApplyBatchFilter}
              className="px-4 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
            >
              Filter
            </button>
          </div>

          {/* Batches Table */}
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Batch Number</th>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-4">Warehouse</th>
                  <th className="py-3 px-4">MFG Date</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4 text-center">Shelf Status</th>
                  <th className="py-3 px-4 text-right">MRP</th>
                  <th className="py-3 px-4 text-right">Purchase Price</th>
                  <th className="py-3 px-4 text-right">Available Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">
                      <Boxes className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-medium">No batches found</p>
                      <p className="text-[11px] mt-0.5">
                        Batches are created automatically upon Purchase Bills or Production Runs.
                      </p>
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => (
                    <tr key={b.batch_id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {b.batch_number}
                      </td>
                      <td className="py-3 px-4 font-semibold text-foreground">
                        {b.item_name}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{b.store_name}</td>
                      <td className="py-3 px-4 text-muted-foreground">{b.mfg_date || '-'}</td>
                      <td className="py-3 px-4 text-muted-foreground">{b.expiry_date || '-'}</td>
                      <td className="py-3 px-4 text-center">
                        {b.expiry_status === 'expired' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                            <AlertTriangle className="w-3 h-3" /> Expired
                          </span>
                        ) : b.expiry_status === 'expiring_soon' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                            <Clock className="w-3 h-3" /> Expiring Soon ({b.days_to_expiry}d)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" /> Healthy
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">₹{b.mrp.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono">
                        ₹{b.purchase_price.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-primary">
                        {b.available_qty}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Serial & IMEI Lifecycle */}
      {activeTab === 'serials' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Serial Audit Lookup Bar */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Barcode className="w-4 h-4 text-primary" />
              Trace Serial / IMEI Audit Trail
            </h3>
            <p className="text-xs text-muted-foreground">
              Scan barcode or enter any Serial Number to inspect inward purchase origin, current godown, and outward sale invoice.
            </p>
            <form onSubmit={handleLookupSerial} className="flex gap-2">
              <input
                type="text"
                placeholder="Scan barcode or type Serial / IMEI..."
                value={serialLookupQuery}
                onChange={(e) => setSerialLookupQuery(e.target.value)}
                className="flex-1 px-4 py-2 text-xs font-mono bg-background border border-border rounded-xl focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
              >
                Inspect
              </button>
            </form>

            {lookupResult !== undefined && (
              <div className="pt-3 border-t border-border">
                {lookupResult ? (
                  <div className="bg-muted/40 p-4 rounded-xl space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold text-sm text-foreground">
                        {lookupResult.serial_number}
                      </span>
                      {getSerialStatusBadge(lookupResult.status)}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 text-[11px]">
                      <div>
                        <span className="text-muted-foreground block">Item:</span>
                        <span className="font-semibold text-foreground">
                          {lookupResult.item_name}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Warehouse:</span>
                        <span className="font-medium text-foreground">
                          {lookupResult.store_name}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Inward Bill:</span>
                        <span className="font-mono text-foreground">
                          {lookupResult.purchase_ref_number || 'Initial / Adjust'}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Outward Invoice:</span>
                        <span className="font-mono text-foreground">
                          {lookupResult.sale_ref_number || 'Not sold yet'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-rose-500 font-medium py-1">
                    No matching serial record found in system.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Serials List Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4 shadow-sm">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filter serials..."
                value={serialSearch}
                onChange={(e) => setSerialSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplySerialFilter()}
                className="w-full pl-9 pr-4 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl p-1 text-xs">
              <button
                onClick={() => {
                  setSerialStatus(undefined);
                  loadSerials({ search: serialSearch, status: undefined });
                }}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  serialStatus === undefined
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                All
              </button>
              <button
                onClick={() => {
                  setSerialStatus(SERIAL_STATUS_IN_STOCK);
                  loadSerials({ search: serialSearch, status: SERIAL_STATUS_IN_STOCK });
                }}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  serialStatus === SERIAL_STATUS_IN_STOCK
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                In Stock
              </button>
              <button
                onClick={() => {
                  setSerialStatus(SERIAL_STATUS_SOLD);
                  loadSerials({ search: serialSearch, status: SERIAL_STATUS_SOLD });
                }}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  serialStatus === SERIAL_STATUS_SOLD
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                Sold
              </button>
            </div>
          </div>

          {/* Serials Table */}
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Serial / IMEI</th>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-4">Warehouse</th>
                  <th className="py-3 px-4">Inward Purchase Ref</th>
                  <th className="py-3 px-4">Outward Sale Ref</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {serials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      <Barcode className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-medium">No serial numbers tracked</p>
                      <p className="text-[11px] mt-0.5">
                        Serials can be entered during Purchase Bills or POS Sales.
                      </p>
                    </td>
                  </tr>
                ) : (
                  serials.map((s) => (
                    <tr key={s.serial_id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {s.serial_number}
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">{s.item_name}</td>
                      <td className="py-3 px-4 text-muted-foreground">{s.store_name}</td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">
                        {s.purchase_ref_number || '-'}
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">
                        {s.sale_ref_number || '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getSerialStatusBadge(s.status)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
