import { Router } from 'express';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { PaymentStatus, ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { nextDocumentNo } from '../lib/counters';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER, Role.STORE_EMPLOYEE));

const purchaseItemSchema = z.object({
  model: z.string().trim().min(1),
  category: z.string().trim().optional().nullable(),
  batteryType: z.string().trim().optional().nullable(),
  otherDescription: z.string().trim().optional().nullable(),
  serialNo: z.string().trim().min(1),
  color: z.string().trim().optional().nullable(),
  motorNo: z.string().trim().optional().nullable(),
  batteryNo: z.string().trim().optional().nullable(),
  controllerNo: z.string().trim().optional().nullable(),
  chargerNo: z.string().trim().optional().nullable(),
  unitCost: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0).default(0),
  warrantyMonths: z.coerce.number().int().min(0).default(24),
});

const createPurchaseSchema = z.object({
  supplierId: z.coerce.number().int().optional().nullable(),
  supplierInvoice: z.string().trim().optional().nullable(),
  purchaseDate: z.string().min(1),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().max(4000000).optional().nullable(),
  items: z.array(purchaseItemSchema).min(1),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  paymentDate: z.string().min(1),
  paymentMode: z.string().trim().min(1),
  reference: z.string().trim().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

router.get('/', async (_req, res) => {
  const purchases = await prisma.purchase.findMany({
    include: {
      supplier: { select: { id: true, name: true } },
      items: {
        include: {
          product: { select: { serialNo: true, notes: true } },
        },
      },
      payments: true,
    },
    orderBy: { id: 'desc' },
  });
  res.json({ purchases });
});

router.post('/', async (req, res) => {
  const parsed = createPurchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid purchase data', details: parsed.error.flatten() });
    return;
  }

  try {
    const pDate = new Date(parsed.data.purchaseDate);
    const result = await prisma.$transaction(async (tx) => {
      const purchaseNo = await nextDocumentNo(tx, 'SSE/PUR', pDate);
      let subtotal = new Decimal(0);
      for (const item of parsed.data.items) {
        subtotal = subtotal.plus(new Decimal(item.unitCost));
      }
      const taxRate = new Decimal(parsed.data.taxRate);
      const taxAmount = subtotal.mul(taxRate).div(100).toDecimalPlaces(2);
      const total = subtotal.plus(taxAmount).toDecimalPlaces(2);

      const purchase = await tx.purchase.create({
        data: {
          purchaseNo,
          supplierId: parsed.data.supplierId || null,
          supplierInvoice: parsed.data.supplierInvoice || null,
          purchaseDate: pDate,
          subtotal: subtotal.toNumber(),
          taxRate: taxRate.toNumber(),
          taxAmount: taxAmount.toNumber(),
          total: total.toNumber(),
          paymentStatus: PaymentStatus.UNPAID,
          notes: parsed.data.notes || null,
          createdBy: req.user?.username,
        },
      });

      await tx.product.createMany({
        data: parsed.data.items.map((item) => ({
          model: item.model,
          category: item.category || null,
          serialNo: item.serialNo,
          color: item.color || null,
          purchasePrice: item.unitCost,
          sellingPrice: item.sellingPrice,
          warrantyMonths: item.warrantyMonths,
          status: ProductStatus.IN_STOCK,
          supplierId: parsed.data.supplierId || null,
          purchaseDate: pDate,
          notes: JSON.stringify({
            motorNo: item.motorNo || '',
            batteryNo: item.batteryNo || '',
            controllerNo: item.controllerNo || '',
            chargerNo: item.chargerNo || '',
            batteryType: item.batteryType || '',
            otherDescription: item.otherDescription || '',
          }),
        })),
      });

      const createdProducts = await tx.product.findMany({
        where: { serialNo: { in: parsed.data.items.map((i) => i.serialNo) } },
        select: { id: true, serialNo: true },
      });
      const productIdBySerial = new Map(createdProducts.map((p) => [p.serialNo, p.id]));

      await tx.purchaseItem.createMany({
        data: parsed.data.items.map((item) => ({
          purchaseId: purchase.id,
          productId: productIdBySerial.get(item.serialNo) ?? null,
          model: item.model,
          serialNo: item.serialNo,
          qty: 1,
          unitCost: item.unitCost,
        })),
      });

      return purchase;
    }, { timeout: 60000, maxWait: 10000 });

    await logAudit(req.user?.username, 'PURCHASE_RECEIVED', result.purchaseNo);
    res.status(201).json({ purchase: result });
  } catch (err: any) {
    res.status(400).json({ error: err.code === 'P2002' ? 'Duplicate serial number in purchase' : 'Failed to create purchase' });
  }
});

router.post('/:id/payments', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment data' });
    return;
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.findUnique({ where: { id } });
      if (!purchase) throw new Error('NOT_FOUND');

      const total = new Decimal(purchase.total.toString());
      const paid = new Decimal(purchase.paidAmount.toString());
      const amount = new Decimal(parsed.data.amount);
      if (paid.plus(amount).gt(total.plus(0.01))) {
        throw new Error('OVERPAYMENT');
      }

      await tx.purchasePayment.create({
        data: {
          purchaseId: id,
          amount: amount.toNumber(),
          paymentDate: new Date(parsed.data.paymentDate),
          paymentMode: parsed.data.paymentMode,
          reference: parsed.data.reference || null,
          notes: parsed.data.notes || null,
          createdBy: req.user?.username,
        },
      });

      const newPaid = paid.plus(amount).toDecimalPlaces(2);
      const status = newPaid.plus(0.01).gte(total) ? PaymentStatus.PAID : PaymentStatus.PART_PAID;

      return tx.purchase.update({
        where: { id },
        data: { paidAmount: newPaid.toNumber(), paymentStatus: status },
      });
    });

    await logAudit(req.user?.username, 'SUPPLIER_PAYMENT', `${updated.purchaseNo}: ₹${parsed.data.amount}`);
    res.json({ purchase: updated });
  } catch (err: any) {
    if (err.message === 'NOT_FOUND') res.status(404).json({ error: 'Purchase not found' });
    else if (err.message === 'OVERPAYMENT') res.status(400).json({ error: 'Payment exceeds outstanding balance' });
    else res.status(400).json({ error: 'Failed to record supplier payment' });
  }
});

const uploadBillSchema = z.object({
  billFileName: z.string().trim().min(1).max(200),
  billDataUrl: z.string().min(1).max(4000000),
});

router.post('/:id/bill', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = uploadBillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bill file' });
    return;
  }
  const existing = await prisma.purchase.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Purchase not found' });
    return;
  }
  let meta: Record<string, any> = {};
  if (existing.notes) {
    try { meta = JSON.parse(existing.notes); } catch { meta = { note: existing.notes }; }
  }
  meta.billFileName = parsed.data.billFileName;
  meta.billDataUrl = parsed.data.billDataUrl;

  const updated = await prisma.purchase.update({
    where: { id },
    data: { notes: JSON.stringify(meta) },
  });
  await logAudit(req.user?.username, 'UPLOAD_PURCHASE_BILL', `${updated.purchaseNo}: ${parsed.data.billFileName}`);
  res.json({ purchase: updated });
});

export default router;
