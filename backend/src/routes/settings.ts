import { Router } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/business', (_req, res) => {
  res.json({
    business: {
      name: 'S.S. E-BIKE',
      owner: 'Shivam Singh',
      email: 'ssebike11@gmail.com',
      phone: '7041414111',
      address: 'Shop 08, Satva Arcade, SLM Rd, Opp. Dhanpleshwar Soc, Vatva, Ahmedabad, Gujarat – 382445',
      tagline: 'Ride Smart. Ride Electric.',
      gstin: '24PQSPS6112L1ZX',
      currency: '₹',
      fy: 'April – March',
      timezone: 'Asia/Kolkata',
    },
  });
});

router.get('/backup', requireRoles(Role.OWNER), async (req, res) => {
  const [
    users, customers, suppliers, products, purchases, purchaseItems,
    purchasePayments, invoices, invoiceItems, paymentEntries, services,
    warranties, parts, partMovements, expenses, stockReturns, counters, auditLogs,
  ] = await Promise.all([
    prisma.user.findMany({ select: { id: true, username: true, fullName: true, role: true, active: true, createdAt: true } }),
    prisma.customer.findMany(),
    prisma.supplier.findMany(),
    prisma.product.findMany(),
    prisma.purchase.findMany(),
    prisma.purchaseItem.findMany(),
    prisma.purchasePayment.findMany(),
    prisma.invoice.findMany(),
    prisma.invoiceItem.findMany(),
    prisma.paymentEntry.findMany(),
    prisma.service.findMany(),
    prisma.warranty.findMany(),
    prisma.part.findMany(),
    prisma.partMovement.findMany(),
    prisma.expense.findMany(),
    prisma.stockReturn.findMany(),
    prisma.counter.findMany(),
    prisma.auditLog.findMany({ orderBy: { id: 'desc' }, take: 1000 }),
  ]);

  await logAudit(req.user?.username, 'DATABASE_BACKUP', 'Owner exported JSON backup');
  res.setHeader('Content-Disposition', `attachment; filename=ssebike_gdms_backup_${new Date().toISOString().slice(0, 10)}.json`);
  res.json({
    exportedAt: new Date().toISOString(),
    data: {
      users, customers, suppliers, products, purchases, purchaseItems,
      purchasePayments, invoices, invoiceItems, paymentEntries, services,
      warranties, parts, partMovements, expenses, stockReturns, counters, auditLogs,
    },
  });
});

export default router;
