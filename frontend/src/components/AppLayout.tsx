import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Truck, Bike, ShoppingCart, Receipt,
  Wrench, ShieldCheck, Package, Wallet, BarChart3, UserCog,
  LogOut, Menu, X, Zap, PanelLeftClose, PanelLeftOpen, RotateCcw
} from 'lucide-react';
import { useAuth, type Role } from '../context/AuthContext';

const navItems: Array<{ to: string; label: string; icon: any; roles?: Role[] }> = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users, roles: ['OWNER', 'MANAGER', 'SALES_EMPLOYEE', 'SERVICE_EMPLOYEE'] },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, roles: ['OWNER', 'MANAGER', 'SALES_EMPLOYEE'] },
  { to: '/inventory', label: 'Vehicle Inventory', icon: Bike, roles: ['OWNER', 'MANAGER', 'SALES_EMPLOYEE'] },
  { to: '/purchases', label: 'Purchases', icon: ShoppingCart, roles: ['OWNER', 'MANAGER'] },
  { to: '/invoices', label: 'Sales & Billing', icon: Receipt, roles: ['OWNER', 'MANAGER', 'SALES_EMPLOYEE'] },
  { to: '/returns', label: 'Returns', icon: RotateCcw, roles: ['OWNER', 'MANAGER'] },
  { to: '/services', label: 'Service Jobs', icon: Wrench, roles: ['OWNER', 'MANAGER', 'SERVICE_EMPLOYEE'] },
  { to: '/warranties', label: 'Warranty Claims', icon: ShieldCheck, roles: ['OWNER', 'MANAGER', 'SERVICE_EMPLOYEE'] },
  { to: '/parts', label: 'Spare Parts', icon: Package, roles: ['OWNER', 'MANAGER', 'SALES_EMPLOYEE', 'SERVICE_EMPLOYEE'] },
  { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['OWNER', 'MANAGER'] },
  { to: '/reports', label: 'Reports & CSV', icon: BarChart3, roles: ['OWNER', 'MANAGER'] },
  { to: '/employees', label: 'Employees', icon: UserCog, roles: ['OWNER'] },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === '1');

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('sidebar_collapsed', next ? '1' : '0');
  };

  const visibleNav = navItems.filter((item) => !item.roles || (user && item.roles.includes(user.role)));

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      {/* Desktop / Laptop Collapsible Sidebar */}
      <aside
        className={`shrink-0 border-r border-slate-800/80 bg-slate-900/90 hidden lg:flex flex-col transition-all duration-200 ${collapsed ? 'w-20' : 'w-64'
          }`}
      >
        <div className={`h-16 px-4 border-b border-slate-800/80 flex items-center ${collapsed ? 'justify-center gap-1' : 'justify-between'}`}>
          <div className="flex items-center gap-3 overflow-hidden">
            {!collapsed && (
              <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Zap className="h-5 w-5" />
              </div>
            )}
            {!collapsed && (
              <div className="truncate">
                <div className="text-base font-bold tracking-tight text-white">S.S. E-BIKE</div>
                <div className="text-[11px] font-medium text-emerald-400/90">SDMS · ERP</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5 text-emerald-400" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} rounded-lg py-2.5 text-sm transition-all ${active
                  ? 'bg-emerald-500/15 text-emerald-400 font-semibold border border-emerald-500/20 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80 flex items-center justify-center">
          {collapsed ? (
            <button
              onClick={toggleCollapsed}
              title="Expand sidebar"
              className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="text-xs text-slate-500 w-full px-1">Ahmedabad, Gujarat · INR (₹)</div>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-slate-900 border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-emerald-400">S.S. E-BIKE GDMS</span>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${active ? 'bg-emerald-500/15 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white">
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 bg-slate-800/60 px-3 py-1.5 rounded-full border border-slate-700/50">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              FY 2026–27 · Asia/Kolkata
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-200">{user?.fullName}</div>
              <div className="text-[11px] text-emerald-400 font-medium">{user?.role.replace(/_/g, ' ')}</div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 2xl:p-10 w-full max-w-[1920px] mx-auto">{children}</main>
      </div>
    </div>
  );
}
