import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';

export type Role = 'OWNER' | 'MANAGER' | 'SALES_EMPLOYEE' | 'STORE_EMPLOYEE' | 'SERVICE_EMPLOYEE';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  needsSetup: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const TAB_KEY = 'ssebike_tab_active';

  const refreshAuth = async () => {
    setLoading(true);
    try {
      const setupRes = await api.get('/auth/setup-status');
      setNeedsSetup(setupRes.data.needsSetup);
      if (!setupRes.data.needsSetup) {
        if (!sessionStorage.getItem(TAB_KEY)) {
          await api.post('/auth/logout').catch(() => {});
          setUser(null);
          return;
        }
        const meRes = await api.get('/auth/me');
        setUser(meRes.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAuth();
  }, []);

  const logout = async () => {
    sessionStorage.removeItem(TAB_KEY);
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, needsSetup, refreshAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
