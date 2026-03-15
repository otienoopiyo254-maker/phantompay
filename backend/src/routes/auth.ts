import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import db from '../config/database';
import { generateToken, authenticate, AuthRequest } from '../middleware/auth';
import { User, Tenant } from '../types';

const router = Router();

// Register a new business (tenant) + admin user
router.post('/register-business', async (req: AuthRequest, res: Response) => {
  try {
    const { businessName, email, password, displayName, currency, country } = req.body;

    if (!businessName || !email || !password) {
      res.status(400).json({ success: false, error: 'Business name, email, and password are required' });
      return;
    }

    // Create slug from business name
    const slug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    // Check if slug or email already exists
    const existingTenant = db.prepare('SELECT id FROM tenants WHERE slug = ?').get(slug);
    if (existingTenant) {
      res.status(409).json({ success: false, error: 'Business name already taken' });
      return;
    }

    const tenantId = uuidv4();
    const userId = uuidv4();
    const walletId = uuidv4();
    const apiKey = `pp_${uuidv4().replace(/-/g, '')}`;
    const passwordHash = await bcrypt.hash(password, 12);

    const insertTenant = db.prepare(`
      INSERT INTO tenants (id, name, slug, plan, owner_email, currency, country, api_key)
      VALUES (?, ?, ?, 'starter', ?, ?, ?, ?)
    `);

    const insertUser = db.prepare(`
      INSERT INTO users (id, tenant_id, email, password_hash, display_name, role)
      VALUES (?, ?, ?, ?, ?, 'tenant_admin')
    `);

    const insertWallet = db.prepare(`
      INSERT INTO wallets (id, user_id, tenant_id, currency)
      VALUES (?, ?, ?, ?)
    `);

    const transaction = db.transaction(() => {
      insertTenant.run(tenantId, businessName, slug, email, currency || 'KES', country || 'KE', apiKey);
      insertUser.run(userId, tenantId, email, passwordHash, displayName || businessName);
      insertWallet.run(walletId, userId, tenantId, currency || 'KES');
    });

    transaction();

    const token = generateToken({
      userId,
      tenantId,
      role: 'tenant_admin',
      email
    });

    res.status(201).json({
      success: true,
      data: {
        token,
        tenant: { id: tenantId, name: businessName, slug, apiKey },
        user: { id: userId, email, role: 'tenant_admin' }
      }
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    res.status(500).json({ success: false, error: message });
  }
});

// Login
router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const { email, password, tenantSlug } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Email and password are required' });
      return;
    }

    let user: (User & { tenant_name?: string; tenant_slug?: string }) | undefined;

    if (tenantSlug) {
      // Login to a specific tenant
      user = db.prepare(`
        SELECT u.*, t.name as tenant_name, t.slug as tenant_slug
        FROM users u
        JOIN tenants t ON u.tenant_id = t.id
        WHERE u.email = ? AND t.slug = ? AND u.is_active = 1 AND t.is_active = 1
      `).get(email, tenantSlug) as typeof user;
    } else {
      // Find user across tenants (super admin or single tenant user)
      user = db.prepare(`
        SELECT u.*, t.name as tenant_name, t.slug as tenant_slug
        FROM users u
        JOIN tenants t ON u.tenant_id = t.id
        WHERE u.email = ? AND u.is_active = 1 AND t.is_active = 1
        ORDER BY u.role ASC
        LIMIT 1
      `).get(email) as typeof user;
    }

    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const token = generateToken({
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      email: user.email
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
          role: user.role,
          premiumTier: user.premium_tier,
          tenantId: user.tenant_id,
          tenantName: user.tenant_name,
          tenantSlug: user.tenant_slug
        }
      }
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Login failed';
    res.status(500).json({ success: false, error: message });
  }
});

// Register a user within a tenant
router.post('/register-user', async (req: AuthRequest, res: Response) => {
  try {
    const { email, password, displayName, phoneNumber, tenantSlug } = req.body;

    if (!email || !password || !tenantSlug) {
      res.status(400).json({ success: false, error: 'Email, password, and tenant slug are required' });
      return;
    }

    const tenant = db.prepare('SELECT * FROM tenants WHERE slug = ? AND is_active = 1').get(tenantSlug) as Tenant | undefined;
    if (!tenant) {
      res.status(404).json({ success: false, error: 'Business not found' });
      return;
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE email = ? AND tenant_id = ?').get(email, tenant.id);
    if (existingUser) {
      res.status(409).json({ success: false, error: 'Email already registered' });
      return;
    }

    const userId = uuidv4();
    const walletId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 12);

    const insertUser = db.prepare(`
      INSERT INTO users (id, tenant_id, email, password_hash, display_name, phone_number, role)
      VALUES (?, ?, ?, ?, ?, ?, 'user')
    `);

    const insertWallet = db.prepare(`
      INSERT INTO wallets (id, user_id, tenant_id, currency)
      VALUES (?, ?, ?, ?)
    `);

    const txn = db.transaction(() => {
      insertUser.run(userId, tenant.id, email, passwordHash, displayName || '', phoneNumber || null);
      insertWallet.run(walletId, userId, tenant.id, tenant.currency);
    });

    txn();

    const token = generateToken({
      userId,
      tenantId: tenant.id,
      role: 'user',
      email
    });

    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: userId, email, role: 'user', displayName: displayName || '' }
      }
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    res.status(500).json({ success: false, error: message });
  }
});

// Get current user profile
router.get('/me', authenticate, (req: AuthRequest, res: Response) => {
  const user = db.prepare(`
    SELECT u.id, u.email, u.display_name, u.phone_number, u.role, u.premium_tier, u.kyc_verified,
           u.tenant_id, t.name as tenant_name, t.slug as tenant_slug, t.logo_url, t.primary_color,
           t.secondary_color, t.accent_color, t.plan as tenant_plan,
           w.id as wallet_id, w.balance, w.currency
    FROM users u
    JOIN tenants t ON u.tenant_id = t.id
    LEFT JOIN wallets w ON w.user_id = u.id
    WHERE u.id = ?
  `).get(req.user!.userId) as Record<string, unknown> | undefined;

  if (!user) {
    res.status(404).json({ success: false, error: 'User not found' });
    return;
  }

  res.json({
    success: true,
    data: {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      phoneNumber: user.phone_number,
      role: user.role,
      premiumTier: user.premium_tier,
      kycVerified: user.kyc_verified,
      tenantId: user.tenant_id,
      tenantName: user.tenant_name,
      tenantSlug: user.tenant_slug,
      tenantLogo: user.logo_url,
      tenantColors: {
        primary: user.primary_color,
        secondary: user.secondary_color,
        accent: user.accent_color
      },
      tenantPlan: user.tenant_plan,
      wallet: {
        id: user.wallet_id,
        balance: user.balance,
        currency: user.currency
      }
    }
  });
});

export default router;
