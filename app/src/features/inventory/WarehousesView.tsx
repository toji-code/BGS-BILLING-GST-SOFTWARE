import React, { useEffect, useState } from 'react';
import {
  Warehouse,
  Plus,
  ArrowRightLeft,
  Search,
  Building,
  Boxes,
  DollarSign,
  Calendar,
  AlertCircle,
  CheckCircle2,
  PackageCheck,
  Edit,
} from 'lucide-react';
import { useInventoryStore } from '../../store/inventory.store';
import { useItemStore } from '../../store/item.store';
import { Store, StoreInput, StoreTransferInput } from '../../types/inventory';
import { Item } from '../../types/item';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';

export const WarehousesView: React.FC = () => {
  const {
    stores,
    stockSummaries,
    transfers,
    activeTab,
    isStoreModalOpen,
    isTransferModalOpen,
    editingStore,
    isLoading,
    loadStores,
    loadStockSummaries,
    loadTransfers,
    createStore,
    updateStore,
    transferStock,
    openStoreModal,
    closeStoreModal,
    openTransferModal,
    closeTransferModal,
  } = useInventoryStore();

  const { items, loadItems } = useItemStore();

  const [subTab, setSubTab] = useState<'warehouses' | 'transfers'>('warehouses');

  // Store Modal Form State
  const [storeName, setStoreName] = useState('');
  const [storeCode, setStoreCode] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');

  // Transfer Modal Form State
  const [fromStoreId, setFromStoreId] = useState<number>(1);
  const [toStoreId, setToStoreId] = useState<number>(2);
  const [transferDate, setTransferDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [transferNotes, setTransferNotes] = useState('');
  const [transferItems, setTransferItems] = useState<
    { item_id: number; quantity: number; batch_number?: string }[]
  >([{ item_id: 0, quantity: 1, batch_number: '' }]);

  useEffect(() => {
    loadStores();
    loadStockSummaries();
    loadTransfers();
    loadItems();
  }, [loadStores, loadStockSummaries, loadTransfers, loadItems]);

  useEffect(() => {
    if (editingStore) {
      setStoreName(editingStore.store_name);
      setStoreCode(editingStore.store_code);
      setStoreAddress(editingStore.address || '');
      setStorePhone(editingStore.phone || '');
    } else {
      setStoreName('');
      setStoreCode('');
      setStoreAddress('');
      setStorePhone('');
    }
  }, [editingStore]);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !storeCode.trim()) {
      alert('Store name and code are required');
      return;
    }

    if (editingStore?.store_id) {
      await updateStore(editingStore.store_id, {
        store_name: storeName.trim(),
        store_code: storeCode.trim().toUpperCase(),
        address: storeAddress.trim(),
        phone: storePhone.trim(),
      });
    } else {
      await createStore({
        store_name: storeName.trim(),
        store_code: storeCode.trim().toUpperCase(),
        address: storeAddress.trim(),
        phone: storePhone.trim(),
      });
    }
  };

  const handleAddTransferItem = () => {
    setTransferItems([...transferItems, { item_id: 0, quantity: 1, batch_number: '' }]);
  };

  const handleRemoveTransferItem = (idx: number) => {
    if (transferItems.length === 1) return;
    setTransferItems(transferItems.filter((_, i) => i !== idx));
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fromStoreId === toStoreId) {
      alert('Origin and Destination warehouses cannot be the same!');
      return;
    }
    const validItems = transferItems.filter((it) => it.item_id > 0 && it.quantity > 0);
    if (validItems.length === 0) {
      alert('Please add at least one valid item to transfer.');
      return;
    }

    const payload: StoreTransferInput = {
      from_store_id: fromStoreId,
      to_store_id: toStoreId,
      transfer_date: transferDate,
      notes: transferNotes,
      items: validItems.map((it) => ({
        item_id: it.item_id,
        quantity: it.quantity,
        batch_number: it.batch_number?.trim() || undefined,
        serial_numbers: [],
      })),
    };

    const success = await transferStock(payload);
    if (success) {
      setTransferItems([{ item_id: 0, quantity: 1, batch_number: '' }]);
      setTransferNotes('');
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 border-b border-border bg-card/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Warehouse className="w-6 h-6 text-primary" />
            Multi-Warehouse & Godown Management
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Track stock per location, manage multiple stores/godowns, and perform inter-warehouse transfers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => openTransferModal()}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground text-xs font-semibold rounded-xl hover:bg-secondary/80 border border-border shadow-sm transition-all"
          >
            <ArrowRightLeft className="w-4 h-4 text-primary" />
            <span>Stock Transfer</span>
          </button>

          <button
            onClick={() => openStoreModal()}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Warehouse / Godown</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 pt-4 flex gap-3 border-b border-border">
        <button
          onClick={() => setSubTab('warehouses')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            subTab === 'warehouses'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Warehouses & Locations ({stores.length})</span>
        </button>
        <button
          onClick={() => setSubTab('transfers')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            subTab === 'transfers'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          <span>Transfer History ({transfers.length})</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {subTab === 'warehouses' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {stores.map((store) => {
              const summary = stockSummaries.find((s) => s.store_id === store.store_id);

              return (
                <div
                  key={store.store_id}
                  className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4 hover:border-primary/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-base text-foreground">
                            {store.store_name}
                          </h3>
                          {store.is_default === 1 && (
                            <span className="px-2 py-0.5 text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20 rounded-md">
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">
                          Code: {store.store_code}
                        </p>
                      </div>
                      <button
                        onClick={() => openStoreModal(store)}
                        className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                        title="Edit Warehouse"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </div>

                    {store.address && (
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                        {store.address}
                      </p>
                    )}
                    {store.phone && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Ph: {store.phone}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-border/80 grid grid-cols-3 gap-2 bg-muted/20 p-3 rounded-xl text-center">
                    <div>
                      <div className="text-[10px] text-muted-foreground font-medium">Items</div>
                      <div className="text-sm font-bold text-foreground">
                        {summary?.totalItemsCount || 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-muted-foreground font-medium">Total Qty</div>
                      <div className="text-sm font-bold text-foreground">
                        {summary?.totalQuantity || 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-muted-foreground font-medium">Valuation</div>
                      <div className="text-sm font-bold text-primary font-mono">
                        ₹{(summary?.totalStockValue || 0).toFixed(0)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Transfer History Table */
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Transfer #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Origin Store</th>
                  <th className="py-3 px-4">Destination Store</th>
                  <th className="py-3 px-4 text-center">Total Items</th>
                  <th className="py-3 px-4 text-right">Total Quantity</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      <ArrowRightLeft className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-medium">No stock transfers recorded</p>
                      <p className="text-[11px] mt-0.5">
                        Move inventory between warehouses with the Stock Transfer button.
                      </p>
                    </td>
                  </tr>
                ) : (
                  transfers.map((t) => (
                    <tr key={t.transfer_id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {t.transfer_number}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{t.transfer_date}</td>
                      <td className="py-3 px-4 font-medium text-foreground">
                        {t.from_store_name}
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">
                        {t.to_store_name}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{t.items_count}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-primary">
                        {t.total_quantity}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {t.notes || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Warehouse Modal */}
      {isStoreModalOpen && (
        <div
          onClick={closeStoreModal}
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl shadow-xl p-6 max-w-md w-full space-y-4"
          >
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Warehouse className="w-5 h-5 text-primary" />
                {editingStore ? 'Edit Warehouse' : 'Add New Warehouse'}
              </h3>
              <button
                type="button"
                onClick={closeStoreModal}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveStore} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Warehouse Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. North Godown / Store #2"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Store Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value.toUpperCase())}
                  placeholder="e.g. GDN-02"
                  className="w-full mt-1 px-3 py-2 text-xs font-mono bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Address</label>
                <textarea
                  rows={2}
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Physical warehouse address..."
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Contact Phone</label>
                <input
                  type="text"
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                  placeholder="Contact number"
                  className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={closeStoreModal}
                  className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
                >
                  Save Warehouse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Transfer Modal */}
      {isTransferModalOpen && (
        <div
          onClick={closeTransferModal}
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl shadow-xl p-6 max-w-2xl w-full space-y-4 max-h-[90vh] flex flex-col"
          >
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-primary" />
                Inter-Warehouse Stock Transfer
              </h3>
              <button
                type="button"
                onClick={closeTransferModal}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleExecuteTransfer} className="space-y-4 flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    From Warehouse (Source) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={fromStoreId}
                    onChange={(e) => setFromStoreId(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  >
                    {stores.map((s) => (
                      <option key={s.store_id} value={s.store_id}>
                        {s.store_name} ({s.store_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    To Warehouse (Destination) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={toStoreId}
                    onChange={(e) => setToStoreId(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  >
                    {stores.map((s) => (
                      <option key={s.store_id} value={s.store_id}>
                        {s.store_name} ({s.store_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Transfer Date</label>
                  <CalendarDatePicker
                    value={transferDate}
                    onChange={setTransferDate}
                    variant="form"
                    title="Select Transfer Date"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">Notes / Reason</label>
                  <input
                    type="text"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    placeholder="e.g. Branch replenishment"
                    className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="border border-border rounded-xl p-4 space-y-3 bg-muted/20">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-foreground">Items to Transfer</span>
                  <button
                    type="button"
                    onClick={handleAddTransferItem}
                    className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Another Item
                  </button>
                </div>

                {transferItems.map((ti, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <select
                      value={ti.item_id}
                      onChange={(e) => {
                        const updated = [...transferItems];
                        updated[idx].item_id = Number(e.target.value);
                        setTransferItems(updated);
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-background border border-border rounded-lg"
                    >
                      <option value={0}>-- Select Item --</option>
                      {items.map((it) => (
                        <option key={it.item_id} value={it.item_id}>
                          {it.item_name} (Stock: {it.item_stock_quantity} {it.base_unit_name || 'PCS'})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      placeholder="Qty"
                      value={ti.quantity}
                      onChange={(e) => {
                        const updated = [...transferItems];
                        updated[idx].quantity = Number(e.target.value);
                        setTransferItems(updated);
                      }}
                      className="w-20 px-2 py-1.5 text-xs text-right font-semibold bg-background border border-border rounded-lg"
                    />

                    <input
                      type="text"
                      placeholder="Batch # (opt)"
                      value={ti.batch_number || ''}
                      onChange={(e) => {
                        const updated = [...transferItems];
                        updated[idx].batch_number = e.target.value;
                        setTransferItems(updated);
                      }}
                      className="w-28 px-2 py-1.5 text-xs font-mono bg-background border border-border rounded-lg"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveTransferItem(idx)}
                      className="text-muted-foreground hover:text-rose-500 p-1"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={closeTransferModal}
                  className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
