import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserCog, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

export function EmployeesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ fullName: '', username: '', password: '', role: 'SALES_EMPLOYEE' });

  const { data } = useQuery({ queryKey: ['users'], queryFn: async () => (await api.get('/users')).data });
  const createMut = useMutation({
    mutationFn: () => api.post('/users', form),
    onSuccess: () => {
      setForm({ fullName: '', username: '', password: '', role: 'SALES_EMPLOYEE' });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/users/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Accounts"
        subtitle="Owner-only staff access management and role assignment"
        icon={UserCog}
        actions={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Create Employee Account">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Full Name *</label><input required placeholder="Employee full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Username *</label><input required placeholder="Login username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Password (10+ chars) *</label><input required type="password" minLength={10} placeholder="Minimum 10 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Role *</label><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"><option value="MANAGER">Manager</option><option value="SALES_EMPLOYEE">Sales Employee</option><option value="SERVICE_EMPLOYEE">Service Employee</option></select></div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Create Account</button>
          </div>
        </form>
      </Modal>

      <SectionCard title="Staff Directory" exportData={{ filename: 'employees.csv', rows: data?.users || [] }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, username, or role..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Name</th><th className="py-3">Username</th><th className="py-3">Role</th><th className="py-3">Status</th><th className="py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.users || [])
                .filter((u: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(u.fullName || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q) || String(u.role || '').toLowerCase().includes(q);
                })
                .map((u: any) => (
                <tr key={u.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 font-medium text-white">{u.fullName}</td>
                  <td className="py-3 font-mono text-xs text-slate-300">{u.username}</td>
                  <td className="py-3 text-slate-300">{u.role.replace(/_/g, ' ')}</td>
                  <td className="py-3"><StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td className="py-3">
                    {u.role !== 'OWNER' && (
                      <button onClick={() => toggleMut.mutate(u.id)} className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1 text-xs font-medium hover:bg-slate-800 transition">
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
