import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Receipt, Plus, Printer, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

function formatINR(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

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
  const [editForm, setEditForm] = useState<{
    invoiceNo: string;
    invoiceDate: string;
    customerName: string;
    phone: string;
    address: string;
    customerGstin: string;
    placeOfSupply: string;
    paymentMode: string;
    paymentStatus: string;
    vehicleDetails: Array<{
      itemType: string;
      category: string;
      productId: number | null;
      label: string;
      motorNo: string;
      controllerNo: string;
      chargerNo: string;
      color: string;
      batteryCount: string;
      batteryNos: string[];
    }>;
  }>({ invoiceNo: '', invoiceDate: '', customerName: '', phone: '', address: '', customerGstin: '', placeOfSupply: '', paymentMode: 'Cash', paymentStatus: 'PAID', vehicleDetails: [] });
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
  const getDefaultHsn = (category?: string, batteryType?: string, description?: string) => {
    const desc = String(description || '').toLowerCase();
    const bt = String(batteryType || '').toLowerCase();
    if (category === 'E-Bike') return '87116020';
    if (category === 'Batteries' && (bt === 'lead acid' || desc.includes('lead acid') || (!bt && !desc.includes('lithium')))) return '85072000';
    if (category === 'Charger') return '85044030';
    return '';
  };

  const emptyLine = {
    itemType: 'VEHICLE' as 'VEHICLE' | 'PART',
    productId: '',
    partId: '',
    category: 'E-Bike',
    qty: '1',
    serialNo: '',
    unitPrice: '',
    taxRate: '5',
    hsn: '87116020',
    motorNo: '',
    batteryNo: '',
    batteryCount: '1',
    batteryNos: [''] as string[],
    controllerNo: '',
    chargerNo: '',
    color: '',
  };
  const [lines, setLines] = useState([emptyLine]);

  const setLineBatteryCount = (idx: number, rawCount: string) => {
    const next = [...lines];
    const line = next[idx];
    const parsed = rawCount === '' ? 0 : Math.min(20, Math.max(0, Number(rawCount) || 0));
    const current = Array.isArray(line.batteryNos) ? [...line.batteryNos] : [];
    const resized = Array.from({ length: parsed }, (_, i) => current[i] || '');
    next[idx] = {
      ...line,
      batteryCount: rawCount === '' ? '' : String(parsed),
      batteryNos: resized,
      batteryNo: resized.map((s) => s.trim()).filter(Boolean).join(', '),
    };
    setLines(next);
  };

  const setLineBatteryNo = (idx: number, bIdx: number, val: string) => {
    const next = [...lines];
    const line = next[idx];
    const updated = [...(line.batteryNos || [])];
    updated[bIdx] = val;
    next[idx] = {
      ...line,
      batteryNos: updated,
      batteryNo: updated.map((s) => s.trim()).filter(Boolean).join(', '),
    };
    setLines(next);
  };

  const { data: invData } = useQuery({ queryKey: ['invoices'], queryFn: async () => (await api.get('/invoices')).data });
  const { data: custData } = useQuery({ queryKey: ['customers', ''], queryFn: async () => (await api.get('/customers')).data });
  const { data: stockData } = useQuery({ queryKey: ['products', 'IN_STOCK', ''], queryFn: async () => (await api.get('/products', { params: { status: 'IN_STOCK' } })).data });
  const { data: partsData } = useQuery({ queryKey: ['parts'], queryFn: async () => (await api.get('/parts')).data });

  const createMut = useMutation({
    mutationFn: () => {
      const validLines = lines.filter((l) => (l.itemType === 'PART' ? l.partId : l.productId));
      const meta = {
        paymentMode,
        chequeNo,
        chequeDate,
        bankName,
        vehicleDetails: validLines.map((l) => {
          const cleanBatteryNos = (l.batteryNos || []).map((s) => s.trim()).filter(Boolean);
          const joinedBatteryNo = cleanBatteryNos.length > 0 ? cleanBatteryNos.join(', ') : (l.batteryNo || '').trim();
          return {
            itemType: l.itemType,
            category: l.category || 'E-Bike',
            productId: l.itemType === 'VEHICLE' ? Number(l.productId) : null,
            motorNo: l.category === 'E-Bike' ? l.motorNo : '',
            batteryNo: l.category === 'E-Bike' ? joinedBatteryNo : '',
            batteryNos: l.category === 'E-Bike' ? cleanBatteryNos : [],
            controllerNo: l.category === 'E-Bike' ? l.controllerNo : '',
            chargerNo: l.category === 'E-Bike' ? l.chargerNo : '',
            color: l.color,
          };
        }),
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
        items: validLines.map((l) =>
          l.itemType === 'PART'
            ? {
              itemType: 'PART',
              partId: Number(l.partId),
              qty: Number(l.qty || 1),
              serialNo: l.serialNo || null,
              unitPrice: Number(l.unitPrice || 0),
              taxRate: Number(l.taxRate || 0),
              hsn: l.hsn,
            }
            : {
              itemType: 'VEHICLE',
              productId: Number(l.productId),
              qty: 1,
              unitPrice: Number(l.unitPrice || 0),
              taxRate: Number(l.taxRate || 0),
              hsn: l.hsn,
            }
        ),
      });
    },
    onSuccess: () => {
      setLines([emptyLine]);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['parts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => {
      const existingMeta = parseMeta(editTarget?.notes) || {};
      const nextMeta = {
        ...existingMeta,
        paymentMode: editForm.paymentMode,
        vehicleDetails: editForm.vehicleDetails.map((vd) => {
          const cleanBats = (vd.batteryNos || []).map((b) => b.trim()).filter(Boolean);
          return {
            itemType: vd.itemType,
            category: vd.category,
            productId: vd.productId,
            motorNo: vd.motorNo,
            batteryNo: cleanBats.join(', '),
            batteryNos: cleanBats,
            controllerNo: vd.controllerNo,
            chargerNo: vd.chargerNo,
            color: vd.color,
          };
        }),
      };
      return api.patch(`/invoices/${editTarget.id}`, {
        invoiceNo: editForm.invoiceNo,
        invoiceDate: editForm.invoiceDate,
        customerName: editForm.customerName,
        phone: editForm.phone,
        address: editForm.address,
        customerGstin: editForm.customerGstin,
        placeOfSupply: editForm.placeOfSupply,
        paymentMode: editForm.paymentMode,
        paymentStatus: editForm.paymentStatus,
        notes: JSON.stringify(nextMeta),
      });
    },
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['warranties'] });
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
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-medium text-slate-400">Item Type:</label>
                    <select
                      value={line.itemType}
                      onChange={(e) => {
                        const next = [...lines];
                        const t = e.target.value as 'VEHICLE' | 'PART';
                        next[idx] = { ...emptyLine, itemType: t, taxRate: t === 'PART' ? '18' : '5', hsn: t === 'PART' ? '' : '87116020' };
                        setLines(next);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs"
                    >
                      <option value="VEHICLE">Vehicle / Serialized Item</option>
                      <option value="PART">Spare Part (Battery / Charger / Accessory)</option>
                    </select>
                  </div>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="text-xs text-rose-400 hover:underline">Remove</button>
                  )}
                </div>

                {line.itemType === 'PART' ? (
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                    <select
                      required
                      value={line.partId}
                      onChange={(e) => {
                        const part = (partsData?.parts || []).find((p: any) => p.id === Number(e.target.value));
                        const next = [...lines];
                        next[idx] = {
                          ...next[idx],
                          partId: e.target.value,
                          unitPrice: part ? String(part.sellingPrice) : '',
                          taxRate: part ? String(part.gstRate ?? 18) : '18',
                        };
                        setLines(next);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm md:col-span-2"
                    >
                      <option value="">Select Spare Part *</option>
                      {(partsData?.parts || []).map((p: any) => (
                        <option key={p.id} value={p.id}>{p.sku} · {p.name} (Stock: {p.stockQty}) · {formatINR(p.sellingPrice)}</option>
                      ))}
                    </select>
                    <input required type="number" min={1} placeholder="Qty" value={line.qty} onChange={(e) => { const next = [...lines]; next[idx].qty = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                    <input required type="number" placeholder="Rate ₹" value={line.unitPrice} onChange={(e) => { const next = [...lines]; next[idx].unitPrice = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                    <input type="number" placeholder="Tax %" value={line.taxRate} onChange={(e) => { const next = [...lines]; next[idx].taxRate = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                    <input placeholder="HSN (optional)" value={line.hsn} onChange={(e) => { const next = [...lines]; next[idx].hsn = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs md:col-span-2" />
                    <input placeholder="Serial / Batch No. (optional)" value={line.serialNo} onChange={(e) => { const next = [...lines]; next[idx].serialNo = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs md:col-span-3" />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                      <select
                        required
                        value={line.productId}
                        onChange={(e) => {
                          const prod = (stockData?.products || []).find((p: any) => p.id === Number(e.target.value));
                          const pMeta = prod?.notes ? (() => { try { return JSON.parse(prod.notes); } catch { return {}; } })() : {};
                          const prodCat = prod?.category || 'E-Bike';
                          const existingBats: string[] = Array.isArray(pMeta.batteryNos)
                            ? pMeta.batteryNos.map((b: any) => String(b).trim()).filter(Boolean)
                            : pMeta.batteryNo
                              ? String(pMeta.batteryNo).split(',').map((b: string) => b.trim()).filter(Boolean)
                              : [];
                          const initialBatNos = existingBats.length > 0 ? existingBats : [''];
                          const next = [...lines];
                          next[idx] = {
                            ...next[idx],
                            productId: e.target.value,
                            category: prodCat,
                            hsn: getDefaultHsn(prodCat, pMeta.batteryType, prod?.model),
                            unitPrice: prod ? String(prod.sellingPrice) : '',
                            color: prod?.color || '',
                            motorNo: prodCat === 'E-Bike' ? (pMeta.motorNo || '') : '',
                            batteryNo: prodCat === 'E-Bike' ? existingBats.join(', ') : '',
                            batteryCount: prodCat === 'E-Bike' ? String(initialBatNos.length) : '1',
                            batteryNos: prodCat === 'E-Bike' ? initialBatNos : [''],
                            controllerNo: prodCat === 'E-Bike' ? (pMeta.controllerNo || '') : '',
                            chargerNo: prodCat === 'E-Bike' ? (pMeta.chargerNo || '') : '',
                          };
                          setLines(next);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm md:col-span-2"
                      >
                        <option value="">Select In-Stock Item *</option>
                        {(stockData?.products || []).map((p: any) => (
                          <option key={p.id} value={p.id}>[{p.category || 'E-Bike'}] {p.model} · {p.serialNo} · {formatINR(p.sellingPrice)}</option>
                        ))}
                      </select>
                      <input required type="number" placeholder="Rate ₹" value={line.unitPrice} onChange={(e) => { const next = [...lines]; next[idx].unitPrice = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                      <input type="number" placeholder="Tax %" value={line.taxRate} onChange={(e) => { const next = [...lines]; next[idx].taxRate = e.target.value; setLines(next); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
                    </div>
                    {line.category === 'E-Bike' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Motor No.</label>
                            <input placeholder="Motor No." value={line.motorNo} onChange={(e) => { const next = [...lines]; next[idx].motorNo = e.target.value; setLines(next); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">No. of Batteries</label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              placeholder="e.g. 5 or 6"
                              value={line.batteryCount}
                              onChange={(e) => setLineBatteryCount(idx, e.target.value)}
                              className="w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Controller No.</label>
                            <input placeholder="Controller No." value={line.controllerNo} onChange={(e) => { const next = [...lines]; next[idx].controllerNo = e.target.value; setLines(next); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Charger No.</label>
                            <input placeholder="Charger No." value={line.chargerNo} onChange={(e) => { const next = [...lines]; next[idx].chargerNo = e.target.value; setLines(next); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Colour</label>
                            <input placeholder="Colour" value={line.color} onChange={(e) => { const next = [...lines]; next[idx].color = e.target.value; setLines(next); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" />
                          </div>
                        </div>

                        {(line.batteryNos || []).length > 0 && (
                          <div className="rounded-lg border border-emerald-500/20 bg-slate-900/50 p-2.5 space-y-1.5">
                            <div className="text-[10px] font-semibold text-emerald-400">
                              Battery Serial Numbers ({line.batteryNos.length})
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {line.batteryNos.map((bNo, bIdx) => (
                                <div key={bIdx}>
                                  <label className="block text-[10px] text-slate-400 mb-0.5">Battery {bIdx + 1} Serial No.</label>
                                  <input
                                    placeholder={`Enter Battery #${bIdx + 1} ID`}
                                    value={bNo}
                                    onChange={(e) => setLineBatteryNo(idx, bIdx, e.target.value)}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLines([...lines, { ...emptyLine, itemType: 'PART', taxRate: '18', hsn: '' }])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add Another Item / Spare Part
            </button>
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
          {editForm.vehicleDetails.filter((vd) => vd.category === 'E-Bike').length > 0 && (
            <div className="md:col-span-2 space-y-3 pt-2 border-t border-slate-800">
              <div className="text-xs font-semibold text-emerald-400">E-Bike & Battery Serial Numbers</div>
              {editForm.vehicleDetails.map((vd, idx) => {
                if (vd.category !== 'E-Bike') return null;
                return (
                  <div key={idx} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                    <div className="text-xs font-medium text-slate-200">{vd.label}</div>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                      <div><label className="block text-[10px] text-slate-400 mb-0.5">Motor No.</label><input value={vd.motorNo} onChange={(e) => { const next = [...editForm.vehicleDetails]; next[idx] = { ...next[idx], motorNo: e.target.value }; setEditForm({ ...editForm, vehicleDetails: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-0.5">No. of Batteries</label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={vd.batteryCount}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = raw === '' ? 0 : Math.min(20, Math.max(0, Number(raw) || 0));
                            const next = [...editForm.vehicleDetails];
                            const cur = [...(next[idx].batteryNos || [])];
                            next[idx] = {
                              ...next[idx],
                              batteryCount: raw === '' ? '' : String(parsed),
                              batteryNos: Array.from({ length: parsed }, (_, i) => cur[i] || ''),
                            };
                            setEditForm({ ...editForm, vehicleDetails: next });
                          }}
                          className="w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div><label className="block text-[10px] text-slate-400 mb-0.5">Controller No.</label><input value={vd.controllerNo} onChange={(e) => { const next = [...editForm.vehicleDetails]; next[idx] = { ...next[idx], controllerNo: e.target.value }; setEditForm({ ...editForm, vehicleDetails: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                      <div><label className="block text-[10px] text-slate-400 mb-0.5">Charger No.</label><input value={vd.chargerNo} onChange={(e) => { const next = [...editForm.vehicleDetails]; next[idx] = { ...next[idx], chargerNo: e.target.value }; setEditForm({ ...editForm, vehicleDetails: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                      <div><label className="block text-[10px] text-slate-400 mb-0.5">Colour</label><input value={vd.color} onChange={(e) => { const next = [...editForm.vehicleDetails]; next[idx] = { ...next[idx], color: e.target.value }; setEditForm({ ...editForm, vehicleDetails: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                    </div>
                    {(vd.batteryNos || []).length > 0 && (
                      <div className="rounded-lg border border-emerald-500/20 bg-slate-900/50 p-2.5 space-y-1.5">
                        <div className="text-[10px] font-semibold text-emerald-400">Battery Serial Numbers ({vd.batteryNos.length})</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {vd.batteryNos.map((bNo, bIdx) => (
                            <div key={bIdx}>
                              <label className="block text-[10px] text-slate-400 mb-0.5">Battery {bIdx + 1} Serial No.</label>
                              <input
                                placeholder={`Enter Battery #${bIdx + 1} ID`}
                                value={bNo}
                                onChange={(e) => {
                                  const next = [...editForm.vehicleDetails];
                                  const updatedBats = [...(next[idx].batteryNos || [])];
                                  updatedBats[bIdx] = e.target.value;
                                  next[idx] = { ...next[idx], batteryNos: updatedBats };
                                  setEditForm({ ...editForm, vehicleDetails: next });
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
                    <div className="mt-1.5 font-semibold text-slate-700">M.: 7041414111</div>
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
                      const pMeta = it.product?.notes ? (() => { try { return JSON.parse(it.product.notes); } catch { return {}; } })() : {};
                      const cat = it.product?.category || vd.category || (vd.itemType === 'PART' || !it.productId ? 'PART' : 'E-Bike');
                      const isPart = cat === 'PART';
                      const isBattery = cat === 'Batteries';
                      const isCharger = cat === 'Charger';
                      const isOtherOrAcc = cat === 'Accessories' || cat === 'Others';
                      return (
                        <tr key={it.id} className="border-b border-emerald-200 align-top">
                          <td className="py-2 px-2 border-r border-emerald-600 space-y-0.5">
                            {isPart ? (
                              <>
                                <div><strong>Item :</strong> {it.description}</div>
                                <div><strong>Qty :</strong> {it.qty}</div>
                                {it.serialNo && <div><strong>SKU / Serial :</strong> {it.serialNo}</div>}
                              </>
                            ) : isBattery ? (
                              <>
                                <div><strong>Battery :</strong> {it.description}</div>
                                {pMeta.batteryType && <div><strong>Battery Type :</strong> {pMeta.batteryType}</div>}
                                {pMeta.spec && <div><strong>Capacity :</strong> {pMeta.spec}</div>}
                                <div><strong>Battery Serial No. :</strong> {it.serialNo || '—'}</div>
                                {(it.product?.color || vd.color) && <div><strong>Colour :</strong> {it.product?.color || vd.color}</div>}
                              </>
                            ) : isCharger ? (
                              <>
                                <div><strong>Charger :</strong> {it.description}</div>
                                {pMeta.spec && <div><strong>Rating :</strong> {pMeta.spec}</div>}
                                <div><strong>Charger Serial No. :</strong> {it.serialNo || '—'}</div>
                              </>
                            ) : isOtherOrAcc ? (
                              <>
                                <div><strong>Item :</strong> {it.description}</div>
                                {pMeta.otherDescription && <div><strong>Description :</strong> {pMeta.otherDescription}</div>}
                                <div><strong>Serial / Code :</strong> {it.serialNo || '—'}</div>
                              </>
                            ) : (
                              <>
                                <div><strong>Model :</strong> {it.description}</div>
                                <div><strong>Chassis No. :</strong> {it.serialNo || '—'}</div>
                                <div><strong>Motor No. :</strong> {vd.motorNo || pMeta.motorNo || '—'}</div>
                                <div><strong>{(() => {
                                  const list: string[] = Array.isArray(vd.batteryNos) && vd.batteryNos.length > 0
                                    ? vd.batteryNos.filter(Boolean)
                                    : (vd.batteryNo || pMeta.batteryNo || '').split(',').map((s: string) => s.trim()).filter(Boolean);
                                  return list.length > 1 ? `Battery Nos. (${list.length}) :` : 'Battery No. :';
                                })()}</strong> {(() => {
                                  const list: string[] = Array.isArray(vd.batteryNos) && vd.batteryNos.length > 0
                                    ? vd.batteryNos.filter(Boolean)
                                    : (vd.batteryNo || pMeta.batteryNo || '').split(',').map((s: string) => s.trim()).filter(Boolean);
                                  return list.length > 0 ? list.join(', ') : '—';
                                })()}</div>
                                <div><strong>Controller No. :</strong> {vd.controllerNo || pMeta.controllerNo || '—'}</div>
                                <div><strong>Charger No. :</strong> {vd.chargerNo || pMeta.chargerNo || '—'}</div>
                                <div><strong>Colour :</strong> {vd.color || it.product?.color || '—'}</div>
                              </>
                            )}
                          </td>
                          <td className="py-2 px-2 border-r border-emerald-600">{(() => {
                            const autoHsn = getDefaultHsn(cat, pMeta.batteryType, it.description);
                            if (autoHsn) return (!it.hsn || it.hsn === '871160') ? autoHsn : it.hsn;
                            return (it.hsn && it.hsn !== '871160') ? it.hsn : '—';
                          })()}</td>
                          <td className="py-2 px-2 border-r border-emerald-600 text-right">{formatINR(it.unitPrice)}{isPart ? ` × ${it.qty}` : ''}</td>
                          <td className="py-2 px-2 text-right font-semibold">{formatINR(it.lineTotal)}</td>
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
                    {(() => {
                      const sub = Number(viewInv.subtotal || 0);
                      const sgstAmt = Number(viewInv.sgst || 0);
                      const cgstAmt = Number(viewInv.cgst || 0);
                      const igstAmt = Number(viewInv.igst || 0);
                      const rates = Array.from(new Set((viewInv.items || []).map((it: any) => Number(it.taxRate || 0))));
                      const uniformRate = rates.length === 1 ? (rates[0] as number) : null;
                      const sgstPct = sgstAmt > 0 ? (uniformRate !== null ? uniformRate / 2 : sub > 0 ? Math.round((sgstAmt / sub) * 10000) / 100 : 0) : 0;
                      const cgstPct = cgstAmt > 0 ? (uniformRate !== null ? uniformRate / 2 : sub > 0 ? Math.round((cgstAmt / sub) * 10000) / 100 : 0) : 0;
                      const igstPct = igstAmt > 0 ? (uniformRate !== null ? uniformRate : sub > 0 ? Math.round((igstAmt / sub) * 10000) / 100 : 0) : 0;
                      return (
                        <>
                          <div className="flex justify-between px-2 py-1 bg-emerald-700 text-white font-bold"><span>TOTAL</span><span>{formatINR(sub)}</span></div>
                          <div className="flex justify-between px-2 py-1"><span>SGST{sgstPct > 0 ? ` (${sgstPct}%)` : ''}</span><span>{formatINR(sgstAmt)}</span></div>
                          <div className="flex justify-between px-2 py-1"><span>CGST{cgstPct > 0 ? ` (${cgstPct}%)` : ''}</span><span>{formatINR(cgstAmt)}</span></div>
                          <div className="flex justify-between px-2 py-1"><span>IGST{igstPct > 0 ? ` (${igstPct}%)` : ''}</span><span>{formatINR(igstAmt)}</span></div>
                          <div className="flex justify-between px-2 py-1 bg-emerald-800 text-white font-bold"><span>G. TOTAL</span><span>{formatINR(viewInv.total)}</span></div>
                        </>
                      );
                    })()}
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
                    <div>4. Wearing a helmet is mandatory. · 5. Do not alter vehicle speed. · 6. NON RTO vehicle.</div>
                    <div>7. If the vehicle is under warranty, you must bring the bill.</div>
                    <div>8. Warranty does not cover bulging, physical damage, breakage, burning, or damage caused by misuse / improper charging.</div>
                    <div>9. Please keep this bill safely for warranty claims. Battery serial number must match the details written above.</div>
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

      <SectionCard
        title="Invoice Register"
        exportData={{
          filename: 'invoices.csv',
          rows: (invData?.invoices || []).map((inv: any) => {
            const meta = parseMeta(inv.notes);
            const bats = (meta?.vehicleDetails || [])
              .flatMap((vd: any) => (Array.isArray(vd.batteryNos) && vd.batteryNos.length > 0 ? vd.batteryNos : (vd.batteryNo || '').split(',')))
              .map((s: string) => s.trim())
              .filter(Boolean);
            return {
              invoiceNo: inv.invoiceNo,
              invoiceDate: String(inv.invoiceDate).slice(0, 10),
              customerName: inv.customerName,
              phone: inv.phone || '',
              invoiceType: inv.invoiceType,
              serialNos: (inv.items || []).map((it: any) => it.serialNo).filter(Boolean).join('; '),
              batteryNos: bats.join('; '),
              subtotal: inv.subtotal,
              cgst: inv.cgst,
              sgst: inv.sgst,
              igst: inv.igst,
              total: inv.total,
              paidAmount: inv.paidAmount,
              paymentStatus: inv.paymentStatus,
            };
          }),
        }}
      >
        <div className="flex flex-wrap gap-3 items-start">
          <SearchBar value={search} onChange={setSearch} placeholder="Search invoice no, customer, mobile, chassis, battery/motor sr.no..." />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
            <option value="">All Types</option>
            <option value="GST">GST Only</option>
            <option value="NON_GST">Non-GST Only</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Invoice No</th><th>Date</th><th>Customer</th><th>Mobile</th><th>Type</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(invData?.invoices || [])
                .filter((inv: any) => {
                  if (typeFilter && inv.invoiceType !== typeFilter) return false;
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  if (q === 'gst') return inv.invoiceType === 'GST';
                  const matchHeader =
                    String(inv.invoiceNo || '').toLowerCase().includes(q) ||
                    String(inv.customerName || '').toLowerCase().includes(q) ||
                    String(inv.phone || '').toLowerCase().includes(q) ||
                    String(inv.paymentStatus || '').toLowerCase().includes(q);
                  if (matchHeader) return true;
                  const meta = parseMeta(inv.notes);
                  const matchMeta = (meta?.vehicleDetails || []).some((vd: any) => {
                    const batArr = Array.isArray(vd.batteryNos) ? vd.batteryNos : [];
                    return (
                      String(vd.motorNo || '').toLowerCase().includes(q) ||
                      String(vd.batteryNo || '').toLowerCase().includes(q) ||
                      batArr.some((b: any) => String(b || '').toLowerCase().includes(q)) ||
                      String(vd.controllerNo || '').toLowerCase().includes(q) ||
                      String(vd.chargerNo || '').toLowerCase().includes(q)
                    );
                  });
                  if (matchMeta) return true;
                  return (inv.items || []).some((it: any) => {
                    const pMeta = parseMeta(it.product?.notes);
                    const pBatArr = Array.isArray(pMeta?.batteryNos) ? pMeta.batteryNos : [];
                    return (
                      String(it.serialNo || '').toLowerCase().includes(q) ||
                      String(it.description || '').toLowerCase().includes(q) ||
                      String(pMeta?.motorNo || '').toLowerCase().includes(q) ||
                      String(pMeta?.batteryNo || '').toLowerCase().includes(q) ||
                      pBatArr.some((b: any) => String(b || '').toLowerCase().includes(q)) ||
                      String(pMeta?.controllerNo || '').toLowerCase().includes(q) ||
                      String(pMeta?.chargerNo || '').toLowerCase().includes(q)
                    );
                  });
                })
                .map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30 transition">
                    <td className="font-medium text-emerald-400">{inv.invoiceNo}</td>
                    <td className="text-slate-300">{String(inv.invoiceDate).slice(0, 10)}</td>
                    <td className="text-white">{inv.customerName}</td>
                    <td className="text-slate-300">{inv.phone || '—'}</td>
                    <td className="text-slate-300">{inv.invoiceType}</td>
                    <td className="font-semibold text-white font-mono text-xs">{formatINR(inv.total)}</td>
                    <td className="text-slate-300 font-mono text-xs">{formatINR(inv.paidAmount)}</td>
                    <td><StatusBadge status={inv.paymentStatus} /></td>
                    <td className="flex gap-2">
                      <button onClick={() => setViewInv(inv)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-emerald-400 transition">
                        <Printer className="h-3 w-3" /> View / Print
                      </button>
                      {canEdit && (
                        <button
                          onClick={() => {
                            const meta = parseMeta(inv.notes);
                            const vDetails = (inv.items || []).map((it: any, idx: number) => {
                              const vd = meta?.vehicleDetails?.[idx] || {};
                              const pMeta = parseMeta(it.product?.notes) || {};
                              const cat = it.product?.category || vd.category || (vd.itemType === 'PART' || !it.productId ? 'PART' : 'E-Bike');
                              const bats: string[] = Array.isArray(vd.batteryNos) && vd.batteryNos.length > 0
                                ? vd.batteryNos.map((b: any) => String(b).trim()).filter(Boolean)
                                : (vd.batteryNo || pMeta.batteryNo || '')
                                    .split(',')
                                    .map((b: string) => b.trim())
                                    .filter(Boolean);
                              return {
                                itemType: vd.itemType || (cat === 'PART' ? 'PART' : 'VEHICLE'),
                                category: cat,
                                productId: vd.productId ?? it.productId ?? null,
                                label: `${it.description || 'Item'}${it.serialNo ? ` · ${it.serialNo}` : ''}`,
                                motorNo: vd.motorNo || pMeta.motorNo || '',
                                controllerNo: vd.controllerNo || pMeta.controllerNo || '',
                                chargerNo: vd.chargerNo || pMeta.chargerNo || '',
                                color: vd.color || it.product?.color || '',
                                batteryCount: String(bats.length > 0 ? bats.length : 0),
                                batteryNos: bats,
                              };
                            });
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
                              vehicleDetails: vDetails,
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
                <tr><td colSpan={9} className="py-8 text-center text-slate-500">No invoices yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
