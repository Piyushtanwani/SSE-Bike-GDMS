import { Router } from 'express';
import { z } from 'zod';
import { MovementType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE, Role.SERVICE_EMPLOYEE));

const createPartSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  category: z.string().trim().optional().nullable(),
  supplierId: z.coerce.number().int().optional().nullable(),
  unitCost: z.coerce.number().min(0).default(0),
  sellingPrice: z.coerce.number().min(0).default(0),
  gstRate: z.coerce.number().min(0).max(100).default(18),
  stockQty: z.coerce.number().int().min(0).default(0),
  minStock: z.coerce.number().int().min(0).default(0),
});

const movementSchema = z.object({
  movementType: z.nativeEnum(MovementType),
  qty: z.coerce.number().int().positive(),
  reference: z.string().trim().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

router.get('/', async (_req, res) => {
  const parts = await prisma.part.findMany({
    include: { supplier: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });
  res.json({ parts });
});

router.post('/', async (req, res) => {
  const parsed = createPartSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid part data' });
    return;
  }
  const existing = await prisma.part.findUnique({ where: { sku: parsed.data.sku } });
  if (existing) {
    res.status(409).json({ error: 'SKU already exists' });
    return;
  }
  const part = await prisma.$transaction(async (tx) => {
    const created = await tx.part.create({ data: parsed.data });
    if (parsed.data.stockQty > 0) {
      await tx.partMovement.create({
        data: {
          partId: created.id,
          movementType: MovementType.OPENING,
          qty: parsed.data.stockQty,
          reference: 'Opening stock',
          createdBy: req.user?.username,
        },
      });
    }
    return created;
  });
  await logAudit(req.user?.username, 'CREATE_PART', part.sku);
  res.status(201).json({ part });
});

router.post('/:id/movements', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = movementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid movement data' });
    return;
  }
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const part = await tx.part.findUnique({ where: { id } });
      if (!part) throw new Error('NOT_FOUND');
      const isOut = parsed.data.movementType === MovementType.ISSUE || parsed.data.movementType === MovementType.SERVICE_CONSUMPTION;
      const newQty = isOut ? part.stockQty - parsed.data.qty : part.stockQty + parsed.data.qty;
      if (newQty < 0) throw new Error('INSUFFICIENT_STOCK');
      await tx.partMovement.create({
        data: {
          partId: id,
          movementType: parsed.data.movementType,
          qty: parsed.data.qty,
          reference: parsed.data.reference || null,
          notes: parsed.data.notes || null,
          createdBy: req.user?.username,
        },
      });
      return tx.part.update({ where: { id }, data: { stockQty: newQty } });
    });
    await logAudit(req.user?.username, 'PART_MOVEMENT', `${updated.sku}: ${parsed.data.movementType} ${parsed.data.qty}`);
    res.json({ part: updated });
  } catch (err: any) {
    if (err.message === 'NOT_FOUND') res.status(404).json({ error: 'Part not found' });
    else if (err.message === 'INSUFFICIENT_STOCK') res.status(400).json({ error: 'Insufficient part stock' });
    else res.status(400).json({ error: 'Failed to record movement' });
  }
});

export default router;
