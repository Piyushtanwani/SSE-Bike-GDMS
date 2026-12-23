import { Role } from '@prisma/client';

export const ALL_MODULE_KEYS = [
  'dashboard',
  'customers',
  'suppliers',
  'inventory',
  'purchases',
  'invoices',
  'returns',
  'services',
  'warranties',
  'parts',
  'expenses',
  'reports',
] as const;

export type ModuleKey = (typeof ALL_MODULE_KEYS)[number];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, ModuleKey[]> = {
  OWNER: [...ALL_MODULE_KEYS],
  MANAGER: [...ALL_MODULE_KEYS],
  SALES_EMPLOYEE: ['dashboard', 'customers', 'suppliers', 'inventory', 'invoices', 'parts'],
  STORE_EMPLOYEE: ['dashboard', 'suppliers', 'inventory', 'purchases', 'parts'],
  SERVICE_EMPLOYEE: ['dashboard', 'customers', 'services', 'warranties', 'parts'],
};

const VALID_KEYS = new Set<string>(ALL_MODULE_KEYS);

export function sanitizePermissions(input: unknown): ModuleKey[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.filter((k): k is ModuleKey => typeof k === 'string' && VALID_KEYS.has(k))));
}

export function resolvePermissions(role: Role, rawPermissions: unknown): string[] {
  if (role === Role.OWNER) {
    return [...ALL_MODULE_KEYS, 'employees'];
  }
  if (Array.isArray(rawPermissions)) {
    return sanitizePermissions(rawPermissions);
  }
  return ROLE_DEFAULT_PERMISSIONS[role] || ['dashboard'];
}
