import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  gstin: z.string().trim().max(20).optional().nullable(),
});

router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const customers = await prisma.customer.findMany({
    where: {
      archived: false,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
              { gstin: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { id: 'desc' },
  });
  res.json({ customers });
});

router.post('/', requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE, Role.SERVICE_EMPLOYEE), async (req, res) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid customer data', details: parsed.error.flatten() });
    return;
  }
  const customer = await prisma.customer.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      gstin: parsed.data.gstin || null,
    },
  });
  await logAudit(req.user?.username, 'CREATE_CUSTOMER', customer.name);
  res.status(201).json({ customer });
});

router.patch('/:id', requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid customer data' });
    return;
  }
  const customer = await prisma.customer.update({
    where: { id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      gstin: parsed.data.gstin || null,
    },
  });
  await logAudit(req.user?.username, 'UPDATE_CUSTOMER', customer.name);
  res.json({ customer });
});

router.patch('/:id/archive', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const customer = await prisma.customer.update({ where: { id }, data: { archived: true } });
  await logAudit(req.user?.username, 'ARCHIVE_CUSTOMER', customer.name);
  res.json({ customer });
});

export default router;
