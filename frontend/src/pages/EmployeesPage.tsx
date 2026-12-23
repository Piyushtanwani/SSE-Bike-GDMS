import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserCog, Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard, StatusBadge, Modal, SearchBar } from '../components/ui/Frames';

const ALL_MODULES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'inventory', label: 'Vehicle Inventory' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'invoices', label: 'Sales & Billing' },
  { key: 'returns', label: 'Returns' },
  { key: 'services', label: 'Service Jobs' },
  { key: 'warranties', label: 'Warranty Claims' },
  { key: 'parts', label: 'Spare Parts' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'reports', label: 'Reports & CSV' },
];

const ROLE_DEFAULTS: Record<string, string[]> = {
  MANAGER: ALL_MODULES.map((m) => m.key),
  SALES_EMPLOYEE: ['dashboard', 'customers', 'suppliers', 'inventory', 'invoices', 'parts'],
  SERVICE_EMPLOYEE: ['dashboard', 'customers', 'services', 'warranties', 'parts'],
};

function PermissionCheckboxes({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (key: string) => {
    onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  };

  return (
    <div className="md:col-span-2 space-y-2 pt-2 border-t border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-emerald-400">
          Allowed Modules & Features ({selected.length} / {ALL_MODULES.length})
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChange(ALL_MODULES.map((m) => m.key))}
            className="text-[11px] rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400 hover:bg-emerald-500/20"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] rounded border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
          >
            Clear All
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {ALL_MODULES.map((m) => {
          const checked = selected.includes(m.key);
          return (
            <label
              key={m.key}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer transition ${
                checked
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(m.key)}
                className="accent-emerald-500 h-3.5 w-3.5"
              />
              <span className="truncate">{m.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function EmployeesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'SALES_EMPLOYEE',
    permissions: [...ROLE_DEFAULTS.SALES_EMPLOYEE],
  });
  const [editForm, setEditForm] = useState({
    fullName: '',
    role: 'SALES_EMPLOYEE',
    password: '',
    permissions: [] as string[],
  });

  const { data } = useQuery({ queryKey: ['users'], queryFn: async () => (await api.get('/users')).data });

  const createMut = useMutation({
    mutationFn: () => api.post('/users', form),
    onSuccess: () => {
      setForm({
        fullName: '',
        username: '',
        password: '',
        role: 'SALES_EMPLOYEE',
        permissions: [...ROLE_DEFAULTS.SALES_EMPLOYEE],
      });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: () => api.patch(`/users/${editTarget.id}`, editForm),
    onSuccess: () => {
      setEditTarget(null);
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/users/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const openEdit = (u: any) => {
    setEditTarget(u);
    setEditForm({
      fullName: u.fullName || '',
      role: u.role || 'SALES_EMPLOYEE',
      password: '',
      permissions: Array.isArray(u.permissions)
        ? u.permissions.filter((k: string) => k !== 'employees')
        : [...(ROLE_DEFAULTS[u.role] || [])],
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Accounts"
        subtitle="Owner-only staff access management, roles, and custom module permissions"
        icon={UserCog}
        actions={
          <button
            onClick={() => {
              setForm({
                fullName: '',
                username: '',
                password: '',
                role: 'SALES_EMPLOYEE',
                permissions: [...ROLE_DEFAULTS.SALES_EMPLOYEE],
              });
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        }
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Create Employee Account">
        {createMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(createMut.error as any)?.response?.data?.error || 'Failed to create employee'}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Full Name *</label><input required placeholder="Employee full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Username *</label><input required placeholder="Login username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Password (10+ chars) *</label><input required type="password" minLength={10} placeholder="Minimum 10 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Role *</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value, permissions: [...(ROLE_DEFAULTS[e.target.value] || [])] })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="MANAGER">Manager</option>
              <option value="SALES_EMPLOYEE">Sales Employee</option>
              <option value="SERVICE_EMPLOYEE">Service Employee</option>
            </select>
          </div>
          <PermissionCheckboxes
            selected={form.permissions}
            onChange={(next) => setForm({ ...form, permissions: next })}
          />
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {createMut.isPending ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Edit Employee & Access · ${editTarget?.username || ''}`}>
        {updateMut.isError && (
          <div className="mb-3 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-300">
            {(updateMut.error as any)?.response?.data?.error ||
              `${(updateMut.error as any)?.message || 'Failed to update employee'}${(updateMut.error as any)?.response?.status ? ` (HTTP ${(updateMut.error as any).response.status})` : ''}`}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(); }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium text-slate-400 mb-1">Full Name *</label><input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" /></div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Role *</label>
            <select
              value={editForm.role}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="MANAGER">Manager</option>
              <option value="SALES_EMPLOYEE">Sales Employee</option>
              <option value="SERVICE_EMPLOYEE">Service Employee</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-400 mb-1">New Password (optional, 10+ chars to reset)</label>
            <input type="password" minLength={10} placeholder="Leave blank to keep current password" value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none" />
          </div>
          <PermissionCheckboxes
            selected={editForm.permissions}
            onChange={(next) => setEditForm({ ...editForm, permissions: next })}
          />
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800">Cancel</button>
            <button disabled={updateMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
              {updateMut.isPending ? 'Saving...' : 'Save Access Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <SectionCard
        title="Staff Directory"
        exportData={{
          filename: 'employees.csv',
          rows: (data?.users || []).map((u: any) => ({
            fullName: u.fullName,
            username: u.username,
            role: u.role,
            active: u.active,
            modules: Array.isArray(u.permissions) ? u.permissions.join('; ') : '',
          })),
        }}
      >
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, username, or role..." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr><th className="py-3">Name</th><th className="py-3">Username</th><th className="py-3">Role</th><th className="py-3">Modules Access</th><th className="py-3">Status</th><th className="py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.users || [])
                .filter((u: any) => {
                  const q = search.trim().toLowerCase();
                  if (!q) return true;
                  return String(u.fullName || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q) || String(u.role || '').toLowerCase().includes(q);
                })
                .map((u: any) => {
                  const perms: string[] = Array.isArray(u.permissions) ? u.permissions : [];
                  return (
                    <tr key={u.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 font-medium text-white">{u.fullName}</td>
                      <td className="py-3 font-mono text-xs text-slate-300">{u.username}</td>
                      <td className="py-3 text-slate-300">{u.role.replace(/_/g, ' ')}</td>
                      <td className="py-3 text-xs">
                        {u.role === 'OWNER' ? (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-400 font-medium">
                            All Access (Admin)
                          </span>
                        ) : (
                          <span className="text-slate-300" title={perms.join(', ')}>
                            {perms.filter((k) => k !== 'employees').length} / {ALL_MODULES.length} modules
                          </span>
                        )}
                      </td>
                      <td className="py-3"><StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} /></td>
                      <td className="py-3 flex gap-2">
                        {u.role !== 'OWNER' && (
                          <>
                            <button
                              onClick={() => openEdit(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/20 transition"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            <button
                              onClick={() => toggleMut.mutate(u.id)}
                              className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1 text-xs font-medium hover:bg-slate-800 transition"
                            >
                              {u.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
