import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { initializeDatabase } from './config/database';
import db from './config/database';
import authRoutes from './routes/auth';
import tenantRoutes from './routes/tenants';
import walletRoutes from './routes/wallets';
import transactionRoutes from './routes/transactions';
import adminRoutes from './routes/admin';

const app = express();
const PORT = parseInt(process.env.PORT || '4000', 10);

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { success: false, error: 'Too many requests, please try again later' }
});
app.use('/api/', limiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      service: 'PhantomPay API',
      version: '1.0.0',
      status: 'running',
      timestamp: new Date().toISOString()
    }
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/wallets', walletRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/admin', adminRoutes);

// Initialize database and seed super admin
async function bootstrap(): Promise<void> {
  initializeDatabase();

  // Create PhantomPay system tenant and super admin if they don't exist
  const systemTenant = db.prepare("SELECT id FROM tenants WHERE slug = 'phantompay-system'").get();

  if (!systemTenant) {
    const tenantId = uuidv4();
    const userId = uuidv4();
    const walletId = uuidv4();
    const email = process.env.SUPER_ADMIN_EMAIL || 'admin@phantompay.app';
    const password = process.env.SUPER_ADMIN_PASSWORD || 'changeme123';
    const passwordHash = await bcrypt.hash(password, 12);

    const seed = db.transaction(() => {
      db.prepare(`
        INSERT INTO tenants (id, name, slug, plan, owner_email, primary_color, secondary_color, accent_color)
        VALUES (?, 'PhantomPay', 'phantompay-system', 'enterprise', ?, '#4F46E5', '#7C3AED', '#F59E0B')
      `).run(tenantId, email);

      db.prepare(`
        INSERT INTO users (id, tenant_id, email, password_hash, display_name, role)
        VALUES (?, ?, ?, ?, 'Super Admin', 'super_admin')
      `).run(userId, tenantId, email, passwordHash);

      db.prepare(`
        INSERT INTO wallets (id, user_id, tenant_id)
        VALUES (?, ?, ?)
      `).run(walletId, userId, tenantId);
    });

    seed();
    console.log(`Super admin created: ${email}`);
  }

  app.listen(PORT, () => {
    console.log(`PhantomPay API running on http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });
}

bootstrap().catch(console.error);

export default app;
