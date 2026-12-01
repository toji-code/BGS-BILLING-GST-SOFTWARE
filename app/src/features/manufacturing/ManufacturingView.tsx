import React, { useEffect, useState, useMemo } from 'react';
import {
  Factory,
  Plus,
  Play,
  Trash2,
  Boxes,
  Layers,
  Search,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Calendar,
  Building,
  RefreshCw,
  PackageCheck,
  ChevronRight,
} from 'lucide-react';
import { useManufacturingStore } from '../../store/manufacturing.store';
import { useItemStore } from '../../store/item.store';
import { useInventoryStore } from '../../store/inventory.store';
import {
  BOMHeaderDetail,
  CreateBOMInput,
  ExecuteProductionInput,
} from '../../types/manufacturing';
import { Item } from '../../types/item';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';

export const ManufacturingView: React.FC = () => {
  const {
    boms,
    orders,
    activeTab,
    isBOMModalOpen,
    isProduceModalOpen,
    producingBOM,
    isLoading,
    loadBOMs,
    loadOrders,
    createBOM,
    deleteBOM,
    executeProduction,
    setActiveTab,
    openBOMModal,
    closeBOMModal,
    openProduceModal,
    closeProduceModal,
  } = useManufacturingStore();

  const { items, loadItems } = useItemStore();
  const { stores, loadStores } = useInventoryStore();

  // Create BOM Modal State
  const [bomName, setBomName] = useState('');
  const [finishedItemId, setFinishedItemId] = useState<number>(0);
  const [outputQuantity, setOutputQuantity] = useState<number>(1);
  const [additionalCost, setAdditionalCost] = useState<number>(0);
  const [bomNotes, setBomNotes] = useState('');
  const [components, setComponents] = useState<
    { raw_item_id: number; quantity_per_batch: number; unit_id: number }[]
  >([{ raw_item_id: 0, quantity_per_batch: 1, unit_id: 1 }]);

  // Production Run Modal State
  const [batchMultiplier, setBatchMultiplier] = useState<number>(1.0);
  const [productionStoreId, setProductionStoreId] = useState<number>(1);
  const [productionDate, setProductionDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [prodAdditionalCost, setProdAdditionalCost] = useState<number>(0);
  const [productionNotes, setProductionNotes] = useState<string>('');

  useEffect(() => {
    loadBOMs();
    loadOrders();
    loadItems();
    loadStores();
  }, [loadBOMs, loadOrders, loadItems, loadStores]);

  useEffect(() => {
    if (producingBOM) {
      setProdAdditionalCost(producingBOM.additional_cost || 0);
      setBatchMultiplier(1.0);
      setProductionNotes(`Produced from BOM: ${producingBOM.bom_name}`);
    }
  }, [producingBOM]);

  const handleAddComponent = () => {
    setComponents([
      ...components,
      { raw_item_id: 0, quantity_per_batch: 1, unit_id: 1 },
    ]);
  };

  const handleRemoveComponent = (idx: number) => {
    if (components.length === 1) return;
    setComponents(components.filter((_, i) => i !== idx));
  };

  const handleSaveBOM = async (e: React.FormEvent) => {
    e.preventDefault();
    if (finishedItemId === 0) {
      alert('Please select a finished product');
      return;
    }
    const validComps = components.filter(
      (c) => c.raw_item_id > 0 && c.quantity_per_batch > 0
    );
    if (validComps.length === 0) {
      alert('Please add at least one valid raw material component');
      return;
    }

    const payload: CreateBOMInput = {
      bom_name: bomName.trim() || 'Standard Recipe',
      finished_item_id: finishedItemId,
      output_quantity: outputQuantity,
      additional_cost: additionalCost,
      notes: bomNotes,
      components: validComps,
    };

    const success = await createBOM(payload);
    if (success) {
      setBomName('');
      setFinishedItemId(0);
      setOutputQuantity(1);
      setAdditionalCost(0);
      setComponents([{ raw_item_id: 0, quantity_per_batch: 1, unit_id: 1 }]);
    }
  };

  const handleDeleteBOM = async (id: number, name: string) => {
    if (window.confirm(`Are you sure you want to delete BOM recipe "${name}"?`)) {
      await deleteBOM(id);
    }
  };

  // Live stock check for production modal
  const productionStockCheck = useMemo(() => {
    if (!producingBOM) return { isReady: false, items: [] };

    let allAvailable = true;
    const checked = producingBOM.components.map((comp) => {
      const required = Number(comp.quantity_per_batch) * Number(batchMultiplier);
      const available = Number(comp.current_stock) || 0;
      const isSufficient = available >= required;
      if (!isSufficient) allAvailable = false;

      return {
        ...comp,
        requiredQty: required,
        availableQty: available,
        isSufficient,
      };
    });

    return {
      isReady: allAvailable,
      items: checked,
    };
  }, [producingBOM, batchMultiplier]);

  const handleRunProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!producingBOM) return;

    if (!productionStockCheck.isReady) {
      alert(
        'Cannot proceed: Raw materials are insufficient in stock. Please adjust or purchase components first.'
      );
      return;
    }

    const payload: ExecuteProductionInput = {
      bom_id: producingBOM.bom_id,
      batch_multiplier: batchMultiplier,
      store_id: productionStoreId,
      mfg_date: productionDate,
      additional_cost: prodAdditionalCost,
      notes: productionNotes,
    };

    const success = await executeProduction(payload);
    if (success) {
      loadItems(); // refresh stocks
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 border-b border-border bg-card/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Factory className="w-6 h-6 text-primary" />
            Manufacturing & Bill of Materials (BOM)
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Define assembly recipes, validate raw component stock, deduct raw materials and produce finished goods
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              loadBOMs();
              loadOrders();
            }}
            disabled={isLoading}
            className="p-2 border border-border rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => openBOMModal()}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create BOM Recipe</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 pt-4 flex gap-3 border-b border-border">
        <button
          onClick={() => setActiveTab('recipes')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'recipes'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>BOM Recipes ({boms.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('production_runs')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'production_runs'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Factory className="w-4 h-4" />
          <span>Production Run History ({orders.length})</span>
        </button>
      </div>

      {/* Tab 1: BOM Recipes List */}
      {activeTab === 'recipes' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {boms.length === 0 ? (
              <div className="col-span-3 py-16 text-center text-muted-foreground bg-card border border-border rounded-2xl">
                <Factory className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="font-semibold text-base text-foreground">
                  No Manufacturing Recipes Found
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                  Create a Bill of Materials (BOM) linking finished products to raw components, packaging materials, and labor overheads.
                </p>
                <button
                  onClick={() => openBOMModal()}
                  className="mt-4 px-4 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
                >
                  Create First Recipe
                </button>
              </div>
            ) : (
              boms.map((bom) => (
                <div
                  key={bom.bom_id}
                  className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4 hover:border-primary/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                          BOM Recipe
                        </span>
                        <h3 className="font-bold text-base text-foreground mt-2">
                          {bom.bom_name}
                        </h3>
                        <p className="text-xs font-semibold text-muted-foreground">
                          Output: {bom.output_quantity}x {bom.finished_item_name}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteBOM(bom.bom_id, bom.bom_name)}
                        className="text-muted-foreground hover:text-rose-500 p-1 transition-colors"
                        title="Delete BOM"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Components preview */}
                    <div className="mt-4 space-y-1.5 border-t border-border/60 pt-3">
                      <div className="text-[11px] font-semibold text-muted-foreground">
                        Raw Components ({bom.components_count}):
                      </div>
                      <div className="space-y-1 max-h-24 overflow-y-auto">
                        {bom.components.map((c) => (
                          <div
                            key={c.id}
                            className="flex justify-between text-[11px] text-muted-foreground"
                          >
                            <span className="truncate max-w-[180px]">{c.raw_item_name}</span>
                            <span className="font-mono">
                              {c.quantity_per_batch} {c.unit_name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Costing & Action */}
                  <div className="pt-3 border-t border-border/80 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs bg-muted/20 p-2.5 rounded-xl">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">
                          Total Batch Cost:
                        </span>
                        <span className="font-bold font-mono text-foreground">
                          ₹{bom.total_batch_cost.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">
                          Unit Cost:
                        </span>
                        <span className="font-bold font-mono text-primary">
                          ₹{bom.estimated_unit_cost.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => openProduceModal(bom)}
                      className="w-full flex items-center justify-center gap-2 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 shadow-sm transition-all"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Run Production</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Production Run History */}
      {activeTab === 'production_runs' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Finished Product</th>
                  <th className="py-3 px-4">Recipe Used</th>
                  <th className="py-3 px-4">Warehouse</th>
                  <th className="py-3 px-4 text-center">Multiplier</th>
                  <th className="py-3 px-4 text-right">Produced Qty</th>
                  <th className="py-3 px-4 text-right">Total Cost</th>
                  <th className="py-3 px-4 text-right">Unit Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">
                      <Factory className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-medium">No manufacturing runs executed yet</p>
                      <p className="text-[11px] mt-0.5">
                        Run a production order from the BOM Recipes tab to produce items.
                      </p>
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.mfg_id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {o.mfg_number}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                        {o.mfg_date}
                      </td>
                      <td className="py-3 px-4 font-semibold text-foreground">
                        {o.finished_item_name}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{o.bom_name}</td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {o.store_name || 'Main Warehouse'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{o.batch_multiplier}x</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">
                        +{o.produced_qty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-foreground">
                        ₹{o.total_production_cost.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-primary">
                        ₹{o.unit_cost.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create BOM Modal */}
      {isBOMModalOpen && (
        <div
          onClick={closeBOMModal}
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl shadow-xl p-6 max-w-2xl w-full space-y-4 max-h-[92vh] flex flex-col"
          >
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                Define Bill of Materials (BOM) Recipe
              </h3>
              <button
                type="button"
                onClick={closeBOMModal}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveBOM} className="space-y-4 flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 md:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Finished Good / Product <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={finishedItemId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setFinishedItemId(id);
                      const it = items.find((x) => x.item_id === id);
                      if (it && !bomName) {
                        setBomName(`Assembly Recipe for ${it.item_name}`);
                      }
                    }}
                    className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  >
                    <option value={0}>-- Select Finished Product --</option>
                    {items.map((it) => (
                      <option key={it.item_id} value={it.item_id}>
                        {it.item_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 md:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Recipe Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={bomName}
                    onChange={(e) => setBomName(e.target.value)}
                    placeholder="e.g. Standard 100-Unit Batch"
                    className="w-full mt-1 px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Output Quantity Produced
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={outputQuantity}
                    onChange={(e) => setOutputQuantity(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs font-semibold bg-background border border-border rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Labor / Overheads Additional Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={additionalCost}
                    onChange={(e) => setAdditionalCost(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs font-mono bg-background border border-border rounded-xl"
                  />
                </div>
              </div>

              {/* Components */}
              <div className="border border-border rounded-xl p-4 space-y-3 bg-muted/20">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-foreground">
                    Raw Material Components
                  </span>
                  <button
                    type="button"
                    onClick={handleAddComponent}
                    className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Component
                  </button>
                </div>

                {components.map((comp, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <select
                      value={comp.raw_item_id}
                      onChange={(e) => {
                        const updated = [...components];
                        updated[idx].raw_item_id = Number(e.target.value);
                        setComponents(updated);
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-background border border-border rounded-lg"
                    >
                      <option value={0}>-- Select Raw Component --</option>
                      {items
                        .filter((it) => it.item_id !== finishedItemId)
                        .map((it) => (
                          <option key={it.item_id} value={it.item_id}>
                            {it.item_name} (Cost: ₹{it.item_purchase_unit_price || 0})
                          </option>
                        ))}
                    </select>

                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      placeholder="Qty"
                      value={comp.quantity_per_batch}
                      onChange={(e) => {
                        const updated = [...components];
                        updated[idx].quantity_per_batch = Number(e.target.value);
                        setComponents(updated);
                      }}
                      className="w-24 px-2 py-1.5 text-xs text-right font-semibold bg-background border border-border rounded-lg"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveComponent(idx)}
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
                  onClick={closeBOMModal}
                  className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
                >
                  Save Recipe
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Production Run Execution Modal */}
      {isProduceModalOpen && producingBOM && (
        <div
          onClick={closeProduceModal}
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl shadow-xl p-6 max-w-xl w-full space-y-4 max-h-[92vh] flex flex-col"
          >
            <div className="flex justify-between items-center border-b border-border pb-3">
              <div>
                <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                  <Play className="w-5 h-5 text-primary" />
                  Execute Production Run
                </h3>
                <p className="text-xs text-muted-foreground">
                  Recipe: {producingBOM.bom_name} &bull; Output: {producingBOM.finished_item_name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeProduceModal}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleRunProduction} className="space-y-4 flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-muted-foreground block mb-1">
                    Batch Multiplier (Runs)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={batchMultiplier}
                    onChange={(e) => setBatchMultiplier(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-bold bg-background border border-border rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-muted-foreground block mb-1">
                    Production Warehouse / Godown
                  </label>
                  <select
                    value={productionStoreId}
                    onChange={(e) => setProductionStoreId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-background border border-border rounded-xl"
                  >
                    {stores.map((s) => (
                      <option key={s.store_id} value={s.store_id}>
                        {s.store_name} ({s.store_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-muted-foreground block mb-1">Production Date</label>
                  <CalendarDatePicker
                    value={productionDate}
                    onChange={setProductionDate}
                    variant="form"
                    title="Select Production Date"
                  />
                </div>

                <div>
                  <label className="text-muted-foreground block mb-1">Overhead Cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodAdditionalCost}
                    onChange={(e) => setProdAdditionalCost(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono bg-background border border-border rounded-xl"
                  />
                </div>
              </div>

              {/* Raw Material Verification Table */}
              <div className="border border-border rounded-xl p-3 bg-muted/20 space-y-2">
                <div className="flex justify-between items-center text-xs font-semibold text-foreground">
                  <span>Raw Material Stock Availability</span>
                  {productionStockCheck.isReady ? (
                    <span className="text-[11px] text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> All components available
                    </span>
                  ) : (
                    <span className="text-[11px] text-rose-600 flex items-center gap-1 font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" /> Shortage detected!
                    </span>
                  )}
                </div>

                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-muted-foreground border-b border-border/60 pb-1">
                      <th className="text-left font-medium">Component</th>
                      <th className="text-right font-medium">Required</th>
                      <th className="text-right font-medium">In Stock</th>
                      <th className="text-center font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productionStockCheck.items.map((item) => (
                      <tr key={item.id} className="border-b border-border/40 py-1">
                        <td className="py-1 font-medium">{item.raw_item_name}</td>
                        <td className="py-1 text-right font-mono font-bold">
                          {item.requiredQty} {item.unit_name}
                        </td>
                        <td className="py-1 text-right font-mono">
                          {item.availableQty} {item.unit_name}
                        </td>
                        <td className="py-1 text-center">
                          {item.isSufficient ? (
                            <span className="text-emerald-600 font-bold">✓ Ready</span>
                          ) : (
                            <span className="text-rose-600 font-bold">✗ Short</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Estimated Production Output Box */}
              <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Net Finished Output:
                  </span>
                  <span className="font-bold text-base text-foreground font-mono">
                    +{producingBOM.output_quantity * batchMultiplier}{' '}
                    {producingBOM.finished_item_name}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-muted-foreground block text-[10px]">
                    Estimated Batch Cost:
                  </span>
                  <span className="font-bold text-base text-primary font-mono">
                    ₹
                    {(
                      producingBOM.raw_material_cost * batchMultiplier +
                      prodAdditionalCost
                    ).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={closeProduceModal}
                  className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!productionStockCheck.isReady}
                  className={`px-5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-all ${
                    productionStockCheck.isReady
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-muted text-muted-foreground cursor-not-allowed'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Execute & Deduct Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
