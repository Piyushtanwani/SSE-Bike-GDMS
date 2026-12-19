import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShoppingCart, Plus, IndianRupee } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

export function PurchasesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: '', paymentDate: new Date().toISOString().slice(0, 10), paymentMode: 'Bank Transfer', reference: '' });
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxRate, setTaxRate] = useState('5');
  const [item, setItem] = useState({ model: '', category: 'E-Bike', batteryType: 'Lithium', otherDescription: '', serialNo: '', color: '', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', unitCost: '', sellingPrice: '', warrantyMonths: '24' });

  const { data: purchasesData } = useQuery({ queryKey: ['purchases'], queryFn: async () => (await api.get('/purchases')).data });
  const { data: suppliersData } = useQuery({ queryKey: ['suppliers', ''], queryFn: async () => (await api.get('/suppliers')).data });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/purchases', {
        supplierId: supplierId ? Number(supplierId) : null,
        supplierInvoice,
        purchaseDate,
        taxRate: Number(taxRate || 0),
        items: [{
          ...item,
          batteryType: item.category === 'Batteries' ? item.batteryType : '',
          otherDescription: item.category === 'Others' ? item.otherDescription : '',
          unitCost: Number(item.unitCost),
          sellingPrice: Number(item.sellingPrice || 0),
          warrantyMonths: Number(item.warrantyMonths || 24),
        }],
      }),
    onSuccess: () => {
      setItem({ model: '', category: 'E-Bike', batteryType: 'Lithium', otherDescription: '', serialNo: '', color: '', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', unitCost: '', sellingPrice: '', warrantyMonths: '24' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const payMut = useMutation({
    mutationFn: () => api.post(`/purchases/${payTarget.id}/payments`, { ...payForm, amount: Number(payForm.amount) }),
    onSuccess: () => {
      setPayTarget(null);
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases & Stock Inward"
        subtitle="Record supplier bills and receive serialized vehicles into inventory"
        icon={ShoppingCart}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Record Purchase
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Record New Purchase">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier</label><select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="">Select Supplier</option>{(suppliersData?.suppliers || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier Invoice No</label><input placeholder="Invoice number" value={supplierInvoice} onChange={(e) => setSupplierInvoice(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Date *</label><input type="date" required value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Tax %</label><input type="number" placeholder="5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category *</label><select value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="E-Bike">E-Bike</option><option value="Batteries">Batteries</option><option value="Charger">Charger</option><option value="Accessories">Accessories</option><option value="Others">Others</option></select></div>
          {item.category === 'Batteries' && (
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery Type *</label><select value={item.batteryType} onChange={(e) => setItem({ ...item, batteryType: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="Lithium">Lithium</option><option value="Lead Acid">Lead Acid</option></select></div>
          )}
          {item.category === 'Others' && (
            <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description *</label><input required placeholder="Describe the item" value={item.otherDescription} onChange={(e) => setItem({ ...item, otherDescription: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          )}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Model / Name *</label><input required placeholder="e.g. ZAppy" value={item.model} onChange={(e) => setItem({ ...item, model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Serial / Chassis No *</label><input required placeholder="Unique serial number" value={item.serialNo} onChange={(e) => setItem({ ...item, serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={item.color} onChange={(e) => setItem({ ...item, color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          {item.category === 'E-Bike' && (
            <>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input placeholder="Motor number" value={item.motorNo} onChange={(e) => setItem({ ...item, motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery No.</label><input placeholder="Battery number" value={item.batteryNo} onChange={(e) => setItem({ ...item, batteryNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input placeholder="Controller number" value={item.controllerNo} onChange={(e) => setItem({ ...item, controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input placeholder="Charger number" value={item.chargerNo} onChange={(e) => setItem({ ...item, chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            </>
          )}
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Unit Cost ₹ *</label><input required type="number" placeholder="0" value={item.unitCost} onChange={(e) => setItem({ ...item, unitCost: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" placeholder="0" value={item.sellingPrice} onChange={(e) => setItem({ ...item, sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={item.warrantyMonths} onChange={(e) => setItem({ ...item, warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {createMut.isPending ? 'Saving...' : 'Save Purchase'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`Record Supplier Payment · ${payTarget?.purchaseNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); payMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required type="number" step="0.01" placeholder="Amount ₹ *" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          <input required type="date" value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          <select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            <option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Card</option>
          </select>
          <input placeholder="Reference / UTR" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={payMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {payMut.isPending ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Purchase Register" exportData={{ filename: 'purchases.csv', rows: purchasesData?.purchases || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search purchase no, supplier, or status..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Purchase No</th><th className="py-3">Date</th><th className="py-3">Supplier</th><th className="py-3">Total</th><th className="py-3">Paid</th><th className="py-3">Status</th><th className="py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(purchasesData?.purchases || [])
                .filter((p: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(p.purchaseNo || '').toLowerCase().includes(q) || String(p.supplier?.name || '').toLowerCase().includes(q) || String(p.paymentStatus || '').toLowerCase().includes(q);
                })
                .map((p: any) => {
                const balance = Math.max(0, Number(p.total) - Number(p.paidAmount));
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 font-medium text-emerald-400">{p.purchaseNo}</td>
                    <td className="py-3 text-slate-300">{String(p.purchaseDate).slice(0, 10)}</td>
                    <td className="py-3 text-white">{p.supplier?.name || '—'}</td>
                    <td className="py-3 font-semibold text-white">₹{Number(p.total).toFixed(2)}</td>
                    <td className="py-3 text-slate-300">₹{Number(p.paidAmount).toFixed(2)}</td>
                    <td className="py-3"><StatusBadge status={p.paymentStatus} /></td>
                    <td className="py-3">
                      {p.paymentStatus !== 'PAID' && (
                        <button
                          onClick={() => {
                            setPayTarget(p);
                            setPayForm({ amount: balance.toFixed(2), paymentDate: new Date().toISOString().slice(0, 10), paymentMode: 'Bank Transfer', reference: '' });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20 transition"
                        >
                          <IndianRupee className="h-3 w-3" /> Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {(purchasesData?.purchases || []).length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No purchases recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
