import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, Modal, SearchBar } from '../components/ui/Frames';

export function ExpensesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [search, setSearch] = useState('');
  const emptyForm = { expenseDate: new Date().toISOString().slice(0, 10), category: '', amount: '', paymentMode: 'Cash', description: '' };
  const [form, setForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);

  const { data } = useQuery({ queryKey: ['expenses'], queryFn: async () => (await api.get('/expenses')).data });

  const createMut = useMutation({
    mutationFn: () => api.post('/expenses', form),
    onSuccess: () => {
      setForm(emptyForm);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/expenses/${editTarget.id}`, editForm),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const rows = (data?.expenses || []).filter((e: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return String(e.category || '').toLowerCase().includes(q) || String(e.description || '').toLowerCase().includes(q) || String(e.paymentMode || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        subtitle="Record showroom rent, utilities, salaries, and operational expenses"
        icon={Wallet}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Record Expense">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Expense Date *</label><input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category *</label><input required placeholder="Rent, Utilities, Salary..." value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Amount ₹ *</label><input required type="number" step="0.01" placeholder="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Mode</label><select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option></select></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description</label><input placeholder="Optional notes" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Save Expense</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit Expense">
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Expense Date *</label><input type="date" required value={editForm.expenseDate} onChange={(e) => setEditForm({ ...editForm, expenseDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Category *</label><input required value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Amount ₹ *</label><input required type="number" step="0.01" value={editForm.amount} onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Mode</label><select value={editForm.paymentMode} onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option></select></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description</label><input value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Expense Register" exportData={{ filename: 'expenses.csv', rows }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search category, description, or mode..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Mode</th><th>Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((e: any) => (
                <tr key={e.id} className="hover:bg-slate-800/30 transition">
                  <td className="text-slate-300">{String(e.expenseDate).slice(0, 10)}</td>
                  <td className="font-medium text-white">{e.category}</td>
                  <td className="text-slate-400">{e.description || '—'}</td>
                  <td className="font-semibold text-white">₹{Number(e.amount).toFixed(2)}</td>
                  <td className="text-slate-300">{e.paymentMode}</td>
                  <td>
                    <button
                      onClick={() => {
                        setEditTarget(e);
                        setEditForm({
                          expenseDate: String(e.expenseDate).slice(0, 10),
                          category: e.category || '',
                          amount: String(e.amount ?? ''),
                          paymentMode: e.paymentMode || 'Cash',
                          description: e.description || '',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs hover:bg-slate-800 hover:text-emerald-400"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No expenses recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
