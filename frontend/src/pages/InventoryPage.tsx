import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bike, Search, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, SectionCard, StatusBadge, Modal } from '../components/ui/Frames';

const PRODUCT_CATEGORIES = ['E-Bike', 'Batteries', 'Charger', 'Accessories', 'Others'];

function parseMeta(notes?: string | null) {
  if (!notes) return {};
  try { return JSON.parse(notes); } catch { return {}; }
}

function formatINR(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function InventoryPage() {
  const { user } = useAuth();
  const canManageStock = user?.role === 'OWNER' || user?.role === 'MANAGER';
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [q, setQ] = useState('');

  const emptyForm = {
    model: '', category: 'E-Bike', batteryType: 'Lithium', otherDescription: '', spec: '',
    serialNo: '', color: '', motorNo: '', batteryNo: '', batteryCount: '1', batteryNos: [''] as string[],
    controllerNo: '', chargerNo: '',
    purchasePrice: '', sellingPrice: '', warrantyMonths: '24',
  };
  const [form, setForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [bulkForm, setBulkForm] = useState({
    model: '', category: 'E-Bike', batteryType: 'Lithium', otherDescription: '', spec: '',
    color: '', qty: '5', serialPrefix: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24', serialsText: '',
    batteryCount: '1', batteryNos: [''] as string[], batteryNo: '', motorNo: '', controllerNo: '', chargerNo: '',
  });

  const resizeBatteryFields = (f: any, setF: (next: any) => void, rawCount: string) => {
    const parsed = rawCount === '' ? 0 : Math.min(20, Math.max(0, Number(rawCount) || 0));
    const current = Array.isArray(f.batteryNos) ? [...f.batteryNos] : [];
    const resized = Array.from({ length: parsed }, (_, i) => current[i] || '');
    setF({
      ...f,
      batteryCount: rawCount === '' ? '' : String(parsed),
      batteryNos: resized,
      batteryNo: resized.map((s) => s.trim()).filter(Boolean).join(', '),
    });
  };

  const updateBatteryNoField = (f: any, setF: (next: any) => void, bIdx: number, val: string) => {
    const updated = [...(f.batteryNos || [])];
    updated[bIdx] = val;
    setF({
      ...f,
      batteryNos: updated,
      batteryNo: updated.map((s) => s.trim()).filter(Boolean).join(', '),
    });
  };

  const renderBatteryInputs = (f: any, setF: (next: any) => void) => (
    <>
      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1">No. of Batteries</label>
        <input
          type="number"
          min={0}
          max={20}
          placeholder="e.g. 5 or 6"
          value={f.batteryCount ?? '1'}
          onChange={(e) => resizeBatteryFields(f, setF, e.target.value)}
          className="w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>
      {(f.batteryNos || []).length > 0 && (
        <div className="md:col-span-2 rounded-lg border border-emerald-500/20 bg-slate-900/50 p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-emerald-400">
            Battery Serial Numbers ({f.batteryNos.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {f.batteryNos.map((bNo: string, bIdx: number) => (
              <div key={bIdx}>
                <label className="block text-[10px] text-slate-400 mb-0.5">Battery {bIdx + 1} Serial No.</label>
                <input
                  placeholder={`Enter Battery #${bIdx + 1} ID`}
                  value={bNo}
                  onChange={(e) => updateBatteryNoField(f, setF, bIdx, e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );

  const { data } = useQuery({
    queryKey: ['products', status, q],
    queryFn: async () => (await api.get('/products', { params: { ...(status ? { status } : {}), q } })).data,
  });

  const buildNotes = (f: any) => {
    const cleanBatteryNos = (f.batteryNos || []).map((s: string) => s.trim()).filter(Boolean);
    return JSON.stringify({
      motorNo: f.category === 'E-Bike' ? (f.motorNo || '') : '',
      batteryNo: f.category === 'E-Bike' ? (cleanBatteryNos.length > 0 ? cleanBatteryNos.join(', ') : (f.batteryNo || '')) : '',
      batteryNos: f.category === 'E-Bike' ? cleanBatteryNos : [],
      controllerNo: f.category === 'E-Bike' ? (f.controllerNo || '') : '',
      chargerNo: f.category === 'E-Bike' ? (f.chargerNo || '') : '',
      batteryType: f.category === 'Batteries' ? f.batteryType : '',
      spec: (f.category === 'Batteries' || f.category === 'Charger') ? (f.spec || '') : '',
      otherDescription: f.category === 'Others' ? f.otherDescription : '',
    });
  };

  const createMut = useMutation({
    mutationFn: (payload: typeof form) => api.post('/products', { ...payload, notes: buildNotes(payload) }),
    onSuccess: () => {
      setForm(emptyForm);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const bulkMut = useMutation({
    mutationFn: () => {
      let serialNos = bulkForm.serialsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      if (serialNos.length === 0) {
        const count = Math.max(1, Number(bulkForm.qty || 1));
        const prefix = (bulkForm.serialPrefix || `SSEV-${Date.now().toString().slice(-4)}`).trim();
        serialNos = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
      }
      return api.post('/products/bulk', { ...bulkForm, serialNos, notes: buildNotes(bulkForm) });
    },
    onSuccess: () => {
      setBulkForm({ model: '', category: 'E-Bike', batteryType: 'Lithium', otherDescription: '', spec: '', color: '', qty: '5', serialPrefix: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24', serialsText: '', batteryCount: '1', batteryNos: [''], batteryNo: '', motorNo: '', controllerNo: '', chargerNo: '' });
      setBulkOpen(false);
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/products/${editTarget.id}`, { ...editForm, notes: buildNotes(editForm) }),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const rows = (data?.products || []).filter((p: any) => !categoryFilter || (p.category || '') === categoryFilter);

  const getCategoryLabels = (cat: string) => {
    switch (cat) {
      case 'Batteries':
        return { modelLabel: 'Battery Name / Model *', modelPh: 'e.g. 48V 24Ah Lithium Pack', serialLabel: 'Battery Serial No. *', serialPh: 'Unique battery number', specLabel: 'Voltage / Capacity', specPh: 'e.g. 48V 24Ah' };
      case 'Charger':
        return { modelLabel: 'Charger Name / Model *', modelPh: 'e.g. 48V Fast Charger', serialLabel: 'Charger Serial No. *', serialPh: 'Unique charger number', specLabel: 'Voltage / Amp Rating', specPh: 'e.g. 48V 4A' };
      case 'Accessories':
        return { modelLabel: 'Accessory Name *', modelPh: 'e.g. Helmet / Side Stand', serialLabel: 'Serial / Part Code *', serialPh: 'Unique code / serial', specLabel: '', specPh: '' };
      case 'Others':
        return { modelLabel: 'Item Name *', modelPh: 'Enter item name', serialLabel: 'Serial / Code No. *', serialPh: 'Unique code / serial', specLabel: '', specPh: '' };
      default:
        return { modelLabel: 'E-Bike Model *', modelPh: 'e.g. ZAppy', serialLabel: 'Chassis / Serial No. *', serialPh: 'Unique chassis number', specLabel: '', specPh: '' };
    }
  };

  const renderCategoryFields = (f: any, setF: (next: any) => void) => {
    const lbl = getCategoryLabels(f.category);
    return (
      <>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Category *</label>
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {f.category === 'Batteries' && (
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Battery Type *</label>
            <select value={f.batteryType} onChange={(e) => setF({ ...f, batteryType: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
              <option value="Lithium">Lithium</option>
              <option value="Lead Acid">Lead Acid</option>
            </select>
          </div>
        )}
        {(f.category === 'Batteries' || f.category === 'Charger') && (
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">{lbl.specLabel}</label>
            <input placeholder={lbl.specPh} value={f.spec || ''} onChange={(e) => setF({ ...f, spec: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
        )}
        {f.category === 'Others' && (
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-400 mb-1">Description *</label>
            <input required placeholder="Describe the item" value={f.otherDescription} onChange={(e) => setF({ ...f, otherDescription: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
        )}
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle & Serialized Inventory"
        subtitle="Track E-Bikes, Batteries, Chargers, Accessories, and Other items by serial number"
        icon={Bike}
        actions={
          canManageStock ? (
            <div className="flex gap-2">
              <button onClick={() => setBulkOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition">
                <Plus className="h-4 w-4" /> Bulk Add
              </button>
              <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
                <Plus className="h-4 w-4" /> Add Item
              </button>
            </div>
          ) : undefined
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Item to Stock">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderCategoryFields(form, setForm)}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">{getCategoryLabels(form.category).modelLabel}</label><input required placeholder={getCategoryLabels(form.category).modelPh} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">{getCategoryLabels(form.category).serialLabel}</label><input required placeholder={getCategoryLabels(form.category).serialPh} value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          {form.category === 'E-Bike' && (
            <>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input placeholder="Motor number" value={form.motorNo} onChange={(e) => setForm({ ...form, motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input placeholder="Controller number" value={form.controllerNo} onChange={(e) => setForm({ ...form, controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input placeholder="Charger number" value={form.chargerNo} onChange={(e) => setForm({ ...form, chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              {renderBatteryInputs(form, setForm)}
            </>
          )}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Price ₹ *</label><input required type="number" placeholder="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" placeholder="0" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {createMut.isPending ? 'Adding...' : 'Save Item'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Add Items to Stock">
        <form onSubmit={(e) => { e.preventDefault(); bulkMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderCategoryFields(bulkForm, setBulkForm)}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">{getCategoryLabels(bulkForm.category).modelLabel}</label><input required placeholder={getCategoryLabels(bulkForm.category).modelPh} value={bulkForm.model} onChange={(e) => setBulkForm({ ...bulkForm, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={bulkForm.color} onChange={(e) => setBulkForm({ ...bulkForm, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={bulkForm.warrantyMonths} onChange={(e) => setBulkForm({ ...bulkForm, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Price ₹ *</label><input required type="number" placeholder="0" value={bulkForm.purchasePrice} onChange={(e) => setBulkForm({ ...bulkForm, purchasePrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" placeholder="0" value={bulkForm.sellingPrice} onChange={(e) => setBulkForm({ ...bulkForm, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Quantity *</label><input required type="number" min={1} placeholder="5" value={bulkForm.qty} onChange={(e) => setBulkForm({ ...bulkForm, qty: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial Prefix (if auto-generating)</label><input placeholder="e.g. SSEV-2026" value={bulkForm.serialPrefix} onChange={(e) => setBulkForm({ ...bulkForm, serialPrefix: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Exact Serial Numbers (optional, one per line)</label><textarea rows={3} placeholder="Paste serial numbers..." value={bulkForm.serialsText} onChange={(e) => setBulkForm({ ...bulkForm, serialsText: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          {bulkForm.category === 'E-Bike' && renderBatteryInputs(bulkForm, setBulkForm)}
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={bulkMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {bulkMut.isPending ? 'Adding...' : 'Save Bulk Stock'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Item · ${editTarget?.serialNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderCategoryFields(editForm, setEditForm)}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">{getCategoryLabels(editForm.category).modelLabel}</label><input required value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input value={editForm.color} onChange={(e) => setEditForm({ ...editForm, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          {editForm.category === 'E-Bike' && (
            <>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input value={editForm.motorNo} onChange={(e) => setEditForm({ ...editForm, motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input value={editForm.controllerNo} onChange={(e) => setEditForm({ ...editForm, controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input value={editForm.chargerNo} onChange={(e) => setEditForm({ ...editForm, chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
              {renderBatteryInputs(editForm, setEditForm)}
            </>
          )}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Price ₹ *</label><input required type="number" value={editForm.purchasePrice} onChange={(e) => setEditForm({ ...editForm, purchasePrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" value={editForm.sellingPrice} onChange={(e) => setEditForm({ ...editForm, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" value={editForm.warrantyMonths} onChange={(e) => setEditForm({ ...editForm, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Stock Register" exportData={{ filename: 'vehicle_inventory.csv', rows }}>
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input placeholder="Search model, chassis, battery/motor sr.no..." value={q} onChange={(e) => setQ(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            <option value="">All Categories</option>
            {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            <option value="">All Statuses</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="RESERVED">Reserved</option>
            <option value="SOLD">Sold</option>
            <option value="RETURNED">Returned</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Category</th><th>Model / Name</th><th>Serial No</th><th>Details</th>{canManageStock && <th>Cost</th>}<th>Sale Price</th><th>Status</th>{canManageStock && <th>Action</th>}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((p: any) => {
                const pMeta = parseMeta(p.notes);
                const detailText = p.category === 'Batteries'
                  ? [pMeta.batteryType, pMeta.spec].filter(Boolean).join(' · ') || '—'
                  : p.category === 'Charger' && pMeta.spec
                  ? pMeta.spec
                  : p.category === 'Others' && pMeta.otherDescription
                  ? pMeta.otherDescription
                  : p.color || '—';
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition">
                    <td className="text-slate-300">{p.category || 'E-Bike'}</td>
                    <td className="font-medium text-white">{p.model}</td>
                    <td className="font-mono text-xs text-emerald-400">{p.serialNo}</td>
                    <td className="text-slate-300">{detailText}</td>
                    {canManageStock && <td className="text-slate-300 font-mono text-xs">{formatINR(p.purchasePrice)}</td>}
                    <td className="font-semibold text-white font-mono text-xs">{formatINR(p.sellingPrice)}</td>
                    <td><StatusBadge status={p.status} /></td>
                    {canManageStock && (
                      <td>
                        <button
                          onClick={() => {
                            setEditTarget(p);
                            setEditForm({
                              model: p.model || '',
                              category: p.category || 'E-Bike',
                              batteryType: pMeta.batteryType || 'Lithium',
                              otherDescription: pMeta.otherDescription || '',
                              spec: pMeta.spec || '',
                              serialNo: p.serialNo || '',
                              color: p.color || '',
                              motorNo: pMeta.motorNo || '',
                              batteryNo: pMeta.batteryNo || '',
                              batteryCount: (() => {
                                const bats = Array.isArray(pMeta.batteryNos)
                                  ? pMeta.batteryNos.map((b: any) => String(b).trim()).filter(Boolean)
                                  : pMeta.batteryNo
                                    ? String(pMeta.batteryNo).split(',').map((b: string) => b.trim()).filter(Boolean)
                                    : [];
                                return String(bats.length > 0 ? bats.length : 1);
                              })(),
                              batteryNos: (() => {
                                const bats = Array.isArray(pMeta.batteryNos)
                                  ? pMeta.batteryNos.map((b: any) => String(b).trim()).filter(Boolean)
                                  : pMeta.batteryNo
                                    ? String(pMeta.batteryNo).split(',').map((b: string) => b.trim()).filter(Boolean)
                                    : [];
                                return bats.length > 0 ? bats : [''];
                              })(),
                              controllerNo: pMeta.controllerNo || '',
                              chargerNo: pMeta.chargerNo || '',
                              purchasePrice: String(p.purchasePrice ?? 0),
                              sellingPrice: String(p.sellingPrice ?? 0),
                              warrantyMonths: String(p.warrantyMonths ?? 24),
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs hover:bg-slate-800 hover:text-emerald-400"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={canManageStock ? 8 : 6} className="py-8 text-center text-slate-500">No items in inventory.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
