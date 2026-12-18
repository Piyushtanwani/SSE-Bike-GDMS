import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wrench, Plus, Package, Receipt } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, Modal, SearchBar } from '../components/ui/Frames';

export function ServicesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [partTarget, setPartTarget] = useState<any>(null);
  const [billTarget, setBillTarget] = useState<any>(null);
  const [partForm, setPartForm] = useState({ partId: '', qty: '1', notes: '' });
  const [billForm, setBillForm] = useState({ labourCharge: '0', partsCharge: '0', discount: '0', taxRate: '18' });
  const [form, setForm] = useState({ customerName: '', phone: '', vehicleModel: '', serialNo: '', complaint: '', technician: '', receivedDate: new Date().toISOString().slice(0, 10), estimate: '0' });

  const { data } = useQuery({ queryKey: ['services'], queryFn: async () => (await api.get('/services')).data });
  const { data: partsData } = useQuery({ queryKey: ['parts'], queryFn: async () => (await api.get('/parts')).data });

  const createMut = useMutation({
    mutationFn: () => api.post('/services', form),
    onSuccess: () => {
      setForm({ customerName: '', phone: '', vehicleModel: '', serialNo: '', complaint: '', technician: '', receivedDate: new Date().toISOString().slice(0, 10), estimate: '0' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['services'] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.patch(`/services/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['services'] }),
  });

  const issuePartMut = useMutation({
    mutationFn: () => api.post(`/services/${partTarget.id}/parts`, { ...partForm, partId: Number(partForm.partId), qty: Number(partForm.qty) }),
    onSuccess: () => {
      setPartTarget(null);
      setPartForm({ partId: '', qty: '1', notes: '' });
      qc.invalidateQueries({ queryKey: ['parts'] });
    },
  });

  const billMut = useMutation({
    mutationFn: () => api.post(`/services/${billTarget.id}/bill`, {
      labourCharge: Number(billForm.labourCharge),
      partsCharge: Number(billForm.partsCharge),
      discount: Number(billForm.discount),
      taxRate: Number(billForm.taxRate),
    }),
    onSuccess: () => {
      setBillTarget(null);
      qc.invalidateQueries({ queryKey: ['services'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service & Job Cards"
        subtitle="Track repairs, issue spare parts, and generate service bills"
        icon={Wrench}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> New Job Card
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="New Service Job Card">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required placeholder="Full name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Vehicle Model</label><input placeholder="e.g. ZAppy" value={form.vehicleModel} onChange={(e) => setForm({ ...form, vehicleModel: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial No</label><input placeholder="Chassis / Serial no." value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Technician</label><input placeholder="Assigned technician" value={form.technician} onChange={(e) => setForm({ ...form, technician: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Received Date *</label><input type="date" required value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Estimate ₹</label><input type="number" placeholder="0" value={form.estimate} onChange={(e) => setForm({ ...form, estimate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Complaint / Issue *</label><input required placeholder="Describe the issue" value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Create Job Card</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!partTarget} onClose={() => setPartTarget(null)} title={`Issue Spare Part · ${partTarget?.jobNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); issuePartMut.mutate(); }} className="grid grid-cols-1 gap-4">
          <select required value={partForm.partId} onChange={(e) => setPartForm({ ...partForm, partId: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="">Select Spare Part *</option>
            {(partsData?.parts || []).map((p: any) => (
              <option key={p.id} value={p.id}>{p.sku} · {p.name} (Stock: {p.stockQty})</option>
            ))}
          </select>
          <input required type="number" min={1} placeholder="Quantity *" value={partForm.qty} onChange={(e) => setPartForm({ ...partForm, qty: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input placeholder="Notes" value={partForm.notes} onChange={(e) => setPartForm({ ...partForm, notes: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPartTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={issuePartMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Issue Part</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!billTarget} onClose={() => setBillTarget(null)} title={`Generate Service Bill · ${billTarget?.jobNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); billMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required type="number" min={0} placeholder="Labour Charge ₹ *" value={billForm.labourCharge} onChange={(e) => setBillForm({ ...billForm, labourCharge: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input type="number" min={0} placeholder="Parts Charge ₹" value={billForm.partsCharge} onChange={(e) => setBillForm({ ...billForm, partsCharge: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input type="number" min={0} placeholder="Discount ₹" value={billForm.discount} onChange={(e) => setBillForm({ ...billForm, discount: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input type="number" min={0} max={100} placeholder="Tax %" value={billForm.taxRate} onChange={(e) => setBillForm({ ...billForm, taxRate: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBillTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={billMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Generate Bill</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Service Register" exportData={{ filename: 'service_jobs.csv', rows: data?.services || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search job no, customer, or serial..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Job No</th><th>Customer</th><th>Vehicle</th><th>Complaint</th><th>Final Bill</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.services || [])
                .filter((s: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(s.jobNo || '').toLowerCase().includes(q) || String(s.customerName || '').toLowerCase().includes(q) || String(s.serialNo || '').toLowerCase().includes(q);
                })
                .map((s: any) => (
                <tr key={s.id} className="hover:bg-slate-800/30 transition">
                  <td className="font-medium text-emerald-400">{s.jobNo}</td>
                  <td className="text-white">{s.customerName}</td>
                  <td className="text-slate-300">{s.vehicleModel || '—'} {s.serialNo ? `(${s.serialNo})` : ''}</td>
                  <td className="text-slate-300">{s.complaint}</td>
                  <td className="font-semibold text-white">{Number(s.finalAmount) > 0 ? `₹${Number(s.finalAmount).toFixed(2)}` : '—'}</td>
                  <td>
                    <select value={s.status} onChange={(e) => updateStatus.mutate({ id: s.id, status: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs">
                      {['RECEIVED', 'INSPECTION', 'WAITING_FOR_PARTS', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED'].map((st) => (
                        <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </td>
                  <td className="flex gap-2">
                    <button onClick={() => setPartTarget(s)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs hover:bg-slate-800">
                      <Package className="h-3 w-3" /> Issue Part
                    </button>
                    {Number(s.finalAmount) === 0 && (
                      <button onClick={() => { setBillTarget(s); setBillForm({ labourCharge: String(s.estimate || 0), partsCharge: '0', discount: '0', taxRate: '18' }); }} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400 hover:bg-emerald-500/20">
                        <Receipt className="h-3 w-3" /> Bill
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {(data?.services || []).length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No service jobs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
