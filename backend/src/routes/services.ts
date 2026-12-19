import { Router } from 'express';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { MovementType, Role, ServiceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { nextDocumentNo } from '../lib/counters';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER, Role.SERVICE_EMPLOYEE));

const createServiceSchema = z.object({
  customerId: z.coerce.number().int().optional().nullable(),
  customerName: z.string().trim().min(1),
  phone: z.string().trim().optional().nullable(),
  vehicleModel: z.string().trim().optional().nullable(),
  serialNo: z.string().trim().optional().nullable(),
  complaint: z.string().trim().min(1),
  technician: z.string().trim().optional().nullable(),
  receivedDate: z.string().min(1),
  promisedDate: z.string().optional().nullable(),
  estimate: z.coerce.number().min(0).default(0),
  notes: z.string().max(500).optional().nullable(),
});

const updateServiceSchema = z.object({
  status: z.nativeEnum(ServiceStatus),
  technician: z.string().trim().optional().nullable(),
  labourCharge: z.coerce.number().min(0).optional(),
  finalAmount: z.coerce.number().min(0).optional(),
  notes: z.string().max(500).optional().nullable(),
});

router.get('/', async (_req, res) => {
  const services = await prisma.service.findMany({ orderBy: { id: 'desc' } });
  const jobNos = services.map((s) => s.jobNo);
  const movements = jobNos.length
    ? await prisma.partMovement.findMany({
        where: { movementType: MovementType.SERVICE_CONSUMPTION, reference: { in: jobNos } },
        include: { part: { select: { id: true, sku: true, name: true, sellingPrice: true } } },
        orderBy: { id: 'asc' },
      })
    : [];

  const byJob = new Map<string, Array<{ id: number; partId: number; sku: string; name: string; qty: number; unitPrice: number; total: number }>>();
  for (const m of movements) {
    if (!m.reference) continue;
    const unitPrice = Number(m.part.sellingPrice || 0);
    const total = Number(new Decimal(unitPrice).mul(m.qty).toDecimalPlaces(2));
    const list = byJob.get(m.reference) || [];
    list.push({ id: m.id, partId: m.part.id, sku: m.part.sku, name: m.part.name, qty: m.qty, unitPrice, total });
    byJob.set(m.reference, list);
  }

  const enriched = services.map((s) => {
    const issuedParts = byJob.get(s.jobNo) || [];
    const partsTotal = issuedParts.reduce((sum, p) => sum.plus(p.total), new Decimal(0)).toDecimalPlaces(2).toNumber();
    return { ...s, issuedParts, partsTotal };
  });

  res.json({ services: enriched });
});

router.post('/', async (req, res) => {
  const parsed = createServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid service job data' });
    return;
  }
  const rDate = new Date(parsed.data.receivedDate);
  const service = await prisma.$transaction(async (tx) => {
    const jobNo = await nextDocumentNo(tx, 'SSE/SRV', rDate);
    return tx.service.create({
      data: {
        jobNo,
        customerId: parsed.data.customerId || null,
        customerName: parsed.data.customerName,
        phone: parsed.data.phone || null,
        vehicleModel: parsed.data.vehicleModel || null,
        serialNo: parsed.data.serialNo || null,
        complaint: parsed.data.complaint,
        technician: parsed.data.technician || null,
        receivedDate: rDate,
        promisedDate: parsed.data.promisedDate ? new Date(parsed.data.promisedDate) : null,
        status: ServiceStatus.RECEIVED,
        estimate: parsed.data.estimate,
        notes: parsed.data.notes || null,
        createdBy: req.user?.username,
      },
    });
  });
  await logAudit(req.user?.username, 'CREATE_SERVICE_JOB', service.jobNo);
  res.status(201).json({ service });
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update data' });
    return;
  }
  const updated = await prisma.service.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.technician !== undefined ? { technician: parsed.data.technician } : {}),
      ...(parsed.data.labourCharge !== undefined ? { labourCharge: parsed.data.labourCharge } : {}),
      ...(parsed.data.finalAmount !== undefined ? { finalAmount: parsed.data.finalAmount } : {}),
      ...(parsed.data.status === ServiceStatus.DELIVERED ? { deliveredDate: new Date() } : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
    },
  });
  await logAudit(req.user?.username, 'UPDATE_SERVICE_JOB', `${updated.jobNo} -> ${updated.status}`);
  res.json({ service: updated });
});

const issuePartSchema = z.object({
  partId: z.coerce.number().int(),
  qty: z.coerce.number().int().positive(),
  notes: z.string().max(300).optional().nullable(),
});

router.post('/:id/parts', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = issuePartSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid part consumption data' });
    return;
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const job = await tx.service.findUnique({ where: { id } });
      if (!job) throw new Error('JOB_NOT_FOUND');
      if (Number(job.finalAmount) > 0) throw new Error('ALREADY_BILLED');

      const updatedPart = await tx.part.updateMany({
        where: { id: parsed.data.partId, stockQty: { gte: parsed.data.qty } },
        data: { stockQty: { decrement: parsed.data.qty } },
      });
      if (updatedPart.count !== 1) throw new Error('INSUFFICIENT_STOCK');

      const movement = await tx.partMovement.create({
        data: {
          partId: parsed.data.partId,
          movementType: MovementType.SERVICE_CONSUMPTION,
          qty: parsed.data.qty,
          reference: job.jobNo,
          notes: parsed.data.notes || 'Issued to service job',
          createdBy: req.user?.username,
        },
      });
      return { job, movement };
    });

    await logAudit(req.user?.username, 'SERVICE_PART_CONSUMPTION', `${result.job.jobNo}: Part #${parsed.data.partId} x${parsed.data.qty}`);
    res.status(201).json({ movement: result.movement });
  } catch (err: any) {
    if (err.message === 'JOB_NOT_FOUND') res.status(404).json({ error: 'Service job not found' });
    else if (err.message === 'ALREADY_BILLED') res.status(409).json({ error: 'Cannot issue spare parts after the service job is billed' });
    else if (err.message === 'INSUFFICIENT_STOCK') res.status(400).json({ error: 'Insufficient spare part stock' });
    else res.status(400).json({ error: 'Failed to issue spare part' });
  }
});

const serviceBillSchema = z.object({
  labourCharge: z.coerce.number().min(0),
  partsCharge: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(18),
});

router.post('/:id/bill', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = serviceBillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid service billing data' });
    return;
  }

  const job = await prisma.service.findUnique({ where: { id } });
  if (!job) {
    res.status(404).json({ error: 'Service job not found' });
    return;
  }
  if (Number(job.finalAmount) > 0) {
    res.status(409).json({ error: 'Service job is already billed' });
    return;
  }

  const labour = new Decimal(parsed.data.labourCharge);
  const parts = new Decimal(parsed.data.partsCharge);
  const discount = new Decimal(parsed.data.discount);
  const taxable = Decimal.max(0, labour.plus(parts).minus(discount));
  const tax = taxable.mul(new Decimal(parsed.data.taxRate)).div(100).toDecimalPlaces(2);
  const finalAmount = taxable.plus(tax).toDecimalPlaces(2);

  const updated = await prisma.service.update({
    where: { id },
    data: {
      labourCharge: labour.toNumber(),
      finalAmount: finalAmount.toNumber(),
      status: ServiceStatus.READY,
    },
  });

  await logAudit(req.user?.username, 'SERVICE_BILLED', `${updated.jobNo}: ₹${finalAmount.toFixed(2)}`);
  res.json({ service: updated });
});

export default router;
