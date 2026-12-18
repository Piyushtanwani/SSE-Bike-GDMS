import { Router } from 'express';
import { ProductStatus, ServiceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/summary', async (_req, res) => {
  const [
    invoiceAgg,
    purchaseAgg,
    availableVehicles,
    soldVehicles,
    totalCustomers,
    expenseAgg,
    openServiceJobs,
    lowStockParts,
    recentInvoices,
  ] = await Promise.all([
    prisma.invoice.aggregate({ _count: true, _sum: { total: true, paidAmount: true } }),
    prisma.purchase.aggregate({ _count: true, _sum: { total: true, paidAmount: true } }),
    prisma.product.count({ where: { status: ProductStatus.IN_STOCK } }),
    prisma.product.count({ where: { status: ProductStatus.SOLD } }),
    prisma.customer.count({ where: { archived: false } }),
    prisma.expense.aggregate({ where: { archived: false }, _sum: { amount: true } }),
    prisma.service.count({ where: { status: { notIn: [ServiceStatus.DELIVERED, ServiceStatus.CANCELLED] } } }),
    prisma.$queryRaw<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM "Part" WHERE "stockQty" <= "minStock"`,
    prisma.invoice.findMany({ orderBy: { id: 'desc' }, take: 7 }),
  ]);

  const totalSales = Number(invoiceAgg._sum.total ?? 0);
  const totalPaid = Number(invoiceAgg._sum.paidAmount ?? 0);
  const totalPurchases = Number(purchaseAgg._sum.total ?? 0);
  const totalPurchasePaid = Number(purchaseAgg._sum.paidAmount ?? 0);

  res.json({
    metrics: {
      invoiceCount: invoiceAgg._count,
      totalSales,
      pendingCustomerPayments: Math.max(0, totalSales - totalPaid),
      totalPurchases,
      pendingSupplierPayments: Math.max(0, totalPurchases - totalPurchasePaid),
      availableVehicles,
      soldVehicles,
      totalCustomers,
      totalExpenses: Number(expenseAgg._sum.amount ?? 0),
      openServiceJobs,
      lowStockParts: lowStockParts[0]?.count ?? 0,
    },
    recentInvoices,
  });
});

export default router;
