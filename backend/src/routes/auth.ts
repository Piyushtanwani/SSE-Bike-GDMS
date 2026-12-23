import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { resolvePermissions } from '../lib/permissions';
import { COOKIE_NAME, requireAuth, signAuthToken } from '../middleware/auth';

const router = Router();

const setupSchema = z.object({
  username: z.string().trim().min(3).max(50),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
});

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10).max(128),
});

function setAuthCookie(res: any, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}

router.get('/setup-status', async (_req, res) => {
  const ownerCount = await prisma.user.count({ where: { role: Role.OWNER } });
  res.json({ needsSetup: ownerCount === 0 });
});

router.post('/setup', async (req, res) => {
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    return;
  }
  const ownerCount = await prisma.user.count({ where: { role: Role.OWNER } });
  if (ownerCount > 0) {
    res.status(409).json({ error: 'Owner account already exists' });
    return;
  }
  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  const owner = await prisma.user.create({
    data: {
      username: parsed.data.username,
      fullName: parsed.data.fullName,
      passwordHash,
      role: Role.OWNER,
      active: true,
    },
  });
  await logAudit(owner.username, 'INITIAL_OWNER_SETUP', 'Created initial Owner account');
  const token = signAuthToken({ id: owner.id, username: owner.username, fullName: owner.fullName, role: owner.role });
  setAuthCookie(res, token);
  res.status(201).json({
    user: {
      id: owner.id,
      username: owner.username,
      fullName: owner.fullName,
      role: owner.role,
      permissions: resolvePermissions(owner.role, owner.permissions),
    },
  });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (!user || !user.active) {
    res.status(401).json({ error: 'Invalid credentials or inactive account' });
    return;
  }
  const valid = await argon2.verify(user.passwordHash, parsed.data.password);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials or inactive account' });
    return;
  }
  const token = signAuthToken({ id: user.id, username: user.username, fullName: user.fullName, role: user.role });
  setAuthCookie(res, token);
  await logAudit(user.username, 'LOGIN', 'Successful login');
  res.json({
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      permissions: resolvePermissions(user.role, user.permissions),
    },
  });
});

router.post('/logout', requireAuth, async (req, res) => {
  await logAudit(req.user?.username, 'LOGOUT', 'User logged out');
  res.clearCookie(COOKIE_NAME);
  res.json({ message: 'Logged out' });
});

router.get('/me', requireAuth, async (req, res) => {
  const dbUser = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, username: true, fullName: true, role: true, permissions: true, active: true },
  });
  if (!dbUser || !dbUser.active) {
    res.status(401).json({ error: 'Account inactive or not found' });
    return;
  }
  res.json({
    user: {
      id: dbUser.id,
      username: dbUser.username,
      fullName: dbUser.fullName,
      role: dbUser.role,
      permissions: resolvePermissions(dbUser.role, dbUser.permissions),
    },
  });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'New password must be at least 10 characters' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const valid = await argon2.verify(user.passwordHash, parsed.data.currentPassword);
  if (!valid) {
    res.status(400).json({ error: 'Current password is incorrect' });
    return;
  }
  const passwordHash = await argon2.hash(parsed.data.newPassword, { type: argon2.argon2id });
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  await logAudit(user.username, 'CHANGE_PASSWORD', 'Password updated');
  res.json({ message: 'Password updated successfully' });
});

export default router;
