import { Router } from 'express';
import { z } from 'zod';
import { ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const productSchema = z.object({
  model: z.string().trim().min(1).max(120),
  category: z.string().trim().max(80).optional().nullable(),
  serialNo: z.string().trim().min(1).max(100),
  color: z.string().trim().max(50).optional().nullable(),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  warrantyMonths: z.coerce.number().int().min(0).default(0),
  supplierId: z.coerce.number().int().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

router.get('/', async (req, res) => {
  const status = req.query.status as ProductStatus | undefined;
  const q = String(req.query.q || '').trim();
  const products = await prisma.product.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { model: { contains: q, mode: 'insensitive' } },
              { serialNo: { contains: q, mode: 'insensitive' } },
              { notes: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: { supplier: { select: { id: true, name: true } } },
    orderBy: { id: 'desc' },
  });
  res.json({ products });
});

router.post('/', requireRoles(Role.OWNER, Role.MANAGER, Role.STORE_EMPLOYEE), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid product data', details: parsed.error.flatten() });
    return;
  }
  const existing = await prisma.product.findUnique({ where: { serialNo: parsed.data.serialNo } });
  if (existing) {
    res.status(409).json({ error: 'Serial number already exists' });
    return;
  }
  const product = await prisma.product.create({
    data: {
      model: parsed.data.model,
      category: parsed.data.category || null,
      serialNo: parsed.data.serialNo,
      color: parsed.data.color || null,
      purchasePrice: parsed.data.purchasePrice,
      sellingPrice: parsed.data.sellingPrice,
      warrantyMonths: parsed.data.warrantyMonths,
      status: ProductStatus.IN_STOCK,
      supplierId: parsed.data.supplierId || null,
      purchaseDate: parsed.data.purchaseDate ? new Date(parsed.data.purchaseDate) : null,
      notes: parsed.data.notes || null,
    },
  });
  await logAudit(req.user?.username, 'ADD_STOCK', `${product.model} / ${product.serialNo}`);
  res.status(201).json({ product });
});

const bulkProductSchema = z.object({
  model: z.string().trim().min(1).max(120),
  category: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().max(50).optional().nullable(),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  warrantyMonths: z.coerce.number().int().min(0).default(24),
  serialNos: z.array(z.string().trim().min(1)).min(1),
  notes: z.string().max(2000).optional().nullable(),
});

router.post('/bulk', requireRoles(Role.OWNER, Role.MANAGER, Role.STORE_EMPLOYEE), async (req, res) => {
  const parsed = bulkProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bulk stock data' });
    return;
  }
  try {
    const created = await prisma.$transaction(async (tx) => {
      const items = [];
      for (const sn of parsed.data.serialNos) {
        const p = await tx.product.create({
          data: {
            model: parsed.data.model,
            category: parsed.data.category || null,
            serialNo: sn,
            color: parsed.data.color || null,
            purchasePrice: parsed.data.purchasePrice,
            sellingPrice: parsed.data.sellingPrice,
            warrantyMonths: parsed.data.warrantyMonths,
            status: ProductStatus.IN_STOCK,
            notes: parsed.data.notes || null,
          },
        });
        items.push(p);
      }
      return items;
    });
    await logAudit(req.user?.username, 'BULK_ADD_STOCK', `${parsed.data.model} x${created.length}`);
    res.status(201).json({ count: created.length, products: created });
  } catch (err: any) {
    res.status(409).json({ error: err.code === 'P2002' ? 'One or more serial numbers already exist' : 'Failed to add bulk stock' });
  }
});

const updateProductSchema = z.object({
  model: z.string().trim().min(1).max(120),
  category: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().max(50).optional().nullable(),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  warrantyMonths: z.coerce.number().int().min(0).default(24),
  notes: z.string().max(2000).optional().nullable(),
});

router.patch('/:id', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid vehicle data' });
    return;
  }
  const updated = await prisma.product.update({
    where: { id },
    data: {
      model: parsed.data.model,
      category: parsed.data.category || null,
      color: parsed.data.color || null,
      purchasePrice: parsed.data.purchasePrice,
      sellingPrice: parsed.data.sellingPrice,
      warrantyMonths: parsed.data.warrantyMonths,
      notes: parsed.data.notes || null,
    },
  });
  await logAudit(req.user?.username, 'UPDATE_STOCK', `${updated.model} / ${updated.serialNo}`);
  res.json({ product: updated });
});

export default router;
