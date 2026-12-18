import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader, SectionCard } from '../components/ui/Frames';

export function ReportsPage() {
  const { data } = useQuery({ queryKey: ['reports'], queryFn: async () => (await api.get('/reports/summary')).data });

  return (
    <div className="space-y-6">
      <PageHeader title="Reports & Exports" subtitle="Operational summaries and CSV downloads" icon={BarChart3} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-6">
          <div className="text-xs font-medium text-slate-400">Total Expenses</div>
          <div className="mt-2 text-3xl font-bold text-emerald-400">₹{Number(data?.totalExpenses || 0).toFixed(2)}</div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-6">
          <div className="text-xs font-medium text-slate-400">Outstanding Sales</div>
          <div className="mt-2 text-3xl font-bold text-amber-400">₹{Number(data?.outstandingSales || 0).toFixed(2)}</div>
        </div>
      </div>

      <SectionCard title="Export Data (CSV)" subtitle="Download UTF-8 CSV files for Excel or accounting review">
        <div className="flex flex-wrap gap-3">
          <a href="/api/v1/reports/export/invoices.csv" className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition">
            <Download className="h-4 w-4" /> Export Invoices CSV
          </a>
          <a href="/api/v1/reports/export/stock.csv" className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium hover:bg-slate-800 transition">
            <Download className="h-4 w-4" /> Export Stock CSV
          </a>
          <a href="/api/v1/reports/export/expenses.csv" className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium hover:bg-slate-800 transition">
            <Download className="h-4 w-4" /> Export Expenses CSV
          </a>
        </div>
      </SectionCard>
    </div>
  );
}
