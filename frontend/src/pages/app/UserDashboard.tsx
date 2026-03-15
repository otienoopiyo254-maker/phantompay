import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { Send, Download, Upload, ArrowRightLeft, LogOut, Wallet, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

type View = 'home' | 'send' | 'deposit' | 'withdraw' | 'transactions';

interface TransactionRow {
  id: string;
  type: string;
  amount: number;
  fee: number;
  net_amount: number;
  status: string;
  description: string;
  recipient_email: string | null;
  sender_email: string | null;
  reference: string;
  created_at: string;
}

export default function UserDashboard() {
  const { user, logout, refreshUser } = useAuth();
  const [view, setView] = useState<View>('home');
  const [balance, setBalance] = useState(user?.wallet.balance || 0);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);

  // Form states
  const [sendAmount, setSendAmount] = useState('');
  const [sendEmail, setSendEmail] = useState('');
  const [sendDesc, setSendDesc] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [processing, setProcessing] = useState(false);

  const tenantPrimary = user?.tenantColors.primary || '#4F46E5';
  const tenantSecondary = user?.tenantColors.secondary || '#7C3AED';
  const tenantAccent = user?.tenantColors.accent || '#F59E0B';

  const fetchBalance = useCallback(async () => {
    try {
      const res = await api.getBalance();
      if (res.data) setBalance(res.data.balance);
    } catch { /* silent */ }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const res = await api.getTransactions(1, 20);
      setTransactions(res.data as unknown as TransactionRow[]);
    } catch { /* silent */ }
    finally { setLoadingTx(false); }
  }, []);

  useEffect(() => {
    fetchBalance();
    fetchTransactions();
  }, [fetchBalance, fetchTransactions]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await api.sendMoney(parseFloat(sendAmount), sendEmail, sendDesc);
      toast.success(`Sent! Ref: ${res.data?.reference}`);
      setBalance(res.data?.newBalance ?? balance);
      setSendAmount(''); setSendEmail(''); setSendDesc('');
      setView('home');
      fetchTransactions();
      refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed');
    } finally { setProcessing(false); }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await api.deposit(parseFloat(depositAmount), 'wallet');
      toast.success(`Deposited! Ref: ${res.data?.reference}`);
      setBalance(res.data?.newBalance ?? balance);
      setDepositAmount('');
      setView('home');
      fetchTransactions();
      refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Deposit failed');
    } finally { setProcessing(false); }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await api.withdraw(parseFloat(withdrawAmount), 'bank');
      toast.success(`Withdrawn! Ref: ${res.data?.reference}`);
      setBalance(res.data?.newBalance ?? balance);
      setWithdrawAmount('');
      setView('home');
      fetchTransactions();
      refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Withdrawal failed');
    } finally { setProcessing(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with tenant branding */}
      <header className="text-white px-6 py-4 flex items-center justify-between" style={{ backgroundColor: tenantPrimary }}>
        <div className="flex items-center gap-3">
          {user?.tenantLogo ? (
            <img src={user.tenantLogo} alt="" className="h-10 w-10 rounded-full" />
          ) : (
            <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold">
              {user?.tenantName?.[0] || 'P'}
            </div>
          )}
          <span className="text-xl font-bold">{user?.tenantName}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/70">{user?.displayName}</span>
          <button onClick={logout} className="flex items-center gap-1 text-sm hover:opacity-80 transition">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6">
        {/* Balance Card */}
        <div className="rounded-2xl p-6 text-white mb-6 shadow-lg" style={{ background: `linear-gradient(135deg, ${tenantPrimary}, ${tenantSecondary})` }}>
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="h-5 w-5 opacity-70" />
            <span className="text-sm opacity-70">Wallet Balance</span>
          </div>
          <p className="text-4xl font-bold mb-6">
            {user?.wallet.currency || 'KES'} {balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <div className="grid grid-cols-3 gap-3">
            <button onClick={() => setView('send')} className="flex flex-col items-center gap-1 py-3 rounded-xl bg-white/20 hover:bg-white/30 transition">
              <Send className="h-5 w-5" />
              <span className="text-xs font-medium">Send</span>
            </button>
            <button onClick={() => setView('deposit')} className="flex flex-col items-center gap-1 py-3 rounded-xl bg-white/20 hover:bg-white/30 transition">
              <Download className="h-5 w-5" />
              <span className="text-xs font-medium">Deposit</span>
            </button>
            <button onClick={() => setView('withdraw')} className="flex flex-col items-center gap-1 py-3 rounded-xl bg-white/20 hover:bg-white/30 transition">
              <Upload className="h-5 w-5" />
              <span className="text-xs font-medium">Withdraw</span>
            </button>
          </div>
        </div>

        {/* Home / Transaction List */}
        {view === 'home' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <Clock className="h-4 w-4" /> Recent Activity
              </h3>
              <button onClick={() => setView('transactions')} className="text-sm font-medium" style={{ color: tenantPrimary }}>
                View All
              </button>
            </div>
            {loadingTx ? (
              <div className="p-8 flex justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-t-transparent" style={{ borderColor: `${tenantPrimary}40`, borderTopColor: 'transparent' }} />
              </div>
            ) : transactions.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <ArrowRightLeft className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>No transactions yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {transactions.slice(0, 5).map(tx => (
                  <div key={tx.id} className="px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`h-9 w-9 rounded-full flex items-center justify-center text-white ${
                        tx.type === 'receive' || tx.type === 'deposit' ? 'bg-green-500' : 'bg-red-500'
                      }`}>
                        {tx.type === 'receive' || tx.type === 'deposit' ? <Download className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 capitalize">{tx.type}</p>
                        <p className="text-xs text-gray-400">{tx.description}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${tx.type === 'receive' || tx.type === 'deposit' ? 'text-green-600' : 'text-red-600'}`}>
                        {tx.type === 'receive' || tx.type === 'deposit' ? '+' : '-'}{tx.amount.toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Send Money Form */}
        {view === 'send' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Send Money</h3>
              <button onClick={() => setView('home')} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
            </div>
            <form onSubmit={handleSend} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Email</label>
                <input type="email" value={sendEmail} onChange={e => setSendEmail(e.target.value)} required
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  placeholder="recipient@example.com" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                <input type="number" value={sendAmount} onChange={e => setSendAmount(e.target.value)} required min="1"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-2xl font-bold"
                  placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Note (optional)</label>
                <input type="text" value={sendDesc} onChange={e => setSendDesc(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  placeholder="What's this for?" />
              </div>
              <button type="submit" disabled={processing}
                className="w-full py-3 text-white font-bold rounded-lg transition disabled:opacity-50"
                style={{ backgroundColor: tenantPrimary }}>
                {processing ? 'Sending...' : 'Send Money'}
              </button>
            </form>
          </div>
        )}

        {/* Deposit Form */}
        {view === 'deposit' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Deposit Money</h3>
              <button onClick={() => setView('home')} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
            </div>
            <form onSubmit={handleDeposit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                <input type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} required min="1"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-2xl font-bold"
                  placeholder="0.00" />
              </div>
              <button type="submit" disabled={processing}
                className="w-full py-3 text-white font-bold rounded-lg transition disabled:opacity-50"
                style={{ backgroundColor: tenantPrimary }}>
                {processing ? 'Processing...' : 'Deposit'}
              </button>
            </form>
          </div>
        )}

        {/* Withdraw Form */}
        {view === 'withdraw' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Withdraw Money</h3>
              <button onClick={() => setView('home')} className="text-sm text-gray-500 hover:text-gray-700">Cancel</button>
            </div>
            <form onSubmit={handleWithdraw} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                <input type="number" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} required min="1"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-2xl font-bold"
                  placeholder="0.00" />
              </div>
              <button type="submit" disabled={processing}
                className="w-full py-3 text-white font-bold rounded-lg transition disabled:opacity-50"
                style={{ backgroundColor: tenantPrimary }}>
                {processing ? 'Processing...' : 'Withdraw'}
              </button>
            </form>
          </div>
        )}

        {/* Full Transaction History */}
        {view === 'transactions' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-900">All Transactions</h3>
              <button onClick={() => setView('home')} className="text-sm text-gray-500 hover:text-gray-700">Back</button>
            </div>
            <div className="divide-y divide-gray-50">
              {transactions.map(tx => (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-full flex items-center justify-center text-white ${
                      tx.type === 'receive' || tx.type === 'deposit' ? 'bg-green-500' : 'bg-red-500'
                    }`}>
                      {tx.type === 'receive' || tx.type === 'deposit' ? <Download className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900 capitalize">{tx.type}</p>
                      <p className="text-xs text-gray-400">{tx.description}</p>
                      {tx.fee > 0 && <p className="text-xs text-gray-400">Fee: {tx.fee.toLocaleString()}</p>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold ${tx.type === 'receive' || tx.type === 'deposit' ? 'text-green-600' : 'text-red-600'}`}>
                      {tx.type === 'receive' || tx.type === 'deposit' ? '+' : '-'}{tx.amount.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleString()}</p>
                    <p className="text-xs font-mono text-gray-300">{tx.reference}</p>
                  </div>
                </div>
              ))}
              {transactions.length === 0 && (
                <div className="p-8 text-center text-gray-400">No transactions yet</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
