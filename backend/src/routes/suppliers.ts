import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const supplierSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  gstin: z.string().trim().max(20).optional().nullable(),
});

router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const suppliers = await prisma.supplier.findMany({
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
  res.json({ suppliers });
});

router.post('/', requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE), async (req, res) => {
  const parsed = supplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid supplier data', details: parsed.error.flatten() });
    return;
  }
  const supplier = await prisma.supplier.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      gstin: parsed.data.gstin || null,
    },
  });
  await logAudit(req.user?.username, 'CREATE_SUPPLIER', supplier.name);
  res.status(201).json({ supplier });
});

router.patch('/:id', requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = supplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid supplier data' });
    return;
  }
  const supplier = await prisma.supplier.update({
    where: { id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      gstin: parsed.data.gstin || null,
    },
  });
  await logAudit(req.user?.username, 'UPDATE_SUPPLIER', supplier.name);
  res.json({ supplier });
});

export default router;
