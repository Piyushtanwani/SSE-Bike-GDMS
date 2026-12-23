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
  batteryNos: z.array(z.string().trim()).optional().nullable(),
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
  roundOff: z.coerce.number().min(-100).max(100).default(0),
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
      const roundOff = new Decimal(parsed.data.roundOff || 0).toDecimalPlaces(2);
      const total = subtotal.plus(taxAmount).plus(roundOff).toDecimalPlaces(2);

      let notesStr = parsed.data.notes || null;
      if (!roundOff.isZero()) {
        let meta: Record<string, any> = {};
        if (notesStr) {
          try { meta = JSON.parse(notesStr); } catch { meta = { note: notesStr }; }
        }
        meta.roundOff = roundOff.toNumber();
        notesStr = JSON.stringify(meta);
      }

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
          notes: notesStr,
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
            batteryNo: (() => {
              const clean = (item.batteryNos || []).map((b) => b.trim()).filter(Boolean);
              return clean.length > 0 ? clean.join(', ') : (item.batteryNo || '');
            })(),
            batteryNos: (item.batteryNos || []).map((b) => b.trim()).filter(Boolean),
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

const updatePurchaseItemSchema = z.object({
  id: z.coerce.number().int().positive(),
  model: z.string().trim().min(1),
  serialNo: z.string().trim().optional().nullable(),
  qty: z.coerce.number().int().min(1).default(1),
  unitCost: z.coerce.number().min(0),
  batteryNos: z.array(z.string().trim()).optional().nullable(),
});

const updatePurchaseSchema = z.object({
  purchaseNo: z.string().trim().min(1).optional(),
  supplierId: z.coerce.number().int().optional().nullable(),
  supplierInvoice: z.string().trim().optional().nullable(),
  purchaseDate: z.string().min(1).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
  roundOff: z.coerce.number().min(-100).max(100).optional(),
  items: z.array(updatePurchaseItemSchema).min(1).optional(),
});

router.patch('/:id', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updatePurchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid purchase update data', details: parsed.error.flatten() });
    return;
  }

  try {
    const existing = await prisma.purchase.findUnique({
      where: { id },
      select: {
        id: true,
        purchaseNo: true,
        supplierId: true,
        supplierInvoice: true,
        purchaseDate: true,
        taxRate: true,
        paidAmount: true,
        items: {
          select: {
            id: true,
            productId: true,
            model: true,
            serialNo: true,
            qty: true,
            unitCost: true,
            product: { select: { notes: true } },
          },
        },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Purchase not found' });
      return;
    }

    const nextSupplierId = parsed.data.supplierId !== undefined ? parsed.data.supplierId : existing.supplierId;
    const nextPurchaseDate = parsed.data.purchaseDate ? new Date(parsed.data.purchaseDate) : existing.purchaseDate;
    const nextTaxRate = new Decimal(parsed.data.taxRate !== undefined ? parsed.data.taxRate : existing.taxRate.toString());

    const existingMap = new Map(existing.items.map((it) => [it.id, it]));
    const itemsToPersist = parsed.data.items ?? existing.items.map((it) => ({
      id: it.id,
      model: it.model,
      serialNo: it.serialNo,
      qty: it.qty,
      unitCost: Number(it.unitCost),
    }));

    for (const item of itemsToPersist) {
      if (!existingMap.has(item.id)) {
        res.status(400).json({ error: 'Invalid purchase item' });
        return;
      }
    }

    let subtotal = new Decimal(0);
    for (const it of itemsToPersist) {
      subtotal = subtotal.plus(new Decimal(it.unitCost).mul(it.qty));
    }
    subtotal = subtotal.toDecimalPlaces(2);
    const taxAmount = subtotal.mul(nextTaxRate).div(100).toDecimalPlaces(2);
    const roundOff = new Decimal(parsed.data.roundOff ?? 0).toDecimalPlaces(2);
    const total = subtotal.plus(taxAmount).plus(roundOff).toDecimalPlaces(2);
    const paid = new Decimal(existing.paidAmount.toString());

    let nextPurchaseNotes: string | undefined;
    if (parsed.data.roundOff !== undefined) {
      const nRow = await prisma.purchase.findUnique({ where: { id }, select: { notes: true } });
      let meta: Record<string, any> = {};
      if (nRow?.notes) {
        try { meta = JSON.parse(nRow.notes); } catch { meta = { note: nRow.notes }; }
      }
      meta.roundOff = roundOff.toNumber();
      nextPurchaseNotes = JSON.stringify(meta);
    }

    if (paid.gt(total.plus(0.01))) {
      res.status(400).json({ error: 'New total cannot be less than already paid amount' });
      return;
    }

    const paymentStatus =
      paid.plus(0.01).gte(total) && total.gt(0)
        ? PaymentStatus.PAID
        : paid.gt(0)
          ? PaymentStatus.PART_PAID
          : PaymentStatus.UNPAID;

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.items) {
        for (const item of parsed.data.items) {
          const prev = existingMap.get(item.id)!;
          const itemChanged =
            prev.model !== item.model ||
            (prev.serialNo || null) !== (item.serialNo || null) ||
            prev.qty !== item.qty ||
            Number(prev.unitCost) !== Number(item.unitCost);

          if (itemChanged) {
            await tx.purchaseItem.update({
              where: { id: item.id },
              data: {
                model: item.model,
                serialNo: item.serialNo || null,
                qty: item.qty,
                unitCost: item.unitCost,
              },
            });
          }

          const hasBatteryUpdate = Array.isArray(item.batteryNos);
          const cleanBatNos = hasBatteryUpdate ? item.batteryNos!.map((b) => b.trim()).filter(Boolean) : [];
          let nextProductNotes: string | undefined;
          if (hasBatteryUpdate && prev.productId) {
            let pMeta: Record<string, any> = {};
            if (prev.product?.notes) {
              try { pMeta = JSON.parse(prev.product.notes); } catch { pMeta = {}; }
            }
            pMeta.batteryNos = cleanBatNos;
            pMeta.batteryNo = cleanBatNos.join(', ');
            nextProductNotes = JSON.stringify(pMeta);
          }

          const productChanged =
            itemChanged ||
            hasBatteryUpdate ||
            existing.supplierId !== nextSupplierId ||
            existing.purchaseDate.getTime() !== nextPurchaseDate.getTime();

          if (prev.productId && productChanged) {
            await tx.product.update({
              where: { id: prev.productId },
              data: {
                model: item.model,
                ...(item.serialNo ? { serialNo: item.serialNo } : {}),
                purchasePrice: item.unitCost,
                supplierId: nextSupplierId,
                purchaseDate: nextPurchaseDate,
                ...(nextProductNotes !== undefined ? { notes: nextProductNotes } : {}),
              },
            });
          }
        }
      } else if (existing.supplierId !== nextSupplierId || existing.purchaseDate.getTime() !== nextPurchaseDate.getTime()) {
        const productIds = existing.items.map((it) => it.productId).filter((pid): pid is number => pid !== null);
        if (productIds.length > 0) {
          await tx.product.updateMany({
            where: { id: { in: productIds } },
            data: { supplierId: nextSupplierId, purchaseDate: nextPurchaseDate },
          });
        }
      }

      return tx.purchase.update({
        where: { id },
        data: {
          purchaseNo: parsed.data.purchaseNo ?? existing.purchaseNo,
          supplierId: nextSupplierId,
          supplierInvoice: parsed.data.supplierInvoice !== undefined ? parsed.data.supplierInvoice || null : existing.supplierInvoice,
          purchaseDate: nextPurchaseDate,
          subtotal: subtotal.toNumber(),
          taxRate: nextTaxRate.toNumber(),
          taxAmount: taxAmount.toNumber(),
          total: total.toNumber(),
          paymentStatus,
          ...(nextPurchaseNotes !== undefined ? { notes: nextPurchaseNotes } : {}),
        },
        select: {
          id: true,
          purchaseNo: true,
          supplierId: true,
          supplierInvoice: true,
          purchaseDate: true,
          subtotal: true,
          taxRate: true,
          taxAmount: true,
          total: true,
          paidAmount: true,
          paymentStatus: true,
        },
      });
    }, { timeout: 60000, maxWait: 10000 });

    await logAudit(req.user?.username, 'UPDATE_PURCHASE', updated.purchaseNo);
    res.json({ purchase: updated });
  } catch (err: any) {
    console.error('UPDATE_PURCHASE_ERROR:', err?.code, err?.message || err);
    if (err?.code === 'P2002') {
      res.status(400).json({ error: 'Duplicate purchase number or serial number' });
    } else {
      res.status(500).json({ error: `Failed to update purchase${err?.code ? ` (${err.code})` : ''}: ${err?.message || 'Unknown error'}` });
    }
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
