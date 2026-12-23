import { Router } from 'express';
import { z } from 'zod';
import { Role, WarrantyStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { nextDocumentNo } from '../lib/counters';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER, Role.SERVICE_EMPLOYEE));

const createWarrantySchema = z.object({
  customerId: z.coerce.number().int().optional().nullable(),
  customerName: z.string().trim().min(1),
  phone: z.string().trim().optional().nullable(),
  serialNo: z.string().trim().min(1),
  saleInvoice: z.string().trim().optional().nullable(),
  component: z.string().trim().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  issue: z.string().trim().min(1),
});

const updateWarrantySchema = z.object({
  status: z.nativeEnum(WarrantyStatus),
  resolution: z.string().max(500).optional().nullable(),
});

router.get('/', async (_req, res) => {
  const warranties = await prisma.warranty.findMany({ orderBy: { id: 'desc' } });
  const invNos = Array.from(new Set(warranties.map((w) => w.saleInvoice).filter((s): s is string => !!s)));
  const invMap = new Map<string, string | null>();
  if (invNos.length > 0) {
    const invoices = await prisma.invoice.findMany({
      where: { invoiceNo: { in: invNos } },
      select: { invoiceNo: true, notes: true },
    });
    for (const inv of invoices) invMap.set(inv.invoiceNo, inv.notes);
  }

  const enriched = warranties.map((w) => {
    let batteryNos: string[] = [];
    let motorNo = '';
    let controllerNo = '';
    let chargerNo = '';
    const rawNotes = w.saleInvoice ? invMap.get(w.saleInvoice) : null;
    if (rawNotes) {
      try {
        const meta = JSON.parse(rawNotes);
        const details: any[] = Array.isArray(meta?.vehicleDetails) ? meta.vehicleDetails : [];
        for (const vd of details) {
          if (Array.isArray(vd.batteryNos)) {
            batteryNos.push(...vd.batteryNos.map((b: any) => String(b).trim()).filter(Boolean));
          } else if (vd.batteryNo) {
            batteryNos.push(...String(vd.batteryNo).split(',').map((b) => b.trim()).filter(Boolean));
          }
          if (!motorNo && vd.motorNo) motorNo = String(vd.motorNo);
          if (!controllerNo && vd.controllerNo) controllerNo = String(vd.controllerNo);
          if (!chargerNo && vd.chargerNo) chargerNo = String(vd.chargerNo);
        }
      } catch { /* ignore invalid json */ }
    }
    batteryNos = Array.from(new Set(batteryNos));
    return { ...w, batteryNos, motorNo, controllerNo, chargerNo };
  });

  res.json({ warranties: enriched });
});

router.post('/', async (req, res) => {
  const parsed = createWarrantySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid warranty data' });
    return;
  }
  const warranty = await prisma.$transaction(async (tx) => {
    const claimNo = await nextDocumentNo(tx, 'SSE/WR', new Date());
    return tx.warranty.create({
      data: {
        claimNo,
        customerId: parsed.data.customerId || null,
        customerName: parsed.data.customerName,
        phone: parsed.data.phone || null,
        serialNo: parsed.data.serialNo,
        saleInvoice: parsed.data.saleInvoice || null,
        component: parsed.data.component || null,
        startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
        endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
        issue: parsed.data.issue,
        status: WarrantyStatus.OPEN,
        createdBy: req.user?.username,
      },
    });
  });
  await logAudit(req.user?.username, 'CREATE_WARRANTY', warranty.claimNo);
  res.status(201).json({ warranty });
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateWarrantySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid warranty update' });
    return;
  }
  const updated = await prisma.warranty.update({
    where: { id },
    data: { status: parsed.data.status, resolution: parsed.data.resolution || null },
  });
  await logAudit(req.user?.username, 'UPDATE_WARRANTY', `${updated.claimNo} -> ${updated.status}`);
  res.json({ warranty: updated });
});

export default router;
