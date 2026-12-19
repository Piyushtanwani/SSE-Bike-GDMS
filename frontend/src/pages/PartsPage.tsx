import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Package, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

export function PartsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ sku: '', name: '', category: 'Accessories', batteryType: 'Lithium', otherDescription: '', unitCost: '0', sellingPrice: '0', gstRate: '18', stockQty: '0', minStock: '2' });

  const { data } = useQuery({ queryKey: ['parts'], queryFn: async () => (await api.get('/parts')).data });
  const createMut = useMutation({
    mutationFn: () => {
      const resolvedCategory =
        form.category === 'Batteries'
          ? `Batteries (${form.batteryType})`
          : form.category === 'Others' && form.otherDescription.trim()
          ? `Others (${form.otherDescription.trim()})`
          : form.category;
      return api.post('/parts', {
        sku: form.sku,
        name: form.name,
        category: resolvedCategory,
        unitCost: Number(form.unitCost || 0),
        sellingPrice: Number(form.sellingPrice || 0),
        gstRate: Number(form.gstRate || 0),
        stockQty: Number(form.stockQty || 0),
        minStock: Number(form.minStock || 0),
      });
    },
    onSuccess: () => {
      setForm({ sku: '', name: '', category: 'Accessories', batteryType: 'Lithium', otherDescription: '', unitCost: '0', sellingPrice: '0', gstRate: '18', stockQty: '0', minStock: '2' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['parts'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Spare Parts Inventory"
        subtitle="Manage SKUs, pricing, stock levels, and low-stock alerts"
        icon={Package}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Add Part
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Spare Part">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">SKU *</label><input required placeholder="Unique part code" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Part Name *</label><input required placeholder="e.g. 48V Battery" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category *</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="Accessories">Accessories</option><option value="Batteries">Batteries</option><option value="Charger">Charger</option><option value="Others">Others</option></select></div>
          {form.category === 'Batteries' && (
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery Type *</label><select value={form.batteryType} onChange={(e) => setForm({ ...form, batteryType: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="Lithium">Lithium</option><option value="Lead Acid">Lead Acid</option></select></div>
          )}
          {form.category === 'Others' && (
            <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description *</label><input required placeholder="Describe the part / item" value={form.otherDescription} onChange={(e) => setForm({ ...form, otherDescription: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          )}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">GST %</label><input type="number" placeholder="18" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Opening Stock</label><input type="number" placeholder="0" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Unit Cost ₹</label><input type="number" placeholder="0" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹</label><input type="number" placeholder="0" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Min Stock Alert</label><input type="number" placeholder="2" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Save Part</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Parts Register" exportData={{ filename: 'spare_parts.csv', rows: data?.parts || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search SKU, name, or category..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">SKU</th><th className="py-3">Name</th><th className="py-3">Category</th><th className="py-3">Sell Price</th><th className="py-3">Stock</th><th className="py-3">Alert</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.parts || [])
                .filter((p: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(p.sku || '').toLowerCase().includes(q) || String(p.name || '').toLowerCase().includes(q) || String(p.category || '').toLowerCase().includes(q);
                })
                .map((p: any) => (
                <tr key={p.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 font-mono text-xs text-emerald-400">{p.sku}</td>
                  <td className="py-3 font-medium text-white">{p.name}</td>
                  <td className="py-3 text-slate-300">{p.category || '—'}</td>
                  <td className="py-3 text-white">₹{Number(p.sellingPrice).toFixed(2)}</td>
                  <td className="py-3 font-semibold text-white">{p.stockQty}</td>
                  <td className="py-3">{p.stockQty <= p.minStock ? <StatusBadge status="LOW_STOCK" /> : <StatusBadge status="ACTIVE" />}</td>
                </tr>
              ))}
              {(data?.parts || []).length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No spare parts yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
