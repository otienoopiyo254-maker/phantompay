import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/auth';
import { Tenant } from '../types';

const router = Router();

// Get tenant branding (public - used by white-label apps)
router.get('/branding/:slug', (req: AuthRequest, res: Response) => {
  const tenant = db.prepare(`
    SELECT id, name, slug, logo_url, primary_color, secondary_color, accent_color, currency, country
    FROM tenants WHERE slug = ? AND is_active = 1
  `).get(req.params.slug) as Tenant | undefined;

  if (!tenant) {
    res.status(404).json({ success: false, error: 'Business not found' });
    return;
  }

  res.json({ success: true, data: tenant });
});

// Get current tenant details (authenticated)
router.get('/current', authenticate, (req: AuthRequest, res: Response) => {
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(req.user!.tenantId) as Tenant | undefined;
  if (!tenant) {
    res.status(404).json({ success: false, error: 'Tenant not found' });
    return;
  }

  // Remove api_key from response unless tenant_admin
  const data = { ...tenant };
  if (req.user!.role !== 'tenant_admin' && req.user!.role !== 'super_admin') {
    data.api_key = null;
  }

  res.json({ success: true, data });
});

// Update tenant branding (tenant_admin only)
router.put('/branding', authenticate, requireRole('tenant_admin', 'super_admin'), (req: AuthRequest, res: Response) => {
  const { name, logo_url, primary_color, secondary_color, accent_color } = req.body;

  const updates: string[] = [];
  const values: unknown[] = [];

  if (name !== undefined) { updates.push('name = ?'); values.push(name); }
  if (logo_url !== undefined) { updates.push('logo_url = ?'); values.push(logo_url); }
  if (primary_color !== undefined) { updates.push('primary_color = ?'); values.push(primary_color); }
  if (secondary_color !== undefined) { updates.push('secondary_color = ?'); values.push(secondary_color); }
  if (accent_color !== undefined) { updates.push('accent_color = ?'); values.push(accent_color); }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: 'No fields to update' });
    return;
  }

  updates.push("updated_at = datetime('now')");
  values.push(req.user!.tenantId);

  db.prepare(`UPDATE tenants SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(req.user!.tenantId);
  res.json({ success: true, data: tenant, message: 'Branding updated' });
});

// Get tenant users (tenant_admin only)
router.get('/users', authenticate, requireRole('tenant_admin', 'super_admin'), (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;

  const users = db.prepare(`
    SELECT u.id, u.email, u.display_name, u.phone_number, u.role, u.premium_tier,
           u.kyc_verified, u.is_active, u.created_at,
           w.balance, w.currency
    FROM users u
    LEFT JOIN wallets w ON w.user_id = u.id
    WHERE u.tenant_id = ?
    ORDER BY u.created_at DESC
    LIMIT ? OFFSET ?
  `).all(req.user!.tenantId, limit, offset);

  const total = db.prepare('SELECT COUNT(*) as count FROM users WHERE tenant_id = ?').get(req.user!.tenantId) as { count: number };

  res.json({ success: true, data: users, total: total.count, page, limit });
});

// Get tenant stats (tenant_admin only)
router.get('/stats', authenticate, requireRole('tenant_admin', 'super_admin'), (req: AuthRequest, res: Response) => {
  const tenantId = req.user!.tenantId;

  const userStats = db.prepare(`
    SELECT
      COUNT(*) as total_users,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_users
    FROM users WHERE tenant_id = ?
  `).get(tenantId) as { total_users: number; active_users: number };

  const txStats = db.prepare(`
    SELECT
      COUNT(*) as total_transactions,
      COALESCE(SUM(amount), 0) as total_volume,
      COALESCE(SUM(fee), 0) as total_fees
    FROM transactions WHERE tenant_id = ? AND status = 'completed'
  `).get(tenantId) as { total_transactions: number; total_volume: number; total_fees: number };

  const walletStats = db.prepare(`
    SELECT COUNT(*) as total_wallets, COALESCE(SUM(balance), 0) as total_balance
    FROM wallets WHERE tenant_id = ?
  `).get(tenantId) as { total_wallets: number; total_balance: number };

  res.json({
    success: true,
    data: {
      totalUsers: userStats.total_users,
      activeUsers: userStats.active_users,
      totalTransactions: txStats.total_transactions,
      totalVolume: txStats.total_volume,
      totalFeesCollected: txStats.total_fees,
      totalWallets: walletStats.total_wallets,
      totalBalance: walletStats.total_balance
    }
  });
});

// Regenerate API key (tenant_admin only)
router.post('/regenerate-api-key', authenticate, requireRole('tenant_admin'), (req: AuthRequest, res: Response) => {
  const newApiKey = `pp_${uuidv4().replace(/-/g, '')}`;
  db.prepare("UPDATE tenants SET api_key = ?, updated_at = datetime('now') WHERE id = ?").run(newApiKey, req.user!.tenantId);
  res.json({ success: true, data: { apiKey: newApiKey }, message: 'API key regenerated' });
});

export default router;
