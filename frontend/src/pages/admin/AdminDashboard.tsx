import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { Building2, Users, ArrowRightLeft, DollarSign, LogOut, BarChart3, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

interface PlatformStats {
  totalTenants: number;
  activeTenants: number;
  totalUsers: number;
  totalTransactions: number;
  totalVolume: number;
  totalPlatformFees: number;
  totalPlatformRevenue: number;
  tenantsByPlan: { starter: number; pro: number; enterprise: number };
}

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  plan: string;
  is_active: number;
  owner_email: string;
  currency: string;
  created_at: string;
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [statsRes, tenantsRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminTenants(1, 50, search || undefined)
      ]);
      setStats(statsRes.data as unknown as PlatformStats);
      setTenants(tenantsRes.data as unknown as TenantRow[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [search]);

  const toggleTenant = async (id: string) => {
    try {
      await api.toggleTenantActive(id);
      toast.success('Tenant status updated');
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update');
    }
  };

  const updatePlan = async (id: string, plan: string) => {
    try {
      await api.updateTenantPlan(id, plan);
      toast.success('Plan updated');
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update plan');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-indigo-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-8 w-8 text-amber-400" />
          <div>
            <h1 className="text-xl font-bold">PhantomPay Admin</h1>
            <p className="text-indigo-300 text-sm">Platform Control Center</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-indigo-300">{user?.email}</span>
          <button onClick={logout} className="flex items-center gap-1 text-sm hover:text-amber-400 transition">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Businesses', value: stats?.totalTenants ?? 0, icon: Building2, color: 'bg-indigo-500' },
            { label: 'Total Users', value: stats?.totalUsers ?? 0, icon: Users, color: 'bg-purple-500' },
            { label: 'Transactions', value: stats?.totalTransactions ?? 0, icon: ArrowRightLeft, color: 'bg-blue-500' },
            { label: 'Platform Revenue', value: `$${(stats?.totalPlatformRevenue ?? 0).toLocaleString()}`, icon: DollarSign, color: 'bg-green-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500">{label}</span>
                <div className={`${color} p-2 rounded-lg`}>
                  <Icon className="h-4 w-4 text-white" />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
          ))}
        </div>

        {/* Plan Distribution */}
        {stats && (
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-8">
            <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" /> Plan Distribution
            </h3>
            <div className="grid grid-cols-3 gap-4">
              {[
                { plan: 'Starter', count: stats.tenantsByPlan.starter, color: 'bg-blue-100 text-blue-800' },
                { plan: 'Pro', count: stats.tenantsByPlan.pro, color: 'bg-purple-100 text-purple-800' },
                { plan: 'Enterprise', count: stats.tenantsByPlan.enterprise, color: 'bg-amber-100 text-amber-800' },
              ].map(({ plan, count, color }) => (
                <div key={plan} className={`${color} rounded-xl p-4 text-center`}>
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-sm font-medium">{plan}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tenants Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900">Businesses</h3>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search businesses..."
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Business</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Owner</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Plan</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Created</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map(t => (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{t.name}</div>
                      <div className="text-xs text-gray-400">{t.slug}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{t.owner_email}</td>
                    <td className="px-6 py-4">
                      <select
                        value={t.plan}
                        onChange={e => updatePlan(t.id, e.target.value)}
                        className="text-sm border border-gray-200 rounded-lg px-2 py-1"
                      >
                        <option value="starter">Starter</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${t.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {t.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(t.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => toggleTenant(t.id)}
                        className={`text-xs font-medium px-3 py-1 rounded-lg ${t.is_active ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-green-50 text-green-600 hover:bg-green-100'}`}
                      >
                        {t.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
                {tenants.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                      No businesses found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
