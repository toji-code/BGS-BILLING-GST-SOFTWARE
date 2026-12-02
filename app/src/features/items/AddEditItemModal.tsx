import React, { useEffect, useState } from 'react';
import { useItemStore } from '../../store/item.store';
import { useTaxStore } from '../../store/tax.store';
import { useInventoryStore } from '../../store/inventory.store';
import { ItemInput, ItemSchema } from '../../types/item';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Check, Hash, Layers, Package, Percent, Plus } from 'lucide-react';

export const AddEditItemModal: React.FC = () => {
  const { isAddEditModalOpen, editingItem, closeModal, saveItem, categories, units, loadCategories, loadUnits, isLoading, error } =
    useItemStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();
  const { stores, loadStores } = useInventoryStore();

  const [activeTab, setActiveTab] = useState<'basic' | 'pricing' | 'stock'>('basic');
  const [formData, setFormData] = useState<ItemInput>({
    item_name: '',
    item_type: 1, // 1=Goods, 2=Service
    item_code: '',
    item_hsn_sac_code: '',
    category_id: 1,
    base_unit_id: 1,
    secondary_unit_id: null,
    conversion_rate: 1.0,
    item_sale_unit_price: 0,
    item_purchase_unit_price: 0,
    item_tax_id: 1, // Exempt/Zero by default
    item_tax_type: 1, // 1=Exclusive, 2=Inclusive
    item_mrp: 0,
    item_wholesale_price: 0,
    item_min_wholesale_qty: 0,
    opening_stock_quantity: 0,
    opening_stock_price: 0,
    item_min_stock_quantity: 0,
    item_location: '',
    opening_store_id: 1,
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadCategories();
    loadUnits();
    loadTaxCodes();
    loadStores();
  }, [loadCategories, loadUnits, loadTaxCodes, loadStores]);

  useEffect(() => {
    if (editingItem) {
      setFormData({
        item_name: editingItem.item_name || '',
        item_type: editingItem.item_type || 1,
        item_code: editingItem.item_code || '',
        item_hsn_sac_code: editingItem.item_hsn_sac_code || '',
        category_id: editingItem.category_id || 1,
        base_unit_id: editingItem.base_unit_id || 1,
        secondary_unit_id: editingItem.secondary_unit_id || null,
        conversion_rate: editingItem.conversion_rate || 1.0,
        item_sale_unit_price: editingItem.item_sale_unit_price || 0,
        item_purchase_unit_price: editingItem.item_purchase_unit_price || 0,
        item_tax_id: editingItem.item_tax_id || 1,
        item_tax_type: editingItem.item_tax_type || 1,
        item_mrp: editingItem.item_mrp || 0,
        item_wholesale_price: editingItem.item_wholesale_price || 0,
        item_min_wholesale_qty: editingItem.item_min_wholesale_qty || 0,
        opening_stock_quantity: editingItem.opening_stock_quantity || 0,
        opening_stock_price: editingItem.opening_stock_price || 0,
        item_min_stock_quantity: editingItem.item_min_stock_quantity || 0,
        item_location: editingItem.item_location || '',
      });
    } else {
      setFormData({
        item_name: '',
        item_type: 1,
        item_code: '',
        item_hsn_sac_code: '',
        category_id: 1,
        base_unit_id: 1,
        secondary_unit_id: null,
        conversion_rate: 1.0,
        item_sale_unit_price: 0,
        item_purchase_unit_price: 0,
        item_tax_id: 1,
        item_tax_type: 1,
        item_mrp: 0,
        item_wholesale_price: 0,
        item_min_wholesale_qty: 0,
        opening_stock_quantity: 0,
        opening_stock_price: 0,
        item_min_stock_quantity: 0,
        item_location: '',
      });
    }
    setActiveTab('basic');
    setFormErrors({});
  }, [editingItem, isAddEditModalOpen]);

  const generateBarcode = () => {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    setFormData((prev) => ({ ...prev, item_code: `SKU-${timestamp}${random}` }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const validation = ItemSchema.safeParse(formData);
    if (!validation.success) {
      const errMap: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        if (issue.path[0]) {
          errMap[String(issue.path[0])] = issue.message;
        }
      }
      setFormErrors(errMap);
      return;
    }

    await saveItem(formData);
  };

  const baseUnitObj = units.find((u) => u.unit_id === formData.base_unit_id);
  const secondaryUnitObj = units.find((u) => u.unit_id === formData.secondary_unit_id);

  return (
    <Modal
      isOpen={isAddEditModalOpen}
      onClose={closeModal}
      title={editingItem && (editingItem.item_id || editingItem.id) ? 'Edit Item / Product' : 'Add New Item / Service'}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md">
            {error}
          </div>
        )}

        {/* Tab Header */}
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
              activeTab === 'basic'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Basic Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
              activeTab === 'pricing'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary'
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            Pricing & Taxes
          </button>
          {formData.item_type === 1 && (
            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'stock'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-secondary'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Stock & Inventory
            </button>
          )}
        </div>

        {/* TAB 1: BASIC DETAILS */}
        {activeTab === 'basic' && (
          <div className="space-y-4">
            {/* Goods vs Service Toggle */}
            <div className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg border border-border">
              <span className="text-xs font-medium text-muted-foreground">Item Type:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, item_type: 1 })}
                  className={`px-3 py-1 text-xs rounded-md font-semibold transition-colors ${
                    formData.item_type === 1
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:bg-muted'
                  }`}
                >
                  Physical Product (Goods)
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, item_type: 2 })}
                  className={`px-3 py-1 text-xs rounded-md font-semibold transition-colors ${
                    formData.item_type === 2
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:bg-muted'
                  }`}
                >
                  Service / Labor
                </button>
              </div>
            </div>

            {/* Name & Category Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <Input
                  label="Item / Service Name *"
                  placeholder="e.g. Wireless Ergonomic Mouse"
                  value={formData.item_name}
                  onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
                  error={formErrors.item_name}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Category
                </label>
                <select
                  value={formData.category_id}
                  onChange={(e) => setFormData({ ...formData, category_id: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 text-sm rounded-md bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {categories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Code / Barcode & HSN Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-muted-foreground">Item Code / Barcode / SKU</label>
                  <button
                    type="button"
                    onClick={generateBarcode}
                    className="text-[11px] text-primary hover:underline flex items-center gap-1"
                  >
                    <Hash className="w-3 h-3" /> Auto Generate
                  </button>
                </div>
                <Input
                  placeholder="e.g. 890123456789"
                  value={formData.item_code || ''}
                  onChange={(e) => setFormData({ ...formData, item_code: e.target.value })}
                />
              </div>

              <div>
                <Input
                  label={formData.item_type === 1 ? 'HSN Code' : 'SAC Code'}
                  placeholder="e.g. 84713010"
                  value={formData.item_hsn_sac_code || ''}
                  onChange={(e) => setFormData({ ...formData, item_hsn_sac_code: e.target.value })}
                />
              </div>
            </div>

            {/* Units of Measurement & Multi-Unit Conversion */}
            <div className="p-3 bg-secondary/30 rounded-lg border border-border space-y-3">
              <span className="text-xs font-semibold text-foreground block">
                Units of Measurement & Conversions
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Primary / Base Unit *
                  </label>
                  <select
                    value={formData.base_unit_id}
                    onChange={(e) => setFormData({ ...formData, base_unit_id: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm rounded-md bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {units.map((u) => (
                      <option key={u.unit_id} value={u.unit_id}>
                        {u.unit_name} ({u.unit_short_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Secondary Unit (Optional)
                  </label>
                  <select
                    value={formData.secondary_unit_id || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        secondary_unit_id: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm rounded-md bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">None (Single unit)</option>
                    {units
                      .filter((u) => u.unit_id !== formData.base_unit_id)
                      .map((u) => (
                        <option key={u.unit_id} value={u.unit_id}>
                          {u.unit_name} ({u.unit_short_name})
                        </option>
                      ))}
                  </select>
                </div>

                {formData.secondary_unit_id && (
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Conversion Rate
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono text-muted-foreground">1 {secondaryUnitObj?.unit_short_name || 'Sec'} =</span>
                      <Input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={formData.conversion_rate || 1.0}
                        onChange={(e) => setFormData({ ...formData, conversion_rate: parseFloat(e.target.value) || 1.0 })}
                      />
                      <span className="text-xs font-mono text-muted-foreground">{baseUnitObj?.unit_short_name || 'Base'}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRICING & TAXES */}
        {activeTab === 'pricing' && (
          <div className="space-y-4">
            {/* Sale Price & Tax Type */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input
                label="Sale Price (₹) *"
                type="number"
                step="0.01"
                min="0"
                value={formData.item_sale_unit_price || ''}
                onChange={(e) => setFormData({ ...formData, item_sale_unit_price: parseFloat(e.target.value) || 0 })}
              />

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Tax Type
                </label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, item_tax_type: 1 })}
                    className={`py-1.5 text-xs font-medium rounded-md border text-center transition-colors ${
                      formData.item_tax_type === 1
                        ? 'bg-primary/10 border-primary text-primary font-semibold'
                        : 'bg-secondary border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    Tax Exclusive
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, item_tax_type: 2 })}
                    className={`py-1.5 text-xs font-medium rounded-md border text-center transition-colors ${
                      formData.item_tax_type === 2
                        ? 'bg-primary/10 border-primary text-primary font-semibold'
                        : 'bg-secondary border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    Tax Inclusive
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  GST Tax Slab
                </label>
                <select
                  value={formData.item_tax_id}
                  onChange={(e) => setFormData({ ...formData, item_tax_id: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 text-sm rounded-md bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {taxCodes.map((t) => (
                    <option key={t.tax_code_id} value={t.tax_code_id}>
                      {t.tax_code_name} ({t.tax_rate}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Purchase Price & MRP */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input
                label="Purchase Price (₹)"
                type="number"
                step="0.01"
                min="0"
                value={formData.item_purchase_unit_price || ''}
                onChange={(e) => setFormData({ ...formData, item_purchase_unit_price: parseFloat(e.target.value) || 0 })}
              />

              <Input
                label="Maximum Retail Price (MRP ₹)"
                type="number"
                step="0.01"
                min="0"
                value={formData.item_mrp || ''}
                onChange={(e) => setFormData({ ...formData, item_mrp: parseFloat(e.target.value) || 0 })}
              />

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Wholesale ₹"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.item_wholesale_price || ''}
                  onChange={(e) => setFormData({ ...formData, item_wholesale_price: parseFloat(e.target.value) || 0 })}
                />
                <Input
                  label="Min Qty"
                  type="number"
                  min="0"
                  value={formData.item_min_wholesale_qty || ''}
                  onChange={(e) => setFormData({ ...formData, item_min_wholesale_qty: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STOCK & INVENTORY (GOODS ONLY) */}
        {activeTab === 'stock' && formData.item_type === 1 && (
          <div className="space-y-4">
            {!editingItem ? (
              <div className="p-3 bg-secondary/30 rounded-lg border border-border space-y-3">
                <span className="text-xs font-semibold text-foreground block">
                  Opening Stock Balance
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Input
                    label="Opening Stock Quantity"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={formData.opening_stock_quantity || ''}
                    onChange={(e) => setFormData({ ...formData, opening_stock_quantity: parseFloat(e.target.value) || 0 })}
                  />

                  <Input
                    label="Valuation Rate / At Price (₹)"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Defaults to Purchase/Sale price"
                    value={formData.opening_stock_price || ''}
                    onChange={(e) => setFormData({ ...formData, opening_stock_price: parseFloat(e.target.value) || 0 })}
                  />

                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">
                      Opening Godown / Warehouse
                    </label>
                    <select
                      value={formData.opening_store_id || 1}
                      onChange={(e) => setFormData({ ...formData, opening_store_id: Number(e.target.value) || 1 })}
                      className="w-full h-9 px-2.5 text-xs rounded-md bg-background border border-input text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {stores.length === 0 ? (
                        <option value={1}>Main Warehouse / Store</option>
                      ) : (
                        stores.map((s) => (
                          <option key={s.store_id} value={s.store_id}>
                            {s.store_name} {s.is_default ? '(Primary)' : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-secondary/20 rounded-lg border border-border text-xs text-muted-foreground">
                Current stock quantity is managed via Stock Adjustments or Transactions. To add or reduce stock for this existing item, use the <strong>Adjust Stock</strong> action in the items table.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Low Stock Alert Threshold"
                type="number"
                min="0"
                placeholder="Alert when stock falls below"
                value={formData.item_min_stock_quantity || ''}
                onChange={(e) => setFormData({ ...formData, item_min_stock_quantity: parseFloat(e.target.value) || 0 })}
              />

              <Input
                label="Storage Location (Rack / Shelf / Bin)"
                placeholder="e.g. Warehouse-A / Rack-04"
                value={formData.item_location || ''}
                onChange={(e) => setFormData({ ...formData, item_location: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button variant="outline" type="button" onClick={closeModal}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading} className="gap-1.5">
            <Check className="w-4 h-4" />
            {editingItem ? 'Update Item' : 'Save Item'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
