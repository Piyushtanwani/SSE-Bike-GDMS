import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER));

const createEmployeeSchema = z.object({
  username: z.string().trim().min(3).max(50),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
  role: z.enum([Role.MANAGER, Role.SALES_EMPLOYEE, Role.STORE_EMPLOYEE, Role.SERVICE_EMPLOYEE]),
});

router.get('/', async (_req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, username: true, fullName: true, role: true, active: true, createdAt: true },
    orderBy: { id: 'asc' },
  });
  res.json({ users });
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
  const user = await prisma.user.create({
    data: {
      username: parsed.data.username,
      fullName: parsed.data.fullName,
      passwordHash,
      role: parsed.data.role,
      active: true,
    },
    select: { id: true, username: true, fullName: true, role: true, active: true, createdAt: true },
  });
  await logAudit(req.user?.username, 'CREATE_EMPLOYEE', `${user.username} (${user.role})`);
  res.status(201).json({ user });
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
