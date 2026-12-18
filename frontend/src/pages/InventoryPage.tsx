import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bike, Search, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, SectionCard, StatusBadge, Modal } from '../components/ui/Frames';

export function InventoryPage() {
  const { user } = useAuth();
  const canManageStock = user?.role === 'OWNER' || user?.role === 'MANAGER';
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({ model: '', category: '', color: '', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24' });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({ model: '', category: '', color: '', qty: '5', serialPrefix: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24', serialsText: '' });
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ model: '', category: '', serialNo: '', color: '', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24' });

  const { data } = useQuery({
    queryKey: ['products', status, q],
    queryFn: async () => (await api.get('/products', { params: { ...(status ? { status } : {}), q } })).data,
  });

  const createMut = useMutation({
    mutationFn: (payload: typeof form) =>
      api.post('/products', {
        ...payload,
        notes: JSON.stringify({
          motorNo: payload.motorNo,
          batteryNo: payload.batteryNo,
          controllerNo: payload.controllerNo,
          chargerNo: payload.chargerNo,
        }),
      }),
    onSuccess: () => {
      setForm({ model: '', category: '', serialNo: '', color: '', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['products'] });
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
      return api.post('/products/bulk', { ...bulkForm, serialNos });
    },
    onSuccess: () => {
      setBulkForm({ model: '', category: '', color: '', qty: '5', serialPrefix: '', purchasePrice: '', sellingPrice: '', warrantyMonths: '24', serialsText: '' });
      setBulkOpen(false);
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () =>
      api.patch(`/products/${editTarget.id}`, {
        ...editForm,
        notes: JSON.stringify({
          motorNo: editForm.motorNo,
          batteryNo: editForm.batteryNo,
          controllerNo: editForm.controllerNo,
          chargerNo: editForm.chargerNo,
        }),
      }),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle Inventory"
        subtitle="Serialized e-bike stock tracking with unique chassis/serial numbers"
        icon={Bike}
        actions={
          canManageStock ? (
            <div className="flex gap-2">
              <button onClick={() => setBulkOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition">
                <Plus className="h-4 w-4" /> Bulk Add
              </button>
              <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
                <Plus className="h-4 w-4" /> Add Vehicle
              </button>
            </div>
          ) : undefined
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Vehicle to Stock">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Model *</label><input required placeholder="e.g. ZAppy" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Chassis / Serial No. *</label><input required placeholder="Unique serial number" value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category</label><input placeholder="e.g. City E-Bike" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input placeholder="Motor number" value={form.motorNo} onChange={(e) => setForm({ ...form, motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery No.</label><input placeholder="Battery number" value={form.batteryNo} onChange={(e) => setForm({ ...form, batteryNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input placeholder="Controller number" value={form.controllerNo} onChange={(e) => setForm({ ...form, controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input placeholder="Charger number" value={form.chargerNo} onChange={(e) => setForm({ ...form, chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Price ₹ *</label><input required type="number" placeholder="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" placeholder="0" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {createMut.isPending ? 'Adding...' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Add Vehicles to Stock">
        <form onSubmit={(e) => { e.preventDefault(); bulkMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Model *</label><input required placeholder="e.g. ZAppy" value={bulkForm.model} onChange={(e) => setBulkForm({ ...bulkForm, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category</label><input placeholder="e.g. City E-Bike" value={bulkForm.category} onChange={(e) => setBulkForm({ ...bulkForm, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={bulkForm.color} onChange={(e) => setBulkForm({ ...bulkForm, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={bulkForm.warrantyMonths} onChange={(e) => setBulkForm({ ...bulkForm, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Price ₹ *</label><input required type="number" placeholder="0" value={bulkForm.purchasePrice} onChange={(e) => setBulkForm({ ...bulkForm, purchasePrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" placeholder="0" value={bulkForm.sellingPrice} onChange={(e) => setBulkForm({ ...bulkForm, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Quantity *</label><input required type="number" min={1} placeholder="5" value={bulkForm.qty} onChange={(e) => setBulkForm({ ...bulkForm, qty: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial Prefix (if auto-generating)</label><input placeholder="e.g. SSEV-2026" value={bulkForm.serialPrefix} onChange={(e) => setBulkForm({ ...bulkForm, serialPrefix: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <textarea rows={3} placeholder="Or paste exact Serial / Chassis Numbers (one per line, optional)" value={bulkForm.serialsText} onChange={(e) => setBulkForm({ ...bulkForm, serialsText: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm md:col-span-2" />
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={bulkMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {bulkMut.isPending ? 'Adding...' : 'Save Bulk Stock'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Vehicle · ${editTarget?.serialNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Model *</label><input required value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category</label><input value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input value={editForm.color} onChange={(e) => setEditForm({ ...editForm, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input value={editForm.motorNo} onChange={(e) => setEditForm({ ...editForm, motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery No.</label><input value={editForm.batteryNo} onChange={(e) => setEditForm({ ...editForm, batteryNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input value={editForm.controllerNo} onChange={(e) => setEditForm({ ...editForm, controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input value={editForm.chargerNo} onChange={(e) => setEditForm({ ...editForm, chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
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

      <SectionCard title="Stock Register" exportData={{ filename: 'vehicle_inventory.csv', rows: data?.products || [] }}>
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input placeholder="Search model or serial..." value={q} onChange={(e) => setQ(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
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
              <tr><th className="py-3">Model</th><th className="py-3">Serial No</th><th className="py-3">Color</th>{canManageStock && <th className="py-3">Cost</th>}<th className="py-3">Sale Price</th><th className="py-3">Status</th>{canManageStock && <th className="py-3">Action</th>}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.products || []).map((p: any) => {
                const pMeta = p.notes ? (() => { try { return JSON.parse(p.notes); } catch { return {}; } })() : {};
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 font-medium text-white">{p.model}</td>
                    <td className="py-3 font-mono text-xs text-emerald-400">{p.serialNo}</td>
                    <td className="py-3 text-slate-300">{p.color || '—'}</td>
                    {canManageStock && <td className="py-3 text-slate-300">₹{Number(p.purchasePrice).toFixed(2)}</td>}
                    <td className="py-3 font-semibold text-white">₹{Number(p.sellingPrice).toFixed(2)}</td>
                    <td className="py-3"><StatusBadge status={p.status} /></td>
                    {canManageStock && (
                      <td className="py-3">
                        <button
                          onClick={() => {
                            setEditTarget(p);
                            setEditForm({
                              model: p.model || '',
                              category: p.category || '',
                              color: p.color || '',
                              motorNo: pMeta.motorNo || '',
                              batteryNo: pMeta.batteryNo || '',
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
              {(data?.products || []).length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No vehicles in inventory.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
