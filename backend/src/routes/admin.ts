import { Router, Response } from 'express';
import db from '../config/database';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { Tenant, TenantPlan } from '../types';

const router = Router();

// All routes require super_admin
router.use(authenticate, requireRole('super_admin'));

// Get all tenants
router.get('/tenants', (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  const search = req.query.search as string;

  let query = 'SELECT * FROM tenants';
  const params: unknown[] = [];

  if (search) {
    query += ' WHERE name LIKE ? OR slug LIKE ? OR owner_email LIKE ?';
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const tenants = db.prepare(query).all(...params);

  let countQuery = 'SELECT COUNT(*) as count FROM tenants';
  const countParams: unknown[] = [];
  if (search) {
    countQuery += ' WHERE name LIKE ? OR slug LIKE ? OR owner_email LIKE ?';
    const searchTerm = `%${search}%`;
    countParams.push(searchTerm, searchTerm, searchTerm);
  }

  const total = db.prepare(countQuery).get(...countParams) as { count: number };

  res.json({ success: true, data: tenants, total: total.count, page, limit });
});

// Get platform-wide stats
router.get('/stats', (req: AuthRequest, res: Response) => {
  const tenantStats = db.prepare(`
    SELECT
      COUNT(*) as total_tenants,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_tenants,
      SUM(CASE WHEN plan = 'starter' THEN 1 ELSE 0 END) as starter_count,
      SUM(CASE WHEN plan = 'pro' THEN 1 ELSE 0 END) as pro_count,
      SUM(CASE WHEN plan = 'enterprise' THEN 1 ELSE 0 END) as enterprise_count
    FROM tenants
  `).get() as {
    total_tenants: number;
    active_tenants: number;
    starter_count: number;
    pro_count: number;
    enterprise_count: number;
  };

  const userStats = db.prepare('SELECT COUNT(*) as total_users FROM users').get() as { total_users: number };

  const txStats = db.prepare(`
    SELECT
      COUNT(*) as total_transactions,
      COALESCE(SUM(amount), 0) as total_volume,
      COALESCE(SUM(fee), 0) as total_fees
    FROM transactions WHERE status = 'completed'
  `).get() as { total_transactions: number; total_volume: number; total_fees: number };

  const revenueStats = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_platform_revenue
    FROM platform_revenue
  `).get() as { total_platform_revenue: number };

  res.json({
    success: true,
    data: {
      totalTenants: tenantStats.total_tenants,
      activeTenants: tenantStats.active_tenants,
      totalUsers: userStats.total_users,
      totalTransactions: txStats.total_transactions,
      totalVolume: txStats.total_volume,
      totalPlatformFees: txStats.total_fees,
      totalPlatformRevenue: revenueStats.total_platform_revenue,
      tenantsByPlan: {
        starter: tenantStats.starter_count,
        pro: tenantStats.pro_count,
        enterprise: tenantStats.enterprise_count
      }
    }
  });
});

// Get single tenant details with stats
router.get('/tenants/:id', (req: AuthRequest, res: Response) => {
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(req.params.id) as Tenant | undefined;
  if (!tenant) {
    res.status(404).json({ success: false, error: 'Tenant not found' });
    return;
  }

  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE tenant_id = ?) as total_users,
      (SELECT COUNT(*) FROM transactions WHERE tenant_id = ? AND status = 'completed') as total_transactions,
      (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE tenant_id = ? AND status = 'completed') as total_volume,
      (SELECT COALESCE(SUM(fee), 0) FROM transactions WHERE tenant_id = ? AND status = 'completed') as total_fees,
      (SELECT COALESCE(SUM(balance), 0) FROM wallets WHERE tenant_id = ?) as total_balance
  `).get(tenant.id, tenant.id, tenant.id, tenant.id, tenant.id);

  res.json({ success: true, data: { tenant, stats } });
});

// Update tenant plan
router.put('/tenants/:id/plan', (req: AuthRequest, res: Response) => {
  const { plan } = req.body;
  const validPlans: TenantPlan[] = ['starter', 'pro', 'enterprise'];

  if (!validPlans.includes(plan)) {
    res.status(400).json({ success: false, error: 'Invalid plan' });
    return;
  }

  db.prepare("UPDATE tenants SET plan = ?, updated_at = datetime('now') WHERE id = ?").run(plan, req.params.id);
  res.json({ success: true, message: 'Plan updated' });
});

// Toggle tenant active status
router.put('/tenants/:id/toggle-active', (req: AuthRequest, res: Response) => {
  const tenant = db.prepare('SELECT is_active FROM tenants WHERE id = ?').get(req.params.id) as { is_active: number } | undefined;
  if (!tenant) {
    res.status(404).json({ success: false, error: 'Tenant not found' });
    return;
  }

  const newStatus = tenant.is_active ? 0 : 1;
  db.prepare("UPDATE tenants SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, req.params.id);
  res.json({ success: true, message: `Tenant ${newStatus ? 'activated' : 'deactivated'}` });
});

// Get platform revenue records
router.get('/revenue', (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = (page - 1) * limit;

  const records = db.prepare(`
    SELECT pr.*, t.name as tenant_name, t.slug as tenant_slug
    FROM platform_revenue pr
    JOIN tenants t ON pr.tenant_id = t.id
    ORDER BY pr.created_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  const total = db.prepare('SELECT COUNT(*) as count FROM platform_revenue').get() as { count: number };

  const summary = db.prepare(`
    SELECT
      type,
      COUNT(*) as count,
      COALESCE(SUM(amount), 0) as total_amount
    FROM platform_revenue
    GROUP BY type
  `).all();

  res.json({ success: true, data: { records, summary }, total: total.count, page, limit });
});

export default router;
