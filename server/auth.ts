import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  type Permission,
  SESSION_TTL_MS,
  type UserRole,
  hasPermission,
} from './config.ts';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function hashPassword(password: string, existingSalt?: string) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(db: DatabaseSync, userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const id = crypto.randomUUID();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);

  // Clean expired sessions opportunistically
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now.toISOString());

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, userId, tokenHash, expires.toISOString(), now.toISOString());

  return { token, expiresAt: expires.toISOString() };
}

export function revokeSession(db: DatabaseSync, tokenHash: string) {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function resolveBearerUser(db: DatabaseSync, authHeader?: string): { user: AuthUser; tokenHash: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date().toISOString();

  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.is_active, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, now) as (Omit<AuthUser, 'is_active'> & { is_active: number }) | undefined;

  if (!row || Number(row.is_active) !== 1) return null;
  return {
    user: {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role: row.role,
      is_active: true,
    },
    tokenHash,
  };
}

export function makeAuthMiddleware(db: DatabaseSync) {
  return function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const resolved = resolveBearerUser(db, req.headers.authorization);
    if (!resolved) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    req.user = resolved.user;
    req.sessionTokenHash = resolved.tokenHash;
    next();
  };
}

export function requirePermission(perm: Permission) {
  return function (req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!hasPermission(req.user.role, perm)) {
      res.status(403).json({
        error: 'Insufficient permissions',
        requiredPermission: perm,
        role: req.user.role,
      });
      return;
    }
    next();
  };
}

export function writeAuditLog(
  db: DatabaseSync,
  params: {
    actor?: AuthUser | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    changedFields?: string[];
    summary: string;
  }
) {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_email, actor_role, action, entity_type, entity_id, changed_fields, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    params.actor?.id || null,
    params.actor?.email || 'system',
    params.actor?.role || 'system',
    params.action,
    params.entityType,
    params.entityId || null,
    JSON.stringify(params.changedFields || []),
    params.summary,
    new Date().toISOString()
  );
}
