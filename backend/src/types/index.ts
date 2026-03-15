// ============================================
// PhantomPay Core Types
// Multi-tenant fintech SaaS type definitions
// ============================================

export type TenantPlan = 'starter' | 'pro' | 'enterprise';
export type UserRole = 'super_admin' | 'tenant_admin' | 'user';
export type TransactionType = 'send' | 'receive' | 'deposit' | 'withdrawal' | 'airtime' | 'data' | 'loan_disbursement' | 'loan_repayment' | 'savings_deposit' | 'savings_withdrawal' | 'fee';
export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'cancelled';
export type LoanStatus = 'active' | 'repaid' | 'overdue' | 'defaulted';
export type SavingsStatus = 'active' | 'matured' | 'withdrawn';
export type PremiumTier = 'basic' | 'plus' | 'vip';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  plan: TenantPlan;
  is_active: boolean;
  owner_email: string;
  currency: string;
  country: string;
  webhook_url: string | null;
  api_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  display_name: string;
  phone_number: string | null;
  role: UserRole;
  premium_tier: PremiumTier;
  kyc_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  tenant_id: string;
  balance: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  wallet_id: string;
  tenant_id: string;
  type: TransactionType;
  amount: number;
  fee: number;
  net_amount: number;
  status: TransactionStatus;
  description: string;
  recipient_email: string | null;
  sender_email: string | null;
  reference: string;
  metadata: string | null;
  created_at: string;
}

export interface SavingsAccount {
  id: string;
  user_id: string;
  tenant_id: string;
  principal: number;
  lock_period_months: number;
  annual_interest_rate: number;
  start_date: string;
  maturity_date: string;
  status: SavingsStatus;
  current_value: number;
  earned_interest: number;
  created_at: string;
}

export interface Loan {
  id: string;
  user_id: string;
  tenant_id: string;
  savings_account_id: string;
  amount: number;
  interest_rate: number;
  total_repayment: number;
  repaid_amount: number;
  remaining_amount: number;
  disbursement_date: string;
  due_date: string;
  status: LoanStatus;
  created_at: string;
}

export interface TenantStats {
  total_users: number;
  active_users: number;
  total_transactions: number;
  total_volume: number;
  total_fees_collected: number;
  total_wallets: number;
  total_balance: number;
}

export interface AdminStats {
  total_tenants: number;
  active_tenants: number;
  total_users: number;
  total_transactions: number;
  total_volume: number;
  total_platform_fees: number;
  tenants_by_plan: Record<TenantPlan, number>;
}

// API types
export interface AuthPayload {
  userId: string;
  tenantId: string;
  role: UserRole;
  email: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  limit: number;
}
