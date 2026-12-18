import type { ReactNode } from 'react';
import { X, Download, Search, type LucideIcon } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800/80">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Icon className="h-5 w-5" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative max-w-sm mb-4">
      <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
      />
    </div>
  );
}
export function downloadCsv(filename: string, rows: Record<string, any>[]) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (v: any) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SectionCard({
  title,
  subtitle,
  children,
  className = '',
  exportData,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  exportData?: { filename: string; rows: Record<string, any>[] };
}) {
  return (
    <div className={`rounded-2xl border border-slate-800/80 bg-slate-900/75 shadow-lg shadow-black/20 overflow-hidden ${className}`}>
      <div className="px-6 py-4 border-b border-slate-800/80 bg-slate-900/90 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {exportData && (
          <button
            type="button"
            disabled={!exportData.rows?.length}
            onClick={() => downloadCsv(exportData.filename, exportData.rows)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-emerald-400 disabled:opacity-40 transition"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        )}
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = String(status || '').toUpperCase();
  let cls = 'bg-slate-800 text-slate-300 border-slate-700';
  if (['PAID', 'IN_STOCK', 'DELIVERED', 'RESOLVED', 'APPROVED', 'ACTIVE'].includes(s)) {
    cls = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  } else if (['PART_PAID', 'IN_PROGRESS', 'UNDER_REVIEW', 'RESERVED', 'LOW_STOCK'].includes(s)) {
    cls = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  } else if (['UNPAID', 'CANCELLED', 'REJECTED', 'RETURNED', 'INACTIVE'].includes(s)) {
    cls = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  } else if (['SOLD', 'READY', 'REGISTERED', 'OPEN'].includes(s)) {
    cls = 'bg-sky-500/15 text-sky-400 border-sky-500/30';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/95">
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
