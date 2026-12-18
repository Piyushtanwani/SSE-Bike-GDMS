import { Router } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER));

router.get('/', async (_req, res) => {
  const logs = await prisma.auditLog.findMany({ orderBy: { id: 'desc' }, take: 500 });
  res.json({ logs });
});

export default router;
