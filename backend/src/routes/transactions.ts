import { Router, Response } from 'express';
import db from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Get user transactions
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  const type = req.query.type as string;

  let query = `
    SELECT t.* FROM transactions t
    JOIN wallets w ON t.wallet_id = w.id
    WHERE w.user_id = ? AND t.tenant_id = ?
  `;
  const params: unknown[] = [req.user!.userId, req.user!.tenantId];

  if (type) {
    query += ' AND t.type = ?';
    params.push(type);
  }

  query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const transactions = db.prepare(query).all(...params);

  let countQuery = `
    SELECT COUNT(*) as count FROM transactions t
    JOIN wallets w ON t.wallet_id = w.id
    WHERE w.user_id = ? AND t.tenant_id = ?
  `;
  const countParams: unknown[] = [req.user!.userId, req.user!.tenantId];

  if (type) {
    countQuery += ' AND t.type = ?';
    countParams.push(type);
  }

  const total = db.prepare(countQuery).get(...countParams) as { count: number };

  res.json({ success: true, data: transactions, total: total.count, page, limit });
});

// Get single transaction
router.get('/:id', authenticate, (req: AuthRequest, res: Response) => {
  const transaction = db.prepare(`
    SELECT t.* FROM transactions t
    JOIN wallets w ON t.wallet_id = w.id
    WHERE t.id = ? AND w.user_id = ? AND t.tenant_id = ?
  `).get(req.params.id, req.user!.userId, req.user!.tenantId);

  if (!transaction) {
    res.status(404).json({ success: false, error: 'Transaction not found' });
    return;
  }

  res.json({ success: true, data: transaction });
});

// Get tenant transaction summary (tenant_admin)
router.get('/summary/tenant', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user!.role !== 'tenant_admin' && req.user!.role !== 'super_admin') {
    res.status(403).json({ success: false, error: 'Insufficient permissions' });
    return;
  }

  const period = req.query.period as string || 'month';
  let dateFilter = '';

  switch (period) {
    case 'today':
      dateFilter = "AND t.created_at >= date('now')";
      break;
    case 'week':
      dateFilter = "AND t.created_at >= date('now', '-7 days')";
      break;
    case 'month':
      dateFilter = "AND t.created_at >= date('now', '-30 days')";
      break;
    case 'year':
      dateFilter = "AND t.created_at >= date('now', '-365 days')";
      break;
  }

  const summary = db.prepare(`
    SELECT
      type,
      COUNT(*) as count,
      COALESCE(SUM(amount), 0) as total_amount,
      COALESCE(SUM(fee), 0) as total_fees,
      COALESCE(AVG(amount), 0) as avg_amount
    FROM transactions t
    WHERE t.tenant_id = ? AND t.status = 'completed' ${dateFilter}
    GROUP BY type
  `).all(req.user!.tenantId);

  const totals = db.prepare(`
    SELECT
      COUNT(*) as total_transactions,
      COALESCE(SUM(amount), 0) as total_volume,
      COALESCE(SUM(fee), 0) as total_fees
    FROM transactions t
    WHERE t.tenant_id = ? AND t.status = 'completed' ${dateFilter}
  `).get(req.user!.tenantId);

  res.json({ success: true, data: { byType: summary, totals } });
});

export default router;
