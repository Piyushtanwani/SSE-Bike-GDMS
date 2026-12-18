import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Receipt, Plus, Printer, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

function numberToWordsINR(num: number): string {
  const n = Math.round(num);
  if (n === 0) return 'Zero Rupees Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Forty', 'Eighty', 'Ninety'];
  const twoDigits = (x: number) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`);
  const threeDigits = (x: number) => (x >= 100 ? `${a[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + twoDigits(x % 100) : ''}` : twoDigits(x));
  let rem = n;
  const parts: string[] = [];
  if (rem >= 10000000) { parts.push(`${twoDigits(Math.floor(rem / 10000000))} Crore`); rem %= 10000000; }
  if (rem >= 100000) { parts.push(`${twoDigits(Math.floor(rem / 100000))} Lakh`); rem %= 100000; }
  if (rem >= 1000) { parts.push(`${twoDigits(Math.floor(rem / 1000))} Thousand`); rem %= 1000; }
  if (rem > 0) parts.push(threeDigits(rem));
  return `${parts.join(' ').trim()} Rupees Only`;
}

export function InvoicesPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'OWNER' || user?.role === 'MANAGER';
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({ invoiceNo: '', invoiceDate: '', customerName: '', phone: '', address: '', customerGstin: '', placeOfSupply: '', paymentMode: 'Cash', paymentStatus: 'PAID' });
  const [viewInv, setViewInv] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [invoiceType, setInvoiceType] = useState<'GST' | 'NON_GST'>('GST');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('Gujarat');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [bankName, setBankName] = useState('');
  const [markPaid, setMarkPaid] = useState(true);
  const [lines, setLines] = useState([{ productId: '', unitPrice: '', taxRate: '5', hsn: '871160', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', color: '' }]);

  const { data: invData } = useQuery({ queryKey: ['invoices'], queryFn: async () => (await api.get('/invoices')).data });
  const { data: custData } = useQuery({ queryKey: ['customers', ''], queryFn: async () => (await api.get('/customers')).data });
  const { data: stockData } = useQuery({ queryKey: ['products', 'IN_STOCK', ''], queryFn: async () => (await api.get('/products', { params: { status: 'IN_STOCK' } })).data });

  const createMut = useMutation({
    mutationFn: () => {
      const meta = {
        paymentMode,
        chequeNo,
        chequeDate,
        bankName,
        vehicleDetails: lines.filter((l) => l.productId).map((l) => ({
          productId: Number(l.productId),
          motorNo: l.motorNo,
          batteryNo: l.batteryNo,
          controllerNo: l.controllerNo,
          chargerNo: l.chargerNo,
          color: l.color,
        })),
      };
      return api.post('/invoices', {
        invoiceType,
        invoiceDate,
        customerId: customerId ? Number(customerId) : null,
        customerName: customerId ? null : customerName,
        phone: customerId ? null : phone,
        address: customerId ? null : address,
        customerGstin: customerId ? null : customerGstin,
        placeOfSupply,
        paymentMode,
        markPaid,
        notes: JSON.stringify(meta),
        items: lines.filter((l) => l.productId).map((l) => ({
          productId: Number(l.productId),
          unitPrice: Number(l.unitPrice || 0),
          taxRate: Number(l.taxRate || 0),
          hsn: l.hsn,
        })),
      });
    },
    onSuccess: () => {
      setLines([{ productId: '', unitPrice: '', taxRate: '5', hsn: '871160', motorNo: '', batteryNo: '', controllerNo: '', chargerNo: '', color: '' }]);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/invoices/${editTarget.id}`, editForm),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  const parseMeta = (notes: string | null) => {
    if (!notes) return null;
    try { return JSON.parse(notes); } catch { return null; }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & GST Billing"
        subtitle="Generate GST/Non-GST invoices with automatic stock deduction & warranty registration"
        icon={Receipt}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Create Invoice
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Create New Tax Invoice">
        {createMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(createMut.error as any)?.response?.data?.error || 'Failed to generate invoice'}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Invoice Type *</label><select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value as any)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="GST">GST Tax Invoice</option><option value="NON_GST">Non-GST Invoice</option></select></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Invoice Date *</label><input type="date" required value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer</label><select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Walk-in / New Customer</option>{(custData?.customers || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Place of Supply</label><input placeholder="e.g. Gujarat" value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
            {!customerId && (
              <>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required placeholder="Full name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">Mobile No.</label><input placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer GSTIN</label><input placeholder="15-digit GSTIN" value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">Address</label><input placeholder="Full address" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
              </>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            {lines.map((line, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-slate-800 bg-slate-950/50 space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  <select
                    required
                    value={line.productId}
                    onChange={(e) => {
                      const prod = (stockData?.products || []).find((p: any) => p.id === Number(e.target.value));
                      const pMeta = prod?.notes ? (() => { try { return JSON.parse(prod.notes); } catch { return {}; } })() : {};
                      const next = [...lines];
                      next[idx] = {
                        ...next[idx],
                        productId: e.target.value,
                        unitPrice: prod ? String(prod.sellingPrice) : '',
                        color: prod?.color || '',
                        motorNo: pMeta.motorNo || '',
                        batteryNo: pMeta.batteryNo || '',
                        controllerNo: pMeta.controllerNo || '',
                        chargerNo: pMeta.chargerNo || '',
                      };
                      setLines(next);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm md:col-span-2"
                  >
                    <option value="">Select In-Stock Vehicle *</option>
                    {(stockData?.products || []).map((p: any) => (
                      <option key={p.id} value={p.id}>{p.model} · {p.serialNo} · ₹{Number(p.sellingPrice).toFixed(2)}</option>
                    ))}
                  </select>
                  <input required type="number" placeholder="Rate ₹" value={line.unitPrice} onChange={(e) => { const next = [...lines]; next[idx].unitPrice = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                  <input type="number" placeholder="Tax %" value={line.taxRate} onChange={(e) => { const next = [...lines]; next[idx].taxRate = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                  <input placeholder="Motor No." value={line.motorNo} onChange={(e) => { const next = [...lines]; next[idx].motorNo = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                  <input placeholder="Battery No." value={line.batteryNo} onChange={(e) => { const next = [...lines]; next[idx].batteryNo = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                  <input placeholder="Controller No." value={line.controllerNo} onChange={(e) => { const next = [...lines]; next[idx].controllerNo = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                  <input placeholder="Charger No." value={line.chargerNo} onChange={(e) => { const next = [...lines]; next[idx].chargerNo = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                  <input placeholder="Colour" value={line.color} onChange={(e) => { const next = [...lines]; next[idx].color = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <div><label className="block text-[11px] text-slate-400 mb-1">Payment Mode</label><select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option>Cash</option><option>UPI</option><option>Cheque</option><option>Bank Transfer</option><option>Card</option></select></div>
                  <div><label className="block text-[11px] text-slate-400 mb-1">Cheque / Ref No.</label><input placeholder="Ref / Cheque no." value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-[11px] text-slate-400 mb-1">Cheque Date</label><input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-[11px] text-slate-400 mb-1">Bank Name</label><input placeholder="Bank name" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} /> Mark as Paid
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
              <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
                {createMut.isPending ? 'Generating...' : 'Generate Invoice'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Invoice · ${editTarget?.invoiceNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Invoice No *</label><input required value={editForm.invoiceNo} onChange={(e) => setEditForm({ ...editForm, invoiceNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Invoice Date *</label><input required type="date" value={editForm.invoiceDate} onChange={(e) => setEditForm({ ...editForm, invoiceDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer Name *</label><input required value={editForm.customerName} onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Customer GSTIN</label><input value={editForm.customerGstin} onChange={(e) => setEditForm({ ...editForm, customerGstin: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Place of Supply</label><input value={editForm.placeOfSupply} onChange={(e) => setEditForm({ ...editForm, placeOfSupply: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Mode</label><select value={editForm.paymentMode} onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option>Cash</option><option>UPI</option><option>Cheque</option><option>Bank Transfer</option><option>Card</option></select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Status</label><select value={editForm.paymentStatus} onChange={(e) => setEditForm({ ...editForm, paymentStatus: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="PAID">PAID</option><option value="PART_PAID">PART PAID</option><option value="UNPAID">UNPAID</option></select></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Address</label><input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!viewInv} onClose={() => setViewInv(null)} title={`Tax Invoice · ${viewInv?.invoiceNo || ''}`}>
        {viewInv && (() => {
          const meta = parseMeta(viewInv.notes);
          return (
            <div className="space-y-4">
              <div id="printable-invoice" className="bg-white text-slate-900 p-6 rounded-lg border-2 border-emerald-700 text-xs">
                <div className="flex justify-between items-start border-b-2 border-emerald-700 pb-3">
                  <div>
                    <span className="inline-block bg-emerald-700 text-white px-2.5 py-0.5 font-bold rounded text-xs">
                      {viewInv.invoiceType === 'GST' ? 'TAX INVOICE' : 'RETAIL INVOICE'}
                    </span>
                    <div className="mt-1.5 font-semibold text-slate-700">M.: 7041414111 / 7041414171</div>
                  </div>
                  <div className="text-center">
                    <h2 className="text-2xl font-black text-emerald-800 tracking-tight">S.S. E-BIKE</h2>
                    <div className="text-[11px] font-semibold text-slate-600">Ride Smart. Ride Electric.</div>
                    <div className="text-[10px] text-slate-600 mt-1">
                      Shop 08, Satva Arcade, SLM Rd, Opp. Dhanpleshwar Soc, Vatva, Ahmedabad - 382445
                    </div>
                  </div>
                  <div className="text-right font-semibold text-emerald-800">EV</div>
                </div>

                <div className="grid grid-cols-3 gap-4 py-3 border-b border-emerald-600">
                  <div className="col-span-2 space-y-1">
                    <div><strong>Name :</strong> {viewInv.customerName}</div>
                    <div><strong>Add. :</strong> {viewInv.address || '—'}</div>
                    <div><strong>Mob. :</strong> {viewInv.phone || '—'} &nbsp;&nbsp; <strong>GST :</strong> {viewInv.customerGstin || '—'}</div>
                  </div>
                  <div className="space-y-1 border-l border-emerald-600 pl-3">
                    <div><strong>Bill No. :</strong> {viewInv.invoiceNo}</div>
                    <div><strong>Date :</strong> {String(viewInv.invoiceDate).slice(0, 10)}</div>
                    <div><strong>Place of Supply :</strong> {viewInv.placeOfSupply || 'Gujarat'}</div>
                  </div>
                </div>

                <table className="w-full !min-w-0 border-collapse border border-emerald-600 my-3">
                  <thead>
                    <tr className="bg-emerald-50 text-emerald-900 border-b border-emerald-600">
                      <th className="py-1.5 px-2 border-r border-emerald-600">DESCRIPTION</th>
                      <th className="py-1.5 px-2 border-r border-emerald-600">HSN</th>
                      <th className="py-1.5 px-2 border-r border-emerald-600 text-right">RATE</th>
                      <th className="py-1.5 px-2 text-right">NET AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewInv.items || []).map((it: any, idx: number) => {
                      const vd = meta?.vehicleDetails?.[idx] || {};
                      return (
                        <tr key={it.id} className="border-b border-emerald-200 align-top">
                          <td className="py-2 px-2 border-r border-emerald-600 space-y-0.5">
                            <div><strong>Model :</strong> {it.description}</div>
                            <div><strong>Chassis No. :</strong> {it.serialNo || '—'}</div>
                            <div><strong>Motor No. :</strong> {vd.motorNo || '—'}</div>
                            <div><strong>Battery No. :</strong> {vd.batteryNo || '—'}</div>
                            <div><strong>Controller No. :</strong> {vd.controllerNo || '—'}</div>
                            <div><strong>Charger No. :</strong> {vd.chargerNo || '—'}</div>
                            <div><strong>Colour :</strong> {vd.color || '—'}</div>
                          </td>
                          <td className="py-2 px-2 border-r border-emerald-600">{it.hsn || '871160'}</td>
                          <td className="py-2 px-2 border-r border-emerald-600 text-right">₹{Number(it.unitPrice).toFixed(2)}</td>
                          <td className="py-2 px-2 text-right font-semibold">₹{Number(it.lineTotal).toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="grid grid-cols-3 border border-emerald-600">
                  <div className="col-span-2 p-2.5 border-r border-emerald-600 space-y-1">
                    <div><strong>Mode of Payment :</strong> {meta?.paymentMode || viewInv.paymentMode || 'Cash'}</div>
                    <div><strong>Cheque / Ref No. :</strong> {meta?.chequeNo || '—'} &nbsp;&nbsp; <strong>Date :</strong> {meta?.chequeDate || '—'}</div>
                    <div><strong>Bank :</strong> {meta?.bankName || '—'}</div>
                    <div className="pt-1 font-bold text-emerald-900">GSTIN No. : 24PQSPS6112L1ZX</div>
                  </div>
                  <div className="divide-y divide-emerald-600">
                    <div className="flex justify-between px-2 py-1 bg-emerald-700 text-white font-bold"><span>TOTAL</span><span>₹{Number(viewInv.subtotal).toFixed(2)}</span></div>
                    <div className="flex justify-between px-2 py-1"><span>SGST</span><span>₹{Number(viewInv.sgst).toFixed(2)}</span></div>
                    <div className="flex justify-between px-2 py-1"><span>CGST</span><span>₹{Number(viewInv.cgst).toFixed(2)}</span></div>
                    <div className="flex justify-between px-2 py-1"><span>IGST</span><span>₹{Number(viewInv.igst).toFixed(2)}</span></div>
                    <div className="flex justify-between px-2 py-1 bg-emerald-800 text-white font-bold"><span>G. TOTAL</span><span>₹{Number(viewInv.total).toFixed(2)}</span></div>
                  </div>
                </div>

                <div className="border-x border-b border-emerald-600 px-2.5 py-1.5 font-semibold">
                  RUPEES IN WORDS : {numberToWordsINR(Number(viewInv.total))}
                </div>

                <div className="mt-3 flex justify-between items-end text-[10px] text-slate-700">
                  <div className="space-y-0.5">
                    <div className="font-bold">Terms & Conditions :</div>
                    <div>1. Insurance, Accessories & Other charges are extra.</div>
                    <div>2. Sold Goods shall not be taken back.</div>
                    <div>3. All disputes are subject to jurisdiction of Ahmedabad.</div>
                    <div>4. Motor - 1yr, Charger - 1yr, Controller - 1yr, Battery - 1yr Warranty.</div>
                    <div>5. Wearing a helmet is mandatory. · 6. Do not alter vehicle speed. · 7. NON RTO vehicle.</div>
                    <div>8. If the vehicle is under warranty, you must bring the bill.</div>
                    <div className="font-semibold pt-0.5">નોંધ : એકવાર ગાડી ખરીદ્યા પછી પરત લેવામાં આવશે નહીં.</div>
                  </div>
                  <div className="text-right shrink-0 pl-4">
                    <div className="font-bold text-emerald-900">For, S.S. E-BIKE</div>
                    <div className="mt-8 border-t border-slate-500 pt-1 px-3 font-semibold">Authorised Sign.</div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 no-print">
                <button type="button" onClick={() => setViewInv(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Close</button>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('printable-invoice');
                    if (!el) return;
                    const win = window.open('', '_blank', 'width=900,height=1000');
                    if (!win) { window.print(); return; }
                    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((n) => n.outerHTML).join('\n');
                    win.document.write(`<!doctype html><html><head><title>Tax Invoice - ${viewInv.invoiceNo}</title>${styles}<style>@page{size:A4;margin:10mm;}body{background:#fff!important;color:#000!important;margin:0;padding:12px;}</style></head><body>${el.outerHTML}</body></html>`);
                    win.document.close();
                    win.focus();
                    setTimeout(() => { win.print(); }, 300);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <Printer className="h-4 w-4" /> Print / Save PDF
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <SectionCard title="Invoice Register" exportData={{ filename: 'invoices.csv', rows: invData?.invoices || [] }}>
        <div className="flex flex-wrap gap-3 items-start">
          <SearchBar value={search} onChange={setSearch} placeholder="Search invoice no or customer..." />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            <option value="">All Types</option>
            <option value="GST">GST Only</option>
            <option value="NON_GST">Non-GST Only</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Invoice No</th><th>Date</th><th>Customer</th><th>Type</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(invData?.invoices || [])
                .filter((inv: any) => {
                  if (typeFilter && inv.invoiceType !== typeFilter) return false;
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  if (q === 'gst') return inv.invoiceType === 'GST';
                  return (
                    String(inv.invoiceNo || '').toLowerCase().includes(q) ||
                    String(inv.customerName || '').toLowerCase().includes(q) ||
                    String(inv.paymentStatus || '').toLowerCase().includes(q)
                  );
                })
                .map((inv: any) => (
                <tr key={inv.id} className="hover:bg-slate-800/30 transition">
                  <td className="font-medium text-emerald-400">{inv.invoiceNo}</td>
                  <td className="text-slate-300">{String(inv.invoiceDate).slice(0, 10)}</td>
                  <td className="text-white">{inv.customerName}</td>
                  <td className="text-slate-300">{inv.invoiceType}</td>
                  <td className="font-semibold text-white">₹{Number(inv.total).toFixed(2)}</td>
                  <td className="text-slate-300">₹{Number(inv.paidAmount).toFixed(2)}</td>
                  <td><StatusBadge status={inv.paymentStatus} /></td>
                  <td className="flex gap-2">
                    <button onClick={() => setViewInv(inv)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-emerald-400 transition">
                      <Printer className="h-3 w-3" /> View / Print
                    </button>
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditTarget(inv);
                          setEditForm({
                            invoiceNo: inv.invoiceNo || '',
                            invoiceDate: String(inv.invoiceDate).slice(0, 10),
                            customerName: inv.customerName || '',
                            phone: inv.phone || '',
                            address: inv.address || '',
                            customerGstin: inv.customerGstin || '',
                            placeOfSupply: inv.placeOfSupply || 'Gujarat',
                            paymentMode: inv.paymentMode || 'Cash',
                            paymentStatus: inv.paymentStatus || 'PAID',
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-emerald-400 transition"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {(invData?.invoices || []).length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-slate-500">No invoices yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
