import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { AppLayout } from './components/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { InventoryPage } from './pages/InventoryPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { ServicesPage } from './pages/ServicesPage';
import { WarrantiesPage } from './pages/WarrantiesPage';
import { PartsPage } from './pages/PartsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { ReturnsPage } from './pages/ReturnsPage';

const queryClient = new QueryClient();

function ProtectedRoute({ moduleKey, children }: { moduleKey: string; children: ReactNode }) {
  const { hasAccess } = useAuth();
  if (!hasAccess(moduleKey)) {
    return (
      <div className="max-w-lg mx-auto mt-16 rounded-2xl border border-rose-500/30 bg-slate-900 p-6 text-center space-y-2">
        <div className="text-lg font-bold text-rose-400">Access Restricted</div>
        <p className="text-sm text-slate-400">You do not have permission to view this module. Contact the Owner / Admin to enable access.</p>
      </div>
    );
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading, needsSetup } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">Loading S.S. E-BIKE SDMS...</div>;
  }
  if (needsSetup) {
    return <SetupPage />;
  }
  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<ProtectedRoute moduleKey="dashboard"><DashboardPage /></ProtectedRoute>} />
        <Route path="/customers" element={<ProtectedRoute moduleKey="customers"><CustomersPage /></ProtectedRoute>} />
        <Route path="/suppliers" element={<ProtectedRoute moduleKey="suppliers"><SuppliersPage /></ProtectedRoute>} />
        <Route path="/inventory" element={<ProtectedRoute moduleKey="inventory"><InventoryPage /></ProtectedRoute>} />
        <Route path="/purchases" element={<ProtectedRoute moduleKey="purchases"><PurchasesPage /></ProtectedRoute>} />
        <Route path="/invoices" element={<ProtectedRoute moduleKey="invoices"><InvoicesPage /></ProtectedRoute>} />
        <Route path="/returns" element={<ProtectedRoute moduleKey="returns"><ReturnsPage /></ProtectedRoute>} />
        <Route path="/services" element={<ProtectedRoute moduleKey="services"><ServicesPage /></ProtectedRoute>} />
        <Route path="/warranties" element={<ProtectedRoute moduleKey="warranties"><WarrantiesPage /></ProtectedRoute>} />
        <Route path="/parts" element={<ProtectedRoute moduleKey="parts"><PartsPage /></ProtectedRoute>} />
        <Route path="/expenses" element={<ProtectedRoute moduleKey="expenses"><ExpensesPage /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute moduleKey="reports"><ReportsPage /></ProtectedRoute>} />
        <Route path="/employees" element={<ProtectedRoute moduleKey="employees"><EmployeesPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
