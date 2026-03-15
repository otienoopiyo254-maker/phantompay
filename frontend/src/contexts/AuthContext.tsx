import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '../services/api';

interface UserData {
  id: string;
  email: string;
  displayName: string;
  phoneNumber: string | null;
  role: 'super_admin' | 'tenant_admin' | 'user';
  premiumTier: string;
  kycVerified: boolean;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  tenantLogo: string | null;
  tenantColors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  tenantPlan: string;
  wallet: {
    id: string;
    balance: number;
    currency: string;
  };
}

interface AuthContextType {
  user: UserData | null;
  loading: boolean;
  login: (email: string, password: string, tenantSlug?: string) => Promise<void>;
  registerBusiness: (data: { businessName: string; email: string; password: string; displayName?: string }) => Promise<void>;
  registerUser: (data: { email: string; password: string; displayName?: string; tenantSlug: string }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const token = api.getToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const res = await api.getMe();
      setUser(res.data as unknown as UserData);
    } catch {
      api.setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string, tenantSlug?: string) => {
    const res = await api.login({ email, password, tenantSlug });
    const data = res.data as { token: string; user: Record<string, unknown> };
    api.setToken(data.token);
    await refreshUser();
  };

  const registerBusiness = async (data: { businessName: string; email: string; password: string; displayName?: string }) => {
    const res = await api.registerBusiness(data);
    const resData = res.data as { token: string };
    api.setToken(resData.token);
    await refreshUser();
  };

  const registerUser = async (data: { email: string; password: string; displayName?: string; tenantSlug: string }) => {
    const res = await api.registerUser(data);
    const resData = res.data as { token: string };
    api.setToken(resData.token);
    await refreshUser();
  };

  const logout = () => {
    api.setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, registerBusiness, registerUser, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
