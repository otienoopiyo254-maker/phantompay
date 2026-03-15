import Database, { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DATABASE_PATH || './data/phantompay.db';

// Ensure data directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db: DatabaseType = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    -- Tenants (businesses using PhantomPay)
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      logo_url TEXT,
      primary_color TEXT NOT NULL DEFAULT '#4F46E5',
      secondary_color TEXT NOT NULL DEFAULT '#7C3AED',
      accent_color TEXT NOT NULL DEFAULT '#F59E0B',
      plan TEXT NOT NULL DEFAULT 'starter' CHECK(plan IN ('starter', 'pro', 'enterprise')),
      is_active INTEGER NOT NULL DEFAULT 1,
      owner_email TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'KES',
      country TEXT NOT NULL DEFAULT 'KE',
      webhook_url TEXT,
      api_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Users (belong to a tenant)
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL DEFAULT '',
      phone_number TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('super_admin', 'tenant_admin', 'user')),
      premium_tier TEXT NOT NULL DEFAULT 'basic' CHECK(premium_tier IN ('basic', 'plus', 'vip')),
      kyc_verified INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(tenant_id, email),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
    );

    -- Wallets
    CREATE TABLE IF NOT EXISTS wallets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'KES',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
    );

    -- Transactions
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('send', 'receive', 'deposit', 'withdrawal', 'airtime', 'data', 'loan_disbursement', 'loan_repayment', 'savings_deposit', 'savings_withdrawal', 'fee')),
      amount REAL NOT NULL,
      fee REAL NOT NULL DEFAULT 0,
      net_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'completed', 'failed', 'cancelled')),
      description TEXT NOT NULL DEFAULT '',
      recipient_email TEXT,
      sender_email TEXT,
      reference TEXT NOT NULL,
      metadata TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    );

    -- Savings accounts
    CREATE TABLE IF NOT EXISTS savings_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      principal REAL NOT NULL,
      lock_period_months INTEGER NOT NULL,
      annual_interest_rate REAL NOT NULL,
      start_date TEXT NOT NULL,
      maturity_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'matured', 'withdrawn')),
      current_value REAL NOT NULL,
      earned_interest REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    );

    -- Loans
    CREATE TABLE IF NOT EXISTS loans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      savings_account_id TEXT NOT NULL,
      amount REAL NOT NULL,
      interest_rate REAL NOT NULL,
      total_repayment REAL NOT NULL,
      repaid_amount REAL NOT NULL DEFAULT 0,
      remaining_amount REAL NOT NULL,
      disbursement_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'repaid', 'overdue', 'defaulted')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id),
      FOREIGN KEY (savings_account_id) REFERENCES savings_accounts(id)
    );

    -- Platform revenue tracking
    CREATE TABLE IF NOT EXISTS platform_revenue (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      transaction_id TEXT,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    );

    -- Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(tenant_id, email);
    CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets(user_id);
    CREATE INDEX IF NOT EXISTS idx_wallets_tenant ON wallets(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_wallet ON transactions(wallet_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_tenant ON transactions(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at);
    CREATE INDEX IF NOT EXISTS idx_savings_user ON savings_accounts(user_id);
    CREATE INDEX IF NOT EXISTS idx_loans_user ON loans(user_id);
    CREATE INDEX IF NOT EXISTS idx_tenants_slug ON tenants(slug);
    CREATE INDEX IF NOT EXISTS idx_tenants_api_key ON tenants(api_key);
  `);
}

export default db;
