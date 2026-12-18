import { useQuery } from '@tanstack/react-query';
import {
  IndianRupee, Bike, Users, Wrench, AlertTriangle,
  TrendingUp, Clock, CheckCircle2
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../lib/api';

export function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard/summary')).data,
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-800 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <div key={i} className="h-28 bg-slate-900 border border-slate-800 rounded-xl" />)}
        </div>
      </div>
    );
  }

  const m = data?.metrics || {};
  const recent = data?.recentInvoices || [];

  const cards = [
    { label: 'Total Sales', value: `₹${Number(m.totalSales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, icon: IndianRupee, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    { label: 'Customer Pending', value: `₹${Number(m.pendingCustomerPayments || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
    { label: 'Available Vehicles', value: m.availableVehicles ?? 0, icon: Bike, color: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/20' },
    { label: 'Sold Vehicles', value: m.soldVehicles ?? 0, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    { label: 'Total Purchases', value: `₹${Number(m.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, icon: TrendingUp, color: 'text-indigo-400', bg: 'bg-indigo-500/10 border-indigo-500/20' },
    { label: 'Supplier Outstanding', value: `₹${Number(m.pendingSupplierPayments || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, icon: AlertTriangle, color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/20' },
    { label: 'Active Customers', value: m.totalCustomers ?? 0, icon: Users, color: 'text-violet-400', bg: 'bg-violet-500/10 border-violet-500/20' },
    { label: 'Open Service Jobs', value: m.openServiceJobs ?? 0, icon: Wrench, color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' },
  ];

  const chartData = [
    { name: 'Sales', amount: Number(m.totalSales || 0) },
    { name: 'Purchases', amount: Number(m.totalPurchases || 0) },
    { name: 'Expenses', amount: Number(m.totalExpenses || 0) },
    { name: 'Receivables', amount: Number(m.pendingCustomerPayments || 0) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Dealership Overview</h1>
          <p className="text-sm text-slate-400">Real-time financial, inventory, and service metrics</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-5 hover:border-slate-700 transition">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{c.label}</span>
                <div className={`p-2 rounded-lg border ${c.bg}`}>
                  <Icon className={`h-4 w-4 ${c.color}`} />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold text-white">{c.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5">
          <h2 className="text-base font-semibold text-white mb-4">Financial Summary (₹)</h2>
          <div className="w-full min-w-0 h-[260px]">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Bar dataKey="amount" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-5">
          <h2 className="text-base font-semibold text-white mb-4">Recent Invoices</h2>
          <div className="space-y-3">
            {recent.map((inv: any) => (
              <div key={inv.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/60">
                <div>
                  <div className="text-sm font-semibold text-emerald-400">{inv.invoiceNo}</div>
                  <div className="text-xs text-slate-400">{inv.customerName}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-white">₹{Number(inv.total).toFixed(2)}</div>
                  <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    inv.paymentStatus === 'PAID' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                  }`}>
                    {inv.paymentStatus}
                  </span>
                </div>
              </div>
            ))}
            {recent.length === 0 && (
              <div className="py-8 text-center text-sm text-slate-500">No invoices recorded yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
