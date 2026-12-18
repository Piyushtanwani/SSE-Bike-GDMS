import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

export function ReturnsPage() {
  const qc = useQueryClient();
  const [salesOpen, setSalesOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [salesForm, setSalesForm] = useState({ invoiceId: '', productId: '', returnDate: new Date().toISOString().slice(0, 10), reason: '' });
  const [purchaseForm, setPurchaseForm] = useState({ purchaseId: '', productId: '', returnDate: new Date().toISOString().slice(0, 10), reason: '' });

  const { data: returnsData } = useQuery({ queryKey: ['returns'], queryFn: async () => (await api.get('/returns')).data });
  const { data: invData } = useQuery({ queryKey: ['invoices'], queryFn: async () => (await api.get('/invoices')).data });
  const { data: purData } = useQuery({ queryKey: ['purchases'], queryFn: async () => (await api.get('/purchases')).data });

  const selectedInv = (invData?.invoices || []).find((i: any) => i.id === Number(salesForm.invoiceId));
  const selectedPur = (purData?.purchases || []).find((p: any) => p.id === Number(purchaseForm.purchaseId));

  const salesMut = useMutation({
    mutationFn: () => api.post('/returns/sales', { ...salesForm, invoiceId: Number(salesForm.invoiceId), productId: Number(salesForm.productId) }),
    onSuccess: () => {
      setSalesForm({ invoiceId: '', productId: '', returnDate: new Date().toISOString().slice(0, 10), reason: '' });
      setSalesOpen(false);
      qc.invalidateQueries({ queryKey: ['returns'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const purchaseMut = useMutation({
    mutationFn: () => api.post('/returns/purchases', { ...purchaseForm, purchaseId: Number(purchaseForm.purchaseId), productId: Number(purchaseForm.productId) }),
    onSuccess: () => {
      setPurchaseForm({ purchaseId: '', productId: '', returnDate: new Date().toISOString().slice(0, 10), reason: '' });
      setPurchaseOpen(false);
      qc.invalidateQueries({ queryKey: ['returns'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Purchase Returns"
        subtitle="Process customer vehicle returns and supplier stock returns"
        icon={RotateCcw}
        actions={
          <div className="flex gap-2">
            <button onClick={() => setSalesOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
              <Plus className="h-4 w-4" /> Sales Return
            </button>
            <button onClick={() => setPurchaseOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition">
              <Plus className="h-4 w-4" /> Purchase Return
            </button>
          </div>
        }
      />

      <Modal open={salesOpen} onClose={() => setSalesOpen(false)} title="Create Sales Return">
        <form onSubmit={(e) => { e.preventDefault(); salesMut.mutate(); }} className="grid grid-cols-1 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Original Invoice *</label><select required value={salesForm.invoiceId} onChange={(e) => setSalesForm({ ...salesForm, invoiceId: e.target.value, productId: '' })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Select Original Invoice *</option>{(invData?.invoices || []).map((i: any) => <option key={i.id} value={i.id}>{i.invoiceNo} · {i.customerName}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Vehicle from Invoice *</label><select required value={salesForm.productId} onChange={(e) => setSalesForm({ ...salesForm, productId: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Select Vehicle from Invoice *</option>{(selectedInv?.items || []).map((it: any) => <option key={it.id} value={it.productId}>{it.description} · {it.serialNo}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Return Date *</label><input type="date" required value={salesForm.returnDate} onChange={(e) => setSalesForm({ ...salesForm, returnDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Return Reason *</label><input required placeholder="Reason for return" value={salesForm.reason} onChange={(e) => setSalesForm({ ...salesForm, reason: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSalesOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={salesMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Process Sales Return</button>
          </div>
        </form>
      </Modal>

      <Modal open={purchaseOpen} onClose={() => setPurchaseOpen(false)} title="Create Purchase Return">
        <form onSubmit={(e) => { e.preventDefault(); purchaseMut.mutate(); }} className="grid grid-cols-1 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Original Purchase *</label><select required value={purchaseForm.purchaseId} onChange={(e) => setPurchaseForm({ ...purchaseForm, purchaseId: e.target.value, productId: '' })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Select Original Purchase *</option>{(purData?.purchases || []).map((p: any) => <option key={p.id} value={p.id}>{p.purchaseNo} · {p.supplier?.name || 'Supplier'}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Vehicle from Purchase *</label><select required value={purchaseForm.productId} onChange={(e) => setPurchaseForm({ ...purchaseForm, productId: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Select Vehicle from Purchase *</option>{(selectedPur?.items || []).map((it: any) => <option key={it.id} value={it.productId}>{it.model} · {it.serialNo}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Return Date *</label><input type="date" required value={purchaseForm.returnDate} onChange={(e) => setPurchaseForm({ ...purchaseForm, returnDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Return Reason *</label><input required placeholder="Reason for return" value={purchaseForm.reason} onChange={(e) => setPurchaseForm({ ...purchaseForm, reason: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPurchaseOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={purchaseMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Process Purchase Return</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Return History" exportData={{ filename: 'returns.csv', rows: returnsData?.returns || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search reference, vehicle, or serial..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Date</th><th>Type</th><th>Reference</th><th>Vehicle</th><th>Serial No</th><th>Reason</th><th>Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(returnsData?.returns || [])
                .filter((r: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(r.reference || '').toLowerCase().includes(q) || String(r.product?.model || '').toLowerCase().includes(q) || String(r.product?.serialNo || '').toLowerCase().includes(q);
                })
                .map((r: any) => (
                <tr key={r.id} className="hover:bg-slate-800/30 transition">
                  <td className="text-slate-300">{String(r.returnDate).slice(0, 10)}</td>
                  <td className="font-medium text-white">{r.returnType.replace(/_/g, ' ')}</td>
                  <td className="text-emerald-400">{r.reference || '—'}</td>
                  <td className="text-white">{r.product?.model || '—'}</td>
                  <td className="font-mono text-xs text-slate-300">{r.product?.serialNo || '—'}</td>
                  <td className="text-slate-300">{r.reason || '—'}</td>
                  <td><StatusBadge status={r.product?.status || 'RETURNED'} /></td>
                </tr>
              ))}
              {(returnsData?.returns || []).length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No returns recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
