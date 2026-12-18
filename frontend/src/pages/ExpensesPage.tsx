import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, Modal, SearchBar } from '../components/ui/Frames';

export function ExpensesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ expenseDate: new Date().toISOString().slice(0, 10), category: '', amount: '', paymentMode: 'Cash', description: '' });

  const { data } = useQuery({ queryKey: ['expenses'], queryFn: async () => (await api.get('/expenses')).data });
  const createMut = useMutation({
    mutationFn: () => api.post('/expenses', form),
    onSuccess: () => {
      setForm({ expenseDate: new Date().toISOString().slice(0, 10), category: '', amount: '', paymentMode: 'Cash', description: '' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['expenses'] });
    },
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
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Amount ₹ *</label><input required type="number" placeholder="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Payment Mode</label><select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option></select></div>
          <div className="md:col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Description</label><input placeholder="Optional notes" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Save Expense</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Expense Register" exportData={{ filename: 'expenses.csv', rows: data?.expenses || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search category, description, or mode..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Date</th><th className="py-3">Category</th><th className="py-3">Description</th><th className="py-3">Amount</th><th className="py-3">Mode</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.expenses || [])
                .filter((e: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(e.category || '').toLowerCase().includes(q) || String(e.description || '').toLowerCase().includes(q) || String(e.paymentMode || '').toLowerCase().includes(q);
                })
                .map((e: any) => (
                <tr key={e.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 text-slate-300">{String(e.expenseDate).slice(0, 10)}</td>
                  <td className="py-3 font-medium text-white">{e.category}</td>
                  <td className="py-3 text-slate-400">{e.description || '—'}</td>
                  <td className="py-3 font-semibold text-white">₹{Number(e.amount).toFixed(2)}</td>
                  <td className="py-3 text-slate-300">{e.paymentMode}</td>
                </tr>
              ))}
              {(data?.expenses || []).length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">No expenses recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
