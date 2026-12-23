import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

const WARRANTY_STATUSES = ['REGISTERED', 'OPEN', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RESOLVED'];

export function WarrantiesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({ status: 'OPEN', resolution: '' });
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ customerName: '', phone: '', serialNo: '', saleInvoice: '', component: '', issue: '' });

  const { data } = useQuery({ queryKey: ['warranties'], queryFn: async () => (await api.get('/warranties')).data });

  const createMut = useMutation({
    mutationFn: () => api.post('/warranties', form),
    onSuccess: () => {
      setForm({ customerName: '', phone: '', serialNo: '', saleInvoice: '', component: '', issue: '' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['warranties'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/warranties/${editTarget.id}`, editForm),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['warranties'] });
    },
  });

  const rows = (data?.warranties || []).filter((w: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(w.claimNo || '').toLowerCase().includes(q) ||
      String(w.customerName || '').toLowerCase().includes(q) ||
      String(w.phone || '').toLowerCase().includes(q) ||
      String(w.serialNo || '').toLowerCase().includes(q) ||
      String(w.saleInvoice || '').toLowerCase().includes(q) ||
      String(w.component || '').toLowerCase().includes(q) ||
      String(w.motorNo || '').toLowerCase().includes(q) ||
      String(w.controllerNo || '').toLowerCase().includes(q) ||
      String(w.chargerNo || '').toLowerCase().includes(q) ||
      (Array.isArray(w.batteryNos) && w.batteryNos.some((b: any) => String(b || '').toLowerCase().includes(q)))
    );
  });

  const isExpired = (endDate?: string | null) => {
    if (!endDate) return false;
    return new Date(endDate) < new Date(new Date().toISOString().slice(0, 10));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warranty & Claims"
        subtitle="Track warranty registrations, expiry dates, and component claims"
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
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial No *</label><input required placeholder="Chassis / Battery / Charger serial no." value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Sale Invoice No</label><input placeholder="e.g. SSE/26-27/001" value={form.saleInvoice} onChange={(e) => setForm({ ...form, saleInvoice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Component</label><input placeholder="Battery, Motor, Controller, Charger..." value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Issue *</label><input required placeholder="Describe the warranty issue" value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Register Claim</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Update Claim · ${editTarget?.claimNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 gap-4">
          <div className="text-xs text-slate-300 rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1">
            <div><strong>Customer:</strong> {editTarget?.customerName} {editTarget?.phone ? `(${editTarget.phone})` : ''}</div>
            <div><strong>Serial No:</strong> {editTarget?.serialNo} &nbsp;·&nbsp; <strong>Invoice:</strong> {editTarget?.saleInvoice || '—'}</div>
            <div><strong>Issue:</strong> {editTarget?.issue}</div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Claim Status *</label>
            <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
              {WARRANTY_STATUSES.map((st) => <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Resolution / Replacement Notes</label>
            <textarea rows={3} placeholder="Enter replacement serial, repair details, or rejection reason..." value={editForm.resolution} onChange={(e) => setEditForm({ ...editForm, resolution: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Update'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard
        title="Warranty Register"
        exportData={{
          filename: 'warranties.csv',
          rows: rows.map((w: any) => ({
            claimNo: w.claimNo,
            customerName: w.customerName,
            phone: w.phone || '',
            serialNo: w.serialNo,
            batteryNos: Array.isArray(w.batteryNos) ? w.batteryNos.join('; ') : '',
            saleInvoice: w.saleInvoice || '',
            startDate: w.startDate ? String(w.startDate).slice(0, 10) : '',
            endDate: w.endDate ? String(w.endDate).slice(0, 10) : '',
            component: w.component || '',
            issue: w.issue,
            status: w.status,
            resolution: w.resolution || '',
          })),
        }}
      >
        <SearchBar value={search} onChange={setSearch} placeholder="Search claim no, customer, phone, chassis, battery/motor sr.no, invoice..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Claim No</th><th>Customer</th><th>Phone</th><th>Serial No</th><th>Invoice</th><th>Valid Till</th><th>Component</th><th>Issue</th><th>Status</th><th>Resolution</th><th>Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((w: any) => {
                const expired = isExpired(w.endDate);
                return (
                  <tr key={w.id} className="hover:bg-slate-800/30 transition">
                    <td className="font-medium text-emerald-400">{w.claimNo}</td>
                    <td className="text-white">{w.customerName}</td>
                    <td className="text-slate-300">{w.phone || '—'}</td>
                    <td className="font-mono text-xs text-slate-300">
                      <div>{w.serialNo}</div>
                      {Array.isArray(w.batteryNos) && w.batteryNos.length > 0 && (
                        <div className="text-[10px] text-emerald-400/90 mt-0.5" title={w.batteryNos.join(', ')}>
                          Batteries ({w.batteryNos.length}): {w.batteryNos.slice(0, 2).join(', ')}{w.batteryNos.length > 2 ? ` +${w.batteryNos.length - 2}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="text-xs text-emerald-300">{w.saleInvoice || '—'}</td>
                    <td className="text-xs">
                      {w.endDate ? (
                        <span className={expired ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                          {String(w.endDate).slice(0, 10)} {expired ? '(Expired)' : '(Active)'}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="text-slate-300">{w.component || '—'}</td>
                    <td className="text-slate-300">{w.issue}</td>
                    <td><StatusBadge status={w.status} /></td>
                    <td className="text-slate-400">{w.resolution || '—'}</td>
                    <td>
                      <button
                        onClick={() => {
                          setEditTarget(w);
                          setEditForm({ status: w.status || 'OPEN', resolution: w.resolution || '' });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs hover:bg-slate-800 hover:text-emerald-400"
                      >
                        <Pencil className="h-3 w-3" /> Update
                      </button>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={11} className="py-8 text-center text-slate-500">No warranty records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
