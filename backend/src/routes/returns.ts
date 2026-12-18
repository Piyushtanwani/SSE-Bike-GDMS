import { Router } from 'express';
import { z } from 'zod';
import { ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER));

const salesReturnSchema = z.object({
  invoiceId: z.coerce.number().int(),
  productId: z.coerce.number().int(),
  returnDate: z.string().min(1),
  reason: z.string().trim().min(1).max(500),
});

const purchaseReturnSchema = z.object({
  purchaseId: z.coerce.number().int(),
  productId: z.coerce.number().int(),
  returnDate: z.string().min(1),
  reason: z.string().trim().min(1).max(500),
});

router.get('/', async (_req, res) => {
  const returns = await prisma.stockReturn.findMany({
    include: { product: { select: { id: true, model: true, serialNo: true, status: true } } },
    orderBy: { id: 'desc' },
  });
  res.json({ returns });
});

router.post('/sales', async (req, res) => {
  const parsed = salesReturnSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid sales return data' });
    return;
  }

  try {
    const ret = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findUnique({
        where: { id: parsed.data.invoiceId },
        include: { items: true },
      });
      if (!inv) throw new Error('INVOICE_NOT_FOUND');

      const hasItem = inv.items.some((it) => it.productId === parsed.data.productId);
      if (!hasItem) throw new Error('ITEM_NOT_IN_INVOICE');

      const existing = await tx.stockReturn.findFirst({
        where: { productId: parsed.data.productId, returnType: 'SALES_RETURN', reference: inv.invoiceNo },
      });
      if (existing) throw new Error('DUPLICATE_RETURN');

      const updated = await tx.product.updateMany({
        where: { id: parsed.data.productId, status: ProductStatus.SOLD },
        data: { status: ProductStatus.RETURNED },
      });
      if (updated.count !== 1) throw new Error('NOT_RETURNABLE');

      return tx.stockReturn.create({
        data: {
          productId: parsed.data.productId,
          returnType: 'SALES_RETURN',
          returnDate: new Date(parsed.data.returnDate),
          reason: parsed.data.reason,
          reference: inv.invoiceNo,
          createdBy: req.user?.username,
        },
      });
    });

    await logAudit(req.user?.username, 'SALES_RETURN', `${ret.reference} (Product #${ret.productId})`);
    res.status(201).json({ stockReturn: ret });
  } catch (err: any) {
    if (err.message === 'INVOICE_NOT_FOUND') res.status(404).json({ error: 'Original invoice not found' });
    else if (err.message === 'ITEM_NOT_IN_INVOICE') res.status(400).json({ error: 'Vehicle not found on this invoice' });
    else if (err.message === 'DUPLICATE_RETURN' || err.message === 'NOT_RETURNABLE') res.status(409).json({ error: 'Vehicle already returned or not in Sold state' });
    else res.status(400).json({ error: 'Failed to process sales return' });
  }
});

router.post('/purchases', async (req, res) => {
  const parsed = purchaseReturnSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid purchase return data' });
    return;
  }

  try {
    const ret = await prisma.$transaction(async (tx) => {
      const pur = await tx.purchase.findUnique({
        where: { id: parsed.data.purchaseId },
        include: { items: true },
      });
      if (!pur) throw new Error('PURCHASE_NOT_FOUND');

      const hasItem = pur.items.some((it) => it.productId === parsed.data.productId);
      if (!hasItem) throw new Error('ITEM_NOT_IN_PURCHASE');

      const updated = await tx.product.updateMany({
        where: { id: parsed.data.productId, status: ProductStatus.IN_STOCK },
        data: { status: ProductStatus.RETURNED },
      });
      if (updated.count !== 1) throw new Error('NOT_RETURNABLE');

      return tx.stockReturn.create({
        data: {
          productId: parsed.data.productId,
          returnType: 'PURCHASE_RETURN',
          returnDate: new Date(parsed.data.returnDate),
          reason: parsed.data.reason,
          reference: pur.purchaseNo,
          createdBy: req.user?.username,
        },
      });
    });

    await logAudit(req.user?.username, 'PURCHASE_RETURN', `${ret.reference} (Product #${ret.productId})`);
    res.status(201).json({ stockReturn: ret });
  } catch (err: any) {
    if (err.message === 'PURCHASE_NOT_FOUND') res.status(404).json({ error: 'Original purchase not found' });
    else if (err.message === 'ITEM_NOT_IN_PURCHASE') res.status(400).json({ error: 'Vehicle not found on this purchase' });
    else if (err.message === 'NOT_RETURNABLE') res.status(409).json({ error: 'Only In-Stock vehicles can be returned to supplier' });
    else res.status(400).json({ error: 'Failed to process purchase return' });
  }
});

export default router;
