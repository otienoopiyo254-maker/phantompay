import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import db from '../config/database';
import { Tenant } from '../types';

export interface TenantRequest extends AuthRequest {
  tenant?: Tenant;
}

export function resolveTenant(req: TenantRequest, res: Response, next: NextFunction): void {
  // Tenant can be identified by: header, subdomain, or from the user's JWT
  const tenantSlug = req.headers['x-tenant-slug'] as string;
  const tenantId = req.user?.tenantId;

  let tenant: Tenant | undefined;

  if (tenantSlug) {
    tenant = db.prepare('SELECT * FROM tenants WHERE slug = ? AND is_active = 1').get(tenantSlug) as Tenant | undefined;
  } else if (tenantId) {
    tenant = db.prepare('SELECT * FROM tenants WHERE id = ? AND is_active = 1').get(tenantId) as Tenant | undefined;
  }

  if (!tenant) {
    res.status(404).json({ success: false, error: 'Tenant not found or inactive' });
    return;
  }

  req.tenant = tenant;
  next();
}

export function optionalTenant(req: TenantRequest, _res: Response, next: NextFunction): void {
  const tenantSlug = req.headers['x-tenant-slug'] as string;
  const tenantId = req.user?.tenantId;

  if (tenantSlug) {
    req.tenant = db.prepare('SELECT * FROM tenants WHERE slug = ? AND is_active = 1').get(tenantSlug) as Tenant | undefined;
  } else if (tenantId) {
    req.tenant = db.prepare('SELECT * FROM tenants WHERE id = ? AND is_active = 1').get(tenantId) as Tenant | undefined;
  }

  next();
}
