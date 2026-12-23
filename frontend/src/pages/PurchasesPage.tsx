import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShoppingCart, Plus, IndianRupee, Upload, FileText, Download, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

function parseNotes(notes?: string | null): Record<string, any> {
  if (!notes) return {};
  try { return JSON.parse(notes); } catch { return { note: notes }; }
}

function formatINR(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const emptyItem = {
  model: '',
  category: 'E-Bike',
  batteryType: 'Lithium',
  otherDescription: '',
  serialNo: '',
  serialPrefix: '',
  qty: '1',
  serialsText: '',
  color: '',
  motorNo: '',
  batteryNo: '',
  batteryCount: '1',
  batteryNos: [''] as string[],
  controllerNo: '',
  chargerNo: '',
  unitCost: '',
  sellingPrice: '',
  warrantyMonths: '24',
};

export function PurchasesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [payTarget, setPayTarget] = useState<any>(null);
  const [billTarget, setBillTarget] = useState<any>(null);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState<{
    purchaseNo: string;
    supplierId: string;
    supplierInvoice: string;
    purchaseDate: string;
    taxRate: string;
    autoRoundOff: boolean;
    items: Array<{ id: number; model: string; serialNo: string; qty: string; unitCost: string; category: string; batteryCount: string; batteryNos: string[] }>;
  }>({ purchaseNo: '', supplierId: '', supplierInvoice: '', purchaseDate: '', taxRate: '0', autoRoundOff: false, items: [] });
  const [payForm, setPayForm] = useState({ amount: '', paymentDate: new Date().toISOString().slice(0, 10), paymentMode: 'Bank Transfer', reference: '' });
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxRate, setTaxRate] = useState('5');
  const [autoRoundOff, setAutoRoundOff] = useState(true);
  const [billFile, setBillFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [billError, setBillError] = useState('');
  const [items, setItems] = useState([emptyItem]);

  const { data: purchasesData } = useQuery({ queryKey: ['purchases'], queryFn: async () => (await api.get('/purchases')).data });
  const { data: suppliersData } = useQuery({ queryKey: ['suppliers', ''], queryFn: async () => (await api.get('/suppliers')).data });

  const handleBillSelect = async (file: File | undefined, onLoaded: (f: { name: string; dataUrl: string }) => void) => {
    setBillError('');
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setBillError('Bill file must be 2 MB or smaller.');
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    onLoaded({ name: file.name, dataUrl });
  };

  const expandItems = () => {
    const expanded: any[] = [];
    for (const it of items) {
      const pasted = it.serialsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      const count = Math.max(1, Number(it.qty || 1));
      let serials: string[] = [];

      if (pasted.length > 0) {
        serials = pasted;
      } else if (count > 1) {
        const prefix = (it.serialPrefix || it.serialNo || `SSEV-${Date.now().toString().slice(-4)}`).trim();
        serials = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
      } else {
        serials = [it.serialNo.trim()];
      }

      for (const sn of serials) {
        if (!sn) continue;
        const cleanBatteryNos = (it.batteryNos || []).map((b) => b.trim()).filter(Boolean);
        expanded.push({
          model: it.model,
          category: it.category,
          batteryType: it.category === 'Batteries' ? it.batteryType : '',
          otherDescription: it.category === 'Others' ? it.otherDescription : '',
          serialNo: sn,
          color: it.color,
          motorNo: it.category === 'E-Bike' ? it.motorNo : '',
          batteryNo: it.category === 'E-Bike' ? (cleanBatteryNos.length > 0 ? cleanBatteryNos.join(', ') : it.batteryNo) : '',
          batteryNos: it.category === 'E-Bike' ? cleanBatteryNos : [],
          controllerNo: it.category === 'E-Bike' ? it.controllerNo : '',
          chargerNo: it.category === 'E-Bike' ? it.chargerNo : '',
          unitCost: Number(it.unitCost),
          sellingPrice: Number(it.sellingPrice || 0),
          warrantyMonths: Number(it.warrantyMonths || 24),
        });
      }
    }
    return expanded;
  };

  const createMut = useMutation({
    mutationFn: () => {
      const expandedItems = expandItems();
      const rawSubtotal = Math.round(expandedItems.reduce((s, it) => s + Number(it.unitCost || 0), 0) * 100) / 100;
      const taxPct = Number(taxRate || 0);
      const rawTax = Math.round((rawSubtotal * taxPct) / 100 * 100) / 100;
      const rawTotal = Math.round((rawSubtotal + rawTax) * 100) / 100;
      const roundOff = autoRoundOff ? Math.round((Math.round(rawTotal) - rawTotal) * 100) / 100 : 0;
      const notesObj = billFile ? { billFileName: billFile.name, billDataUrl: billFile.dataUrl, roundOff } : { roundOff };
      return api.post('/purchases', {
        supplierId: supplierId ? Number(supplierId) : null,
        supplierInvoice,
        purchaseDate,
        taxRate: taxPct,
        roundOff,
        notes: JSON.stringify(notesObj),
        items: expandedItems,
      });
    },
    onSuccess: () => {
      setItems([emptyItem]);
      setSupplierInvoice('');
      setBillFile(null);
      setBillError('');
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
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

  const uploadBillMut = useMutation({
    mutationFn: (payload: { id: number; name: string; dataUrl: string }) =>
      api.post(`/purchases/${payload.id}/bill`, { billFileName: payload.name, billDataUrl: payload.dataUrl }),
    onSuccess: () => {
      setBillTarget(null);
      setBillError('');
      qc.invalidateQueries({ queryKey: ['purchases'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => {
      const rawSubtotal = Math.round(editForm.items.reduce((s, it) => s + Math.max(1, Number(it.qty || 1)) * Number(it.unitCost || 0), 0) * 100) / 100;
      const taxPct = Number(editForm.taxRate || 0);
      const rawTax = Math.round((rawSubtotal * taxPct) / 100 * 100) / 100;
      const rawTotal = Math.round((rawSubtotal + rawTax) * 100) / 100;
      const roundOff = editForm.autoRoundOff ? Math.round((Math.round(rawTotal) - rawTotal) * 100) / 100 : 0;
      return api.patch(`/purchases/${editTarget.id}`, {
        purchaseNo: editForm.purchaseNo.trim(),
        supplierId: editForm.supplierId ? Number(editForm.supplierId) : null,
        supplierInvoice: editForm.supplierInvoice.trim() || null,
        purchaseDate: editForm.purchaseDate,
        taxRate: taxPct,
        roundOff,
        items: editForm.items.map((it) => ({
          id: it.id,
          model: it.model.trim(),
          serialNo: it.serialNo.trim() || null,
          qty: Math.max(1, Number(it.qty || 1)),
          unitCost: Number(it.unitCost || 0),
          batteryNos: (it.batteryNos || []).map((b) => b.trim()).filter(Boolean),
        })),
      });
    },
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const openEdit = (p: any) => {
    const meta = parseNotes(p.notes);
    setEditTarget(p);
    setEditForm({
      purchaseNo: p.purchaseNo || '',
      supplierId: p.supplierId ? String(p.supplierId) : p.supplier?.id ? String(p.supplier.id) : '',
      supplierInvoice: p.supplierInvoice || '',
      purchaseDate: String(p.purchaseDate).slice(0, 10),
      taxRate: String(Number(p.taxRate || 0)),
      autoRoundOff: Boolean(meta.roundOff && Number(meta.roundOff) !== 0),
      items: (p.items || []).map((it: any) => {
        const pMeta = parseNotes(it.product?.notes);
        const bats: string[] = Array.isArray(pMeta.batteryNos)
          ? pMeta.batteryNos.map((b: any) => String(b).trim()).filter(Boolean)
          : pMeta.batteryNo
            ? String(pMeta.batteryNo).split(',').map((b: string) => b.trim()).filter(Boolean)
            : [];
        return {
          id: it.id,
          model: it.model || '',
          serialNo: it.serialNo || '',
          qty: String(it.qty || 1),
          unitCost: String(Number(it.unitCost || 0)),
          category: it.product?.category || 'E-Bike',
          batteryCount: String(bats.length > 0 ? bats.length : 0),
          batteryNos: bats,
        };
      }),
    });
  };

  const updateItem = (idx: number, patch: Partial<typeof emptyItem>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    setItems(next);
  };

  const setItemBatteryCount = (idx: number, rawCount: string) => {
    const next = [...items];
    const it = next[idx];
    const parsed = rawCount === '' ? 0 : Math.min(20, Math.max(0, Number(rawCount) || 0));
    const current = Array.isArray(it.batteryNos) ? [...it.batteryNos] : [];
    const resized = Array.from({ length: parsed }, (_, i) => current[i] || '');
    next[idx] = {
      ...it,
      batteryCount: rawCount === '' ? '' : String(parsed),
      batteryNos: resized,
      batteryNo: resized.map((s) => s.trim()).filter(Boolean).join(', '),
    };
    setItems(next);
  };

  const setItemBatteryNo = (idx: number, bIdx: number, val: string) => {
    const next = [...items];
    const it = next[idx];
    const updated = [...(it.batteryNos || [])];
    updated[bIdx] = val;
    next[idx] = {
      ...it,
      batteryNos: updated,
      batteryNo: updated.map((s) => s.trim()).filter(Boolean).join(', '),
    };
    setItems(next);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases & Stock Inward"
        subtitle="Record supplier bills, bulk inward stock, and upload supplier invoices"
        icon={ShoppingCart}
        actions={
          <div className="flex gap-2">
            <button
              onClick={() => {
                setBillError('');
                setItems([{ ...emptyItem, qty: '50' }]);
                setOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
            >
              <Plus className="h-4 w-4" /> Bulk Purchase
            </button>
            <button onClick={() => { setBillError(''); setItems([emptyItem]); setOpen(true); }} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
              <Plus className="h-4 w-4" /> Record Purchase
            </button>
          </div>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Record New Purchase (Single / Bulk)">
        {createMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(createMut.error as any)?.response?.data?.error || 'Failed to save purchase'}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier</label><select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="">Select Supplier</option>{(suppliersData?.suppliers || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier Invoice No *</label><input required placeholder="e.g. GV-INV-882" value={supplierInvoice} onChange={(e) => setSupplierInvoice(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Date *</label><input type="date" required value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Tax %</label><input type="number" step="0.01" min="0" max="100" placeholder="5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            {items.map((item, idx) => {
              const isBulk = Number(item.qty || 1) > 1;
              return (
                <div key={idx} className="p-3 rounded-xl border border-slate-800 bg-slate-950/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-400">Item {idx + 1}</span>
                    {items.length > 1 && (
                      <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-xs text-rose-400 hover:underline">Remove</button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Category *</label><select value={item.category} onChange={(e) => updateItem(idx, { category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="E-Bike">E-Bike</option><option value="Batteries">Batteries</option><option value="Charger">Charger</option><option value="Accessories">Accessories</option><option value="Others">Others</option></select></div>
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Model / Name *</label><input required placeholder="e.g. ZAppy / 48V Battery" value={item.model} onChange={(e) => updateItem(idx, { model: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    {item.category === 'Batteries' && (
                      <div><label className="block text-xs font-medium text-slate-400 mb-1">Battery Type *</label><select value={item.batteryType} onChange={(e) => updateItem(idx, { batteryType: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="Lithium">Lithium</option><option value="Lead Acid">Lead Acid</option></select></div>
                    )}
                    {item.category === 'Others' && (
                      <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description *</label><input required placeholder="Describe the item" value={item.otherDescription} onChange={(e) => updateItem(idx, { otherDescription: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    )}
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Quantity *</label><input required type="number" min={1} value={item.qty} onChange={(e) => updateItem(idx, { qty: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">{isBulk ? 'Serial Prefix (for auto-numbering)' : 'Serial / Chassis No *'}</label><input required={!isBulk && !item.serialsText.trim()} placeholder={isBulk ? 'e.g. SSEV-2026' : 'Unique serial number'} value={isBulk ? item.serialPrefix : item.serialNo} onChange={(e) => updateItem(idx, isBulk ? { serialPrefix: e.target.value } : { serialNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    {isBulk && (
                      <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Or Paste Exact Serial Numbers (one per line, optional)</label><textarea rows={2} placeholder="SN-001&#10;SN-002&#10;SN-003" value={item.serialsText} onChange={(e) => updateItem(idx, { serialsText: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs" /></div>
                    )}
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Colour</label><input placeholder="e.g. Matte Black" value={item.color} onChange={(e) => updateItem(idx, { color: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Warranty (months)</label><input type="number" placeholder="24" value={item.warrantyMonths} onChange={(e) => updateItem(idx, { warrantyMonths: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Unit Cost ₹ *</label><input required type="number" step="0.01" min="0" placeholder="0" value={item.unitCost} onChange={(e) => updateItem(idx, { unitCost: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    <div><label className="block text-xs font-medium text-slate-400 mb-1">Selling Price ₹ *</label><input required type="number" step="0.01" min="0" placeholder="0" value={item.sellingPrice} onChange={(e) => updateItem(idx, { sellingPrice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                    {item.category === 'E-Bike' && (
                      <div className="md:col-span-2 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {!isBulk && (
                            <div><label className="block text-xs font-medium text-slate-400 mb-1">Motor No.</label><input placeholder="Motor number" value={item.motorNo} onChange={(e) => updateItem(idx, { motorNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                          )}
                          <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1">No. of Batteries</label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              placeholder="e.g. 5 or 6"
                              value={item.batteryCount}
                              onChange={(e) => setItemBatteryCount(idx, e.target.value)}
                              className="w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          {!isBulk && (
                            <>
                              <div><label className="block text-xs font-medium text-slate-400 mb-1">Controller No.</label><input placeholder="Controller number" value={item.controllerNo} onChange={(e) => updateItem(idx, { controllerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                              <div><label className="block text-xs font-medium text-slate-400 mb-1">Charger No.</label><input placeholder="Charger number" value={item.chargerNo} onChange={(e) => updateItem(idx, { chargerNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
                            </>
                          )}
                        </div>
                        {(item.batteryNos || []).length > 0 && (
                          <div className="rounded-lg border border-emerald-500/20 bg-slate-900/50 p-2.5 space-y-1.5">
                            <div className="text-[11px] font-semibold text-emerald-400">
                              Battery Serial Numbers ({item.batteryNos.length}){isBulk ? ' — applied to batch' : ''}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {item.batteryNos.map((bNo, bIdx) => (
                                <div key={bIdx}>
                                  <label className="block text-[10px] text-slate-400 mb-0.5">Battery {bIdx + 1} Serial No.</label>
                                  <input
                                    placeholder={`Enter Battery #${bIdx + 1} ID`}
                                    value={bNo}
                                    onChange={(e) => setItemBatteryNo(idx, bIdx, e.target.value)}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={() => setItems([...items, emptyItem])} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800">
              <Plus className="h-3.5 w-3.5" /> Add Another Item
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <label className="block text-xs font-medium text-slate-400">Upload Supplier Bill (PDF / JPG / PNG, max 2 MB)</label>
            <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-300 cursor-pointer hover:border-emerald-500">
              <Upload className="h-4 w-4 text-emerald-400" />
              <span>{billFile ? billFile.name : 'Choose supplier bill file...'}</span>
              <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleBillSelect(e.target.files?.[0], (f) => setBillFile(f))} />
            </label>
            {billError && <p className="text-xs text-rose-400">{billError}</p>}
          </div>

          <div className="pt-2 border-t border-slate-800/80">
            {(() => {
              const lineSummaries = items.map((it, idx) => {
                const pasted = it.serialsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
                const count = pasted.length > 0 ? pasted.length : Math.max(1, Number(it.qty || 1));
                const unitCost = Number(it.unitCost || 0);
                const lineTotal = Math.round(count * unitCost * 100) / 100;
                return { idx, label: it.model || `Item ${idx + 1}`, count, unitCost, lineTotal };
              });
              const totalUnits = lineSummaries.reduce((sum, l) => sum + l.count, 0);
              const subtotal = Math.round(lineSummaries.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
              const taxPct = Number(taxRate || 0);
              const taxAmt = Math.round((subtotal * taxPct) / 100 * 100) / 100;
              const rawTotal = Math.round((subtotal + taxAmt) * 100) / 100;
              const roundOffAmt = autoRoundOff ? Math.round((Math.round(rawTotal) - rawTotal) * 100) / 100 : 0;
              const grandTotal = Math.round((rawTotal + roundOffAmt) * 100) / 100;
              const perUnitInclTax = totalUnits > 0 ? grandTotal / totalUnits : 0;
              return (
                <div className="rounded-xl border border-emerald-500/20 bg-slate-950/70 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-400">Live Calculation Breakdown</span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={autoRoundOff} onChange={(e) => setAutoRoundOff(e.target.checked)} className="accent-emerald-500" />
                      Round Off to Nearest ₹
                    </label>
                  </div>
                  <div className="space-y-1 border-b border-slate-800 pb-2">
                    {lineSummaries.map((l) => (
                      <div key={l.idx} className="flex justify-between text-slate-300">
                        <span>{l.label} ({l.count} × {formatINR(l.unitCost)})</span>
                        <span className="font-mono">{formatINR(l.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Subtotal ({totalUnits} {totalUnits === 1 ? 'unit' : 'units'})</span>
                      <span className="font-mono">{formatINR(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Tax ({taxPct}% of {formatINR(subtotal)})</span>
                      <span className="font-mono">{formatINR(taxAmt)}</span>
                    </div>
                    {autoRoundOff && (
                      <div className="flex justify-between text-slate-300">
                        <span>Round Off (from {formatINR(rawTotal)})</span>
                        <span className="font-mono">{roundOffAmt >= 0 ? '+' : ''}{formatINR(roundOffAmt)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-white border-t border-slate-800 pt-1.5">
                      <span>Grand Total (Subtotal + Tax{autoRoundOff ? ' + Round Off' : ''})</span>
                      <span className="font-mono text-emerald-400">{formatINR(grandTotal)}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Effective Cost per Unit (incl. tax)</span>
                      <span className="font-mono">{formatINR(perUnitInclTax)} / unit</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span className="text-xs text-slate-400">
              Total stock units to add:{' '}
              <strong className="text-emerald-400">
                {items.reduce((sum, it) => {
                  const pasted = it.serialsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
                  return sum + (pasted.length > 0 ? pasted.length : Math.max(1, Number(it.qty || 1)));
                }, 0)}
              </strong>
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
              <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
                {createMut.isPending ? 'Saving...' : 'Save Purchase'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Purchase · ${editTarget?.purchaseNo || ''}`}>
        {updateMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(updateMut.error as any)?.response?.data?.error ||
              `${(updateMut.error as any)?.message || 'Failed to update purchase'}${(updateMut.error as any)?.response?.status ? ` (HTTP ${(updateMut.error as any).response.status})` : ''}`}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase No *</label><input required value={editForm.purchaseNo} onChange={(e) => setEditForm({ ...editForm, purchaseNo: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier</label><select value={editForm.supplierId} onChange={(e) => setEditForm({ ...editForm, supplierId: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="">Select Supplier</option>{(suppliersData?.suppliers || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Supplier Bill No</label><input value={editForm.supplierInvoice} onChange={(e) => setEditForm({ ...editForm, supplierInvoice: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Purchase Date *</label><input type="date" required value={editForm.purchaseDate} onChange={(e) => setEditForm({ ...editForm, purchaseDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
            <div><label className="block text-xs font-medium text-slate-400 mb-1">Tax %</label><input type="number" step="0.01" min="0" max="100" value={editForm.taxRate} onChange={(e) => setEditForm({ ...editForm, taxRate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="text-xs font-semibold text-slate-300">Line Items</div>
            {editForm.items.map((it, idx) => (
              <div key={it.id} className="space-y-2 p-2.5 rounded-lg border border-slate-800 bg-slate-950/50">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                  <div className="md:col-span-4"><label className="block text-[11px] text-slate-400 mb-1">Model *</label><input required value={it.model} onChange={(e) => { const next = [...editForm.items]; next[idx] = { ...next[idx], model: e.target.value }; setEditForm({ ...editForm, items: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                  <div className="md:col-span-3"><label className="block text-[11px] text-slate-400 mb-1">Serial / Chassis No</label><input value={it.serialNo} onChange={(e) => { const next = [...editForm.items]; next[idx] = { ...next[idx], serialNo: e.target.value }; setEditForm({ ...editForm, items: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono" /></div>
                  <div className="md:col-span-2"><label className="block text-[11px] text-slate-400 mb-1">Qty *</label><input required type="number" min="1" value={it.qty} onChange={(e) => { const next = [...editForm.items]; next[idx] = { ...next[idx], qty: e.target.value }; setEditForm({ ...editForm, items: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                  <div className="md:col-span-3"><label className="block text-[11px] text-slate-400 mb-1">Unit Cost ₹ *</label><input required type="number" step="0.01" min="0" value={it.unitCost} onChange={(e) => { const next = [...editForm.items]; next[idx] = { ...next[idx], unitCost: e.target.value }; setEditForm({ ...editForm, items: next }); }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs" /></div>
                </div>
                {it.category === 'E-Bike' && (
                  <div className="space-y-2 pt-1 border-t border-slate-800/60">
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400">No. of Batteries:</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={it.batteryCount}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = raw === '' ? 0 : Math.min(20, Math.max(0, Number(raw) || 0));
                          const next = [...editForm.items];
                          const cur = [...(next[idx].batteryNos || [])];
                          next[idx] = {
                            ...next[idx],
                            batteryCount: raw === '' ? '' : String(parsed),
                            batteryNos: Array.from({ length: parsed }, (_, i) => cur[i] || ''),
                          };
                          setEditForm({ ...editForm, items: next });
                        }}
                        className="w-20 rounded-lg border border-emerald-500/40 bg-slate-950 px-2 py-1 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    {(it.batteryNos || []).length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {it.batteryNos.map((bNo, bIdx) => (
                          <div key={bIdx}>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Battery {bIdx + 1} Serial No.</label>
                            <input
                              placeholder={`Battery #${bIdx + 1} ID`}
                              value={bNo}
                              onChange={(e) => {
                                const next = [...editForm.items];
                                const updatedBats = [...(next[idx].batteryNos || [])];
                                updatedBats[bIdx] = e.target.value;
                                next[idx] = { ...next[idx], batteryNos: updatedBats };
                                setEditForm({ ...editForm, items: next });
                              }}
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {(() => {
            const lineSummaries = editForm.items.map((it) => {
              const qty = Math.max(1, Number(it.qty || 1));
              const unitCost = Number(it.unitCost || 0);
              const lineTotal = Math.round(qty * unitCost * 100) / 100;
              return { id: it.id, label: it.model || 'Item', qty, unitCost, lineTotal };
            });
            const subtotal = Math.round(lineSummaries.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
            const taxPct = Number(editForm.taxRate || 0);
            const taxAmt = Math.round((subtotal * taxPct) / 100 * 100) / 100;
            const rawTotal = Math.round((subtotal + taxAmt) * 100) / 100;
            const roundOffAmt = editForm.autoRoundOff ? Math.round((Math.round(rawTotal) - rawTotal) * 100) / 100 : 0;
            const grandTotal = Math.round((rawTotal + roundOffAmt) * 100) / 100;
            const paid = Number(editTarget?.paidAmount || 0);
            return (
              <div className="rounded-xl border border-emerald-500/20 bg-slate-950/70 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-400">Updated Calculation Breakdown</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={editForm.autoRoundOff} onChange={(e) => setEditForm({ ...editForm, autoRoundOff: e.target.checked })} className="accent-emerald-500" />
                    Round Off to Nearest ₹
                  </label>
                </div>
                {lineSummaries.map((l) => (
                  <div key={l.id} className="flex justify-between text-slate-300">
                    <span>{l.label} ({l.qty} × {formatINR(l.unitCost)})</span>
                    <span className="font-mono">{formatINR(l.lineTotal)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-slate-300 border-t border-slate-800 pt-1">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Tax ({taxPct}% of {formatINR(subtotal)})</span>
                  <span className="font-mono">{formatINR(taxAmt)}</span>
                </div>
                {editForm.autoRoundOff && (
                  <div className="flex justify-between text-slate-300">
                    <span>Round Off (from {formatINR(rawTotal)})</span>
                    <span className="font-mono">{roundOffAmt >= 0 ? '+' : ''}{formatINR(roundOffAmt)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-white border-t border-slate-800 pt-1">
                  <span>Grand Total</span>
                  <span className="font-mono text-emerald-400">{formatINR(grandTotal)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Already Paid: {formatINR(paid)}</span>
                  <span>Remaining: {formatINR(Math.max(0, grandTotal - paid))}</span>
                </div>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`Record Supplier Payment · ${payTarget?.purchaseNo || ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); payMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Amount ₹ *</label><input required type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Date *</label><input required type="date" value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Mode</label><select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Card</option></select></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Reference / UTR</label><input placeholder="UTR / Ref No." value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={payMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {payMut.isPending ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!billTarget} onClose={() => { setBillTarget(null); setBillError(''); }} title={`Supplier Bill · ${billTarget?.purchaseNo || ''}`}>
        {billTarget && (() => {
          const meta = parseNotes(billTarget.notes);
          const hasBill = !!meta.billDataUrl;
          const isPdf = hasBill && String(meta.billDataUrl).startsWith('data:application/pdf');
          return (
            <div className="space-y-4">
              {hasBill ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>{meta.billFileName || 'Supplier Bill'}</span>
                    <a href={meta.billDataUrl} download={meta.billFileName || 'supplier_bill'} className="inline-flex items-center gap-1 text-emerald-400 hover:underline">
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </div>
                  {isPdf ? (
                    <iframe src={meta.billDataUrl} title="Supplier Bill" className="w-full h-96 rounded-lg border border-slate-700 bg-white" />
                  ) : (
                    <img src={meta.billDataUrl} alt="Supplier Bill" className="max-h-96 w-full object-contain rounded-lg border border-slate-700 bg-slate-950" />
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-400">No bill uploaded for this purchase yet.</p>
              )}

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-300 cursor-pointer hover:border-emerald-500">
                  <Upload className="h-4 w-4 text-emerald-400" />
                  <span>{uploadBillMut.isPending ? 'Uploading...' : hasBill ? 'Replace supplier bill (max 2 MB)...' : 'Upload supplier bill (PDF / JPG / PNG, max 2 MB)...'}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleBillSelect(e.target.files?.[0], (f) => uploadBillMut.mutate({ id: billTarget.id, ...f }))}
                  />
                </label>
                {billError && <p className="text-xs text-rose-400">{billError}</p>}
              </div>
            </div>
          );
        })()}
      </Modal>

      <SectionCard title="Purchase Register" exportData={{ filename: 'purchases.csv', rows: (purchasesData?.purchases || []).map((p: any) => ({ purchaseNo: p.purchaseNo, supplierInvoice: p.supplierInvoice || '', purchaseDate: String(p.purchaseDate).slice(0, 10), supplier: p.supplier?.name || '', itemsCount: p.items?.length || 0, serialNos: (p.items || []).map((it: any) => it.serialNo).filter(Boolean).join('; '), total: p.total, paidAmount: p.paidAmount, paymentStatus: p.paymentStatus })) }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search purchase no, bill no, supplier, chassis/motor/sr.no..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Purchase No</th><th>Supplier Bill No</th><th>Date</th><th>Supplier</th><th>Qty</th><th>Serial / Chassis No</th><th>Subtotal</th><th>Tax</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(purchasesData?.purchases || [])
                .filter((p: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  const matchHeader =
                    String(p.purchaseNo || '').toLowerCase().includes(q) ||
                    String(p.supplierInvoice || '').toLowerCase().includes(q) ||
                    String(p.supplier?.name || '').toLowerCase().includes(q) ||
                    String(p.paymentStatus || '').toLowerCase().includes(q);
                  if (matchHeader) return true;
                  return (p.items || []).some((it: any) => {
                    const pMeta = parseNotes(it.product?.notes);
                    const batArr = Array.isArray(pMeta.batteryNos) ? pMeta.batteryNos : [];
                    return (
                      String(it.serialNo || '').toLowerCase().includes(q) ||
                      String(it.model || '').toLowerCase().includes(q) ||
                      String(it.product?.serialNo || '').toLowerCase().includes(q) ||
                      String(pMeta.motorNo || '').toLowerCase().includes(q) ||
                      String(pMeta.batteryNo || '').toLowerCase().includes(q) ||
                      batArr.some((b: any) => String(b || '').toLowerCase().includes(q)) ||
                      String(pMeta.controllerNo || '').toLowerCase().includes(q) ||
                      String(pMeta.chargerNo || '').toLowerCase().includes(q)
                    );
                  });
                })
                .map((p: any) => {
                  const balance = Math.max(0, Number(p.total) - Number(p.paidAmount));
                  const meta = parseNotes(p.notes);
                  const serialList: string[] = (p.items || []).map((it: any) => it.serialNo).filter(Boolean);
                  const serialDisplay = serialList.length === 0 ? '—' : serialList.length === 1 ? serialList[0] : `${serialList[0]} (+${serialList.length - 1} more)`;
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/30 transition">
                      <td className="font-medium text-emerald-400">{p.purchaseNo}</td>
                      <td className="font-mono text-xs text-slate-200">{p.supplierInvoice || '—'}</td>
                      <td className="text-slate-300">{String(p.purchaseDate).slice(0, 10)}</td>
                      <td className="text-white">{p.supplier?.name || '—'}</td>
                      <td className="text-slate-300">{p.items?.length || 0}</td>
                      <td className="font-mono text-xs text-slate-300" title={serialList.join(', ')}>{serialDisplay}</td>
                      <td className="text-slate-300 font-mono text-xs">{formatINR(p.subtotal)}</td>
                      <td className="text-slate-300 font-mono text-xs">{formatINR(p.taxAmount)} <span className="text-slate-500">({Number(p.taxRate || 0)}%)</span></td>
                      <td className="font-semibold text-white font-mono text-xs">
                        <div>{formatINR(p.total)}</div>
                        {Number(meta.roundOff || 0) !== 0 && (
                          <div className="text-[10px] font-normal text-slate-400">
                            R/O: {Number(meta.roundOff) >= 0 ? '+' : ''}{formatINR(meta.roundOff)}
                          </div>
                        )}
                      </td>
                      <td className="text-slate-300 font-mono text-xs">{formatINR(p.paidAmount)}</td>
                      <td><StatusBadge status={p.paymentStatus} /></td>
                      <td className="flex gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/20 transition"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          onClick={() => { setBillError(''); setBillTarget(p); }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            meta.billDataUrl ? 'border-sky-500/30 bg-sky-500/10 text-sky-400 hover:bg-sky-500/20' : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <FileText className="h-3 w-3" /> {meta.billDataUrl ? 'View Bill' : 'Upload Bill'}
                        </button>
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
                <tr><td colSpan={12} className="py-8 text-center text-slate-500">No purchases recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
