import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Search, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, Modal } from '../components/ui/Frames';

export function CustomersPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [q, setQ] = useState('');
  const emptyForm = { name: '', phone: '', email: '', gstin: '', address: '' };
  const [form, setForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);

  const { data } = useQuery({
    queryKey: ['customers', q],
    queryFn: async () => (await api.get('/customers', { params: { q } })).data,
  });

  const createMut = useMutation({
    mutationFn: (payload: typeof form) => api.post('/customers', payload),
    onSuccess: () => {
      setForm(emptyForm);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['customers'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/customers/${editTarget.id}`, editForm),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Manage dealership customer profiles, GSTIN, and contact details"
        icon={Users}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Add New Customer">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Email</label><input placeholder="Email address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">GSTIN</label><input placeholder="15-digit GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Address</label><input placeholder="Full address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {createMut.isPending ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Customer · ${editTarget?.name || ''}`}>
        {updateMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(updateMut.error as any)?.response?.data?.error || 'Failed to update customer'}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required placeholder="Full name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input placeholder="Mobile number" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Email</label><input placeholder="Email address" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">GSTIN</label><input placeholder="15-digit GSTIN" value={editForm.gstin} onChange={(e) => setEditForm({ ...editForm, gstin: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Address</label><input placeholder="Full address" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Customer Register" subtitle="Searchable directory of all active customers" exportData={{ filename: 'customers.csv', rows: data?.customers || [] }}>
        <div className="relative max-w-sm mb-4">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input placeholder="Search by name, phone, or GSTIN..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Name</th><th className="py-3">Phone</th><th className="py-3">Email</th><th className="py-3">GSTIN</th><th className="py-3">Address</th><th className="py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.customers || []).map((c: any) => (
                <tr key={c.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 font-medium text-white">{c.name}</td>
                  <td className="py-3 text-slate-300">{c.phone || '—'}</td>
                  <td className="py-3 text-slate-300">{c.email || '—'}</td>
                  <td className="py-3 font-mono text-xs text-slate-300">{c.gstin || '—'}</td>
                  <td className="py-3 text-slate-400">{c.address || '—'}</td>
                  <td className="py-3">
                    <button
                      onClick={() => {
                        setEditTarget(c);
                        setEditForm({
                          name: c.name || '',
                          phone: c.phone || '',
                          email: c.email || '',
                          gstin: c.gstin || '',
                          address: c.address || '',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-emerald-400 transition"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                  </td>
                </tr>
              ))}
              {(data?.customers || []).length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No customers found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
