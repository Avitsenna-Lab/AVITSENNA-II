import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

export const APP_ROOT = process.cwd();
export const DATA_DIR = process.env.AVITSENNA_DATA_DIR
  ? path.resolve(process.env.AVITSENNA_DATA_DIR)
  : path.join(APP_ROOT, 'data');

export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const ANATOMY_UPLOADS_DIR = path.join(DATA_DIR, 'anatomy-uploads');

function resolveDefaultDbPath(): string {
  const primary = path.join(DATA_DIR, 'avitsenna.db');
  const legacy = path.join(DATA_DIR, 'avitsenna.sqlite');
  if (!fs.existsSync(primary) && fs.existsSync(legacy)) {
    return legacy;
  }
  return primary;
}

export const DB_PATH = process.env.AVITSENNA_DB_PATH
  ? path.resolve(process.env.AVITSENNA_DB_PATH)
  : resolveDefaultDbPath();

export const PORT = Number(process.env.PORT || 3000);
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Optional server-side env passcode override for emergency/initial admin unlock.
export const ENV_ADMIN_PASSCODE = process.env.AVITSENNA_ADMIN_PASSCODE || '';

// Runtime ephemeral HMAC secret if needed (never hardcoded).
export const TOKEN_PEPPER =
  process.env.AVITSENNA_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function ensureDataDirs() {
  for (const dir of [DATA_DIR, BACKUPS_DIR, UPLOADS_DIR, ANATOMY_UPLOADS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export const ROLES = [
  'super_admin',
  'admin',
  'scientific_editor',
  'scientific_reviewer',
  'data_import_manager',
  'researcher',
] as const;

export type UserRole = (typeof ROLES)[number];

export type Permission =
  | 'dashboard:read'
  | 'diseases:read_internal'
  | 'diseases:write'
  | 'diseases:delete'
  | 'diseases:review'
  | 'diseases:publish'
  | 'biology:write'
  | 'relationships:write'
  | 'sources:write'
  | 'sources:verify'
  | 'anatomy:write'
  | 'clinical:write'
  | 'imports:manage'
  | 'imports:approve'
  | 'users:read'
  | 'users:manage'
  | 'audit:read'
  | 'backup:manage'
  | 'settings:manage';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
    'dashboard:read',
    'diseases:read_internal',
    'diseases:write',
    'diseases:delete',
    'diseases:review',
    'diseases:publish',
    'biology:write',
    'relationships:write',
    'sources:write',
    'sources:verify',
    'anatomy:write',
    'clinical:write',
    'imports:manage',
    'imports:approve',
    'users:read',
    'users:manage',
    'audit:read',
    'backup:manage',
    'settings:manage',
  ],
  admin: [
    'dashboard:read',
    'diseases:read_internal',
    'diseases:write',
    'diseases:delete',
    'diseases:review',
    'diseases:publish',
    'biology:write',
    'relationships:write',
    'sources:write',
    'sources:verify',
    'anatomy:write',
    'clinical:write',
    'imports:manage',
    'imports:approve',
    'users:read',
    'audit:read',
    'backup:manage',
    'settings:manage',
  ],
  scientific_editor: [
    'dashboard:read',
    'diseases:read_internal',
    'diseases:write',
    'biology:write',
    'relationships:write',
    'sources:write',
    'anatomy:write',
  ],
  scientific_reviewer: [
    'dashboard:read',
    'diseases:read_internal',
    'diseases:review',
    'diseases:publish',
    'sources:verify',
  ],
  data_import_manager: [
    'dashboard:read',
    'diseases:read_internal',
    'imports:manage',
    'imports:approve',
    'sources:write',
    'clinical:write',
  ],
  researcher: ['dashboard:read', 'diseases:read_internal'],
};

export function hasPermission(role: UserRole, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}
