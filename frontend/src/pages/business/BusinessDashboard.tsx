import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { Palette, Users, ArrowRightLeft, DollarSign, LogOut, Key, Settings, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

interface TenantStats {
  totalUsers: number;
  activeUsers: number;
  totalTransactions: number;
  totalVolume: number;
  totalFeesCollected: number;
  totalWallets: number;
  totalBalance: number;
}

interface TenantUser {
  id: string;
  email: string;
  display_name: string;
  role: string;
  premium_tier: string;
  is_active: number;
  balance: number;
  currency: string;
  created_at: string;
}

type Tab = 'overview' | 'users' | 'branding' | 'settings';

export default function BusinessDashboard() {
  const { user, logout, refreshUser } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<TenantStats | null>(null);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Branding form state
  const [brandName, setBrandName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [secondaryColor, setSecondaryColor] = useState('#7C3AED');
  const [accentColor, setAccentColor] = useState('#F59E0B');

  const fetchData = async () => {
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.getTenantStats(),
        api.getTenantUsers()
      ]);
      setStats(statsRes.data as unknown as TenantStats);
      setUsers(usersRes.data as unknown as TenantUser[]);

      // Set branding defaults from user context
      if (user) {
        setBrandName(user.tenantName);
        setPrimaryColor(user.tenantColors.primary);
        setSecondaryColor(user.tenantColors.secondary);
        setAccentColor(user.tenantColors.accent);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const saveBranding = async () => {
    try {
      await api.updateBranding({
        name: brandName,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        accent_color: accentColor
      });
      toast.success('Branding updated!');
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update branding');
    }
  };

  const regenerateKey = async () => {
    try {
      const res = await api.regenerateApiKey();
      toast.success(`New API Key: ${res.data?.apiKey}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to regenerate key');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const tenantColor = user?.tenantColors.primary || '#4F46E5';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar with tenant branding */}
      <header className="text-white px-6 py-4 flex items-center justify-between" style={{ backgroundColor: tenantColor }}>
        <div className="flex items-center gap-3">
          {user?.tenantLogo ? (
            <img src={user.tenantLogo} alt="" className="h-10 w-10 rounded-full" />
          ) : (
            <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold">
              {user?.tenantName?.[0] || 'P'}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold">{user?.tenantName}</h1>
            <p className="text-white/70 text-sm">Business Dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/70">{user?.email}</span>
          <button onClick={logout} className="flex items-center gap-1 text-sm hover:text-amber-400 transition">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="border-b border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 flex gap-1">
          {([
            { id: 'overview' as Tab, label: 'Overview', icon: TrendingUp },
            { id: 'users' as Tab, label: 'Users', icon: Users },
            { id: 'branding' as Tab, label: 'Branding', icon: Palette },
            { id: 'settings' as Tab, label: 'Settings', icon: Settings },
          ]).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition ${
                tab === id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Overview Tab */}
        {tab === 'overview' && stats && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'bg-indigo-500' },
                { label: 'Transactions', value: stats.totalTransactions, icon: ArrowRightLeft, color: 'bg-blue-500' },
                { label: 'Volume', value: `${stats.totalVolume.toLocaleString()}`, icon: TrendingUp, color: 'bg-purple-500' },
                { label: 'Fees Earned', value: `${stats.totalFeesCollected.toLocaleString()}`, icon: DollarSign, color: 'bg-green-500' },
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

            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Quick Start</h3>
              <p className="text-gray-500 mb-4">Share this link with your users to sign up for your payment platform:</p>
              <div className="bg-gray-50 rounded-lg p-4 font-mono text-sm break-all">
                {window.location.origin}/join/{user?.tenantSlug}
              </div>
            </div>
          </>
        )}

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">Your Users ({users.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">User</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Role</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Balance</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Tier</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{u.display_name || 'No name'}</div>
                        <div className="text-xs text-gray-400">{u.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          u.role === 'tenant_admin' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'
                        }`}>{u.role}</span>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {u.currency} {(u.balance || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 capitalize">{u.premium_tier}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                        No users yet. Share your signup link to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Branding Tab */}
        {tab === 'branding' && (
          <div className="max-w-2xl">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
              <h3 className="text-lg font-bold text-gray-900 mb-6">Customize Your Brand</h3>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Business Name</label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={e => setBrandName(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Primary Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="h-10 w-10 rounded cursor-pointer" />
                      <input type="text" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Secondary Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} className="h-10 w-10 rounded cursor-pointer" />
                      <input type="text" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Accent Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)} className="h-10 w-10 rounded cursor-pointer" />
                      <input type="text" value={accentColor} onChange={e => setAccentColor(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono" />
                    </div>
                  </div>
                </div>
                <button onClick={saveBranding} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition">
                  Save Branding
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Preview</h3>
              <div className="rounded-xl overflow-hidden border border-gray-200">
                <div className="p-4 text-white" style={{ backgroundColor: primaryColor }}>
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ backgroundColor: accentColor, color: '#000' }}>
                      {brandName?.[0] || 'P'}
                    </div>
                    <span className="font-bold">{brandName || 'Your Brand'}</span>
                  </div>
                </div>
                <div className="p-6 bg-gray-50">
                  <p className="text-gray-500 text-sm mb-3">Wallet Balance</p>
                  <p className="text-3xl font-bold text-gray-900">KES 0.00</p>
                  <div className="flex gap-2 mt-4">
                    <button className="px-4 py-2 rounded-lg text-white text-sm font-medium" style={{ backgroundColor: primaryColor }}>Send</button>
                    <button className="px-4 py-2 rounded-lg text-white text-sm font-medium" style={{ backgroundColor: secondaryColor }}>Deposit</button>
                    <button className="px-4 py-2 rounded-lg text-sm font-medium" style={{ backgroundColor: accentColor, color: '#000' }}>Withdraw</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {tab === 'settings' && (
          <div className="max-w-2xl space-y-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-2">API Access</h3>
              <p className="text-sm text-gray-500 mb-4">Use your API key to integrate PhantomPay into your existing systems.</p>
              <button onClick={regenerateKey} className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-medium rounded-lg transition">
                <Key className="h-4 w-4" /> Regenerate API Key
              </button>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Plan Details</h3>
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-sm font-medium capitalize">
                  {user?.tenantPlan} Plan
                </span>
                <span className="text-sm text-gray-500">Tenant ID: {user?.tenantSlug}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
