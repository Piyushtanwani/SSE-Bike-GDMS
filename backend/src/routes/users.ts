import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { ALL_MODULE_KEYS, ROLE_DEFAULT_PERMISSIONS, resolvePermissions, sanitizePermissions } from '../lib/permissions';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER));

const createEmployeeSchema = z.object({
  username: z.string().trim().min(3).max(50),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
  role: z.enum([Role.MANAGER, Role.SALES_EMPLOYEE, Role.STORE_EMPLOYEE, Role.SERVICE_EMPLOYEE]),
  permissions: z.array(z.string()).optional(),
});

const updateEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  role: z.enum([Role.MANAGER, Role.SALES_EMPLOYEE, Role.STORE_EMPLOYEE, Role.SERVICE_EMPLOYEE]),
  password: z.string().min(10).max(128).optional().or(z.literal('')),
  permissions: z.array(z.string()).optional(),
});

router.get('/modules', (_req, res) => {
  res.json({ modules: ALL_MODULE_KEYS, defaults: ROLE_DEFAULT_PERMISSIONS });
});

router.get('/', async (_req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, username: true, fullName: true, role: true, permissions: true, active: true, createdAt: true },
    orderBy: { id: 'asc' },
  });
  res.json({
    users: users.map((u) => ({
      ...u,
      permissions: resolvePermissions(u.role, u.permissions),
    })),
  });
});

router.post('/', async (req, res) => {
  const parsed = createEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid employee data', details: parsed.error.flatten() });
    return;
  }
  const existing = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (existing) {
    res.status(409).json({ error: 'Username already exists' });
    return;
  }
  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  const perms = parsed.data.permissions
    ? sanitizePermissions(parsed.data.permissions)
    : ROLE_DEFAULT_PERMISSIONS[parsed.data.role];
  const user = await prisma.user.create({
    data: {
      username: parsed.data.username,
      fullName: parsed.data.fullName,
      passwordHash,
      role: parsed.data.role,
      permissions: perms,
      active: true,
    },
    select: { id: true, username: true, fullName: true, role: true, permissions: true, active: true, createdAt: true },
  });
  await logAudit(req.user?.username, 'CREATE_EMPLOYEE', `${user.username} (${user.role})`);
  res.status(201).json({ user: { ...user, permissions: resolvePermissions(user.role, user.permissions) } });
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid employee update data', details: parsed.error.flatten() });
    return;
  }
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  if (target.role === Role.OWNER) {
    res.status(400).json({ error: 'Owner permissions cannot be restricted' });
    return;
  }
  const perms = parsed.data.permissions !== undefined
    ? sanitizePermissions(parsed.data.permissions)
    : resolvePermissions(parsed.data.role, target.permissions);
  const data: any = {
    fullName: parsed.data.fullName,
    role: parsed.data.role,
    permissions: perms,
  };
  if (parsed.data.password && parsed.data.password.length >= 10) {
    data.passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  }
  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, username: true, fullName: true, role: true, permissions: true, active: true, createdAt: true },
  });
  await logAudit(req.user?.username, 'UPDATE_EMPLOYEE', `${updated.username} (${updated.role}) · ${perms.length} modules`);
  res.json({ user: { ...updated, permissions: resolvePermissions(updated.role, updated.permissions) } });
});

router.patch('/:id/toggle', async (req, res) => {
  const id = Number(req.params.id);
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  if (target.role === Role.OWNER) {
    res.status(400).json({ error: 'Cannot deactivate Owner account' });
    return;
  }
  const updated = await prisma.user.update({
    where: { id },
    data: { active: !target.active },
    select: { id: true, username: true, fullName: true, role: true, active: true, createdAt: true },
  });
  await logAudit(req.user?.username, 'TOGGLE_EMPLOYEE', `${updated.username} -> ${updated.active ? 'Active' : 'Inactive'}`);
  res.json({ user: updated });
});

export default router;
