const API_BASE = '/api';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  total?: number;
  page?: number;
  limit?: number;
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('pp_token', token);
    } else {
      localStorage.removeItem('pp_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('pp_token');
    }
    return this.token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.error || `Request failed with status ${res.status}`);
    }

    return json;
  }

  // Auth
  async registerBusiness(data: { businessName: string; email: string; password: string; displayName?: string; currency?: string; country?: string }) {
    return this.request<{ token: string; tenant: { id: string; name: string; slug: string; apiKey: string }; user: { id: string; email: string; role: string } }>('/auth/register-business', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async registerUser(data: { email: string; password: string; displayName?: string; phoneNumber?: string; tenantSlug: string }) {
    return this.request<{ token: string; user: { id: string; email: string; role: string } }>('/auth/register-user', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async login(data: { email: string; password: string; tenantSlug?: string }) {
    return this.request<{ token: string; user: Record<string, unknown> }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async getMe() {
    return this.request<Record<string, unknown>>('/auth/me');
  }

  // Tenants
  async getTenantBranding(slug: string) {
    return this.request<Record<string, unknown>>(`/tenants/branding/${slug}`);
  }

  async getCurrentTenant() {
    return this.request<Record<string, unknown>>('/tenants/current');
  }

  async updateBranding(data: { name?: string; logo_url?: string; primary_color?: string; secondary_color?: string; accent_color?: string }) {
    return this.request<Record<string, unknown>>('/tenants/branding', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async getTenantUsers(page = 1, limit = 20) {
    return this.request<Record<string, unknown>[]>(`/tenants/users?page=${page}&limit=${limit}`);
  }

  async getTenantStats() {
    return this.request<Record<string, unknown>>('/tenants/stats');
  }

  async regenerateApiKey() {
    return this.request<{ apiKey: string }>('/tenants/regenerate-api-key', { method: 'POST' });
  }

  // Wallets
  async getBalance() {
    return this.request<{ id: string; balance: number; currency: string; premiumTier: string }>('/wallets/balance');
  }

  async getFeeEstimate(amount: number, type: string) {
    return this.request<{ totalFee: number; netAmount: number; totalAmount: number; premiumDiscount: number }>(`/wallets/fee-estimate?amount=${amount}&type=${type}`);
  }

  async deposit(amount: number, method: string) {
    return this.request<{ transactionId: string; reference: string; amount: number; newBalance: number }>('/wallets/deposit', {
      method: 'POST',
      body: JSON.stringify({ amount, method })
    });
  }

  async sendMoney(amount: number, recipientEmail: string, description: string) {
    return this.request<{ transactionId: string; reference: string; amount: number; fee: number; newBalance: number }>('/wallets/send', {
      method: 'POST',
      body: JSON.stringify({ amount, recipientEmail, description })
    });
  }

  async withdraw(amount: number, method: string) {
    return this.request<{ transactionId: string; reference: string; amount: number; fee: number; netAmount: number; newBalance: number }>('/wallets/withdraw', {
      method: 'POST',
      body: JSON.stringify({ amount, method })
    });
  }

  // Transactions
  async getTransactions(page = 1, limit = 20, type?: string) {
    let url = `/transactions?page=${page}&limit=${limit}`;
    if (type) url += `&type=${type}`;
    return this.request<Record<string, unknown>[]>(url);
  }

  async getTransactionSummary(period = 'month') {
    return this.request<Record<string, unknown>>(`/transactions/summary/tenant?period=${period}`);
  }

  // Admin (super_admin only)
  async getAdminTenants(page = 1, limit = 20, search?: string) {
    let url = `/admin/tenants?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return this.request<Record<string, unknown>[]>(url);
  }

  async getAdminStats() {
    return this.request<Record<string, unknown>>('/admin/stats');
  }

  async getAdminTenantDetail(id: string) {
    return this.request<Record<string, unknown>>(`/admin/tenants/${id}`);
  }

  async updateTenantPlan(id: string, plan: string) {
    return this.request<void>(`/admin/tenants/${id}/plan`, {
      method: 'PUT',
      body: JSON.stringify({ plan })
    });
  }

  async toggleTenantActive(id: string) {
    return this.request<void>(`/admin/tenants/${id}/toggle-active`, { method: 'PUT' });
  }

  async getAdminRevenue(page = 1, limit = 50) {
    return this.request<Record<string, unknown>>(`/admin/revenue?page=${page}&limit=${limit}`);
  }
}

export const api = new ApiClient();
export default api;
