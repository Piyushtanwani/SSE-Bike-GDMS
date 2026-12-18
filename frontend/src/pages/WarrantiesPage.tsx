import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

export function WarrantiesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ customerName: '', phone: '', serialNo: '', component: '', issue: '' });

  const { data } = useQuery({ queryKey: ['warranties'], queryFn: async () => (await api.get('/warranties')).data });
  const createMut = useMutation({
    mutationFn: () => api.post('/warranties', form),
    onSuccess: () => {
      setForm({ customerName: '', phone: '', serialNo: '', component: '', issue: '' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['warranties'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warranty & Claims"
        subtitle="Manage vehicle warranty registrations and component claims"
        icon={ShieldCheck}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Register Claim
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Register Warranty Claim">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required placeholder="Full name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial No *</label><input required placeholder="Chassis / Serial no." value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Component</label><input placeholder="Battery, Motor, Controller, Charger..." value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Issue *</label><input required placeholder="Describe the warranty issue" value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Register Claim</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Warranty Register" exportData={{ filename: 'warranties.csv', rows: data?.warranties || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search claim no, customer, or serial..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Claim No</th><th className="py-3">Customer</th><th className="py-3">Serial No</th><th className="py-3">Component</th><th className="py-3">Issue</th><th className="py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.warranties || [])
                .filter((w: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(w.claimNo || '').toLowerCase().includes(q) || String(w.customerName || '').toLowerCase().includes(q) || String(w.serialNo || '').toLowerCase().includes(q);
                })
                .map((w: any) => (
                <tr key={w.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 font-medium text-emerald-400">{w.claimNo}</td>
                  <td className="py-3 text-white">{w.customerName}</td>
                  <td className="py-3 font-mono text-xs text-slate-300">{w.serialNo}</td>
                  <td className="py-3 text-slate-300">{w.component || '—'}</td>
                  <td className="py-3 text-slate-300">{w.issue}</td>
                  <td className="py-3"><StatusBadge status={w.status} /></td>
                </tr>
              ))}
              {(data?.warranties || []).length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No warranty records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
