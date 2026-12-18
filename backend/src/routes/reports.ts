import { Router } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER));

router.get('/summary', async (_req, res) => {
  const [salesByType, expenseSum, invAgg] = await Promise.all([
    prisma.invoice.groupBy({
      by: ['invoiceType'],
      _count: true,
      _sum: { subtotal: true, taxAmount: true, total: true, paidAmount: true },
    }),
    prisma.expense.aggregate({ where: { archived: false }, _sum: { amount: true } }),
    prisma.invoice.aggregate({ _sum: { total: true, paidAmount: true } }),
  ]);

  const totalBilled = Number(invAgg._sum.total ?? 0);
  const totalPaid = Number(invAgg._sum.paidAmount ?? 0);

  res.json({
    salesByType,
    totalExpenses: Number(expenseSum._sum.amount ?? 0),
    outstandingSales: Math.max(0, totalBilled - totalPaid),
  });
});

function sanitizeCsvCell(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

router.get('/export/:kind.csv', async (req, res) => {
  const kind = req.params.kind;
  let csv = '';

  if (kind === 'invoices') {
    const rows = await prisma.invoice.findMany({ orderBy: { id: 'desc' } });
    csv = 'InvoiceNo,Type,Customer,Date,Subtotal,Tax,Total,Paid,Status\n' +
      rows.map((r) => [r.invoiceNo, r.invoiceType, r.customerName, r.invoiceDate.toISOString().slice(0, 10), r.subtotal, r.taxAmount, r.total, r.paidAmount, r.paymentStatus].map(sanitizeCsvCell).join(',')).join('\n');
  } else if (kind === 'stock') {
    const rows = await prisma.product.findMany({ orderBy: { id: 'desc' } });
    csv = 'Model,SerialNo,Color,PurchasePrice,SellingPrice,Status\n' +
      rows.map((r) => [r.model, r.serialNo, r.color || '', r.purchasePrice, r.sellingPrice, r.status].map(sanitizeCsvCell).join(',')).join('\n');
  } else if (kind === 'expenses') {
    const rows = await prisma.expense.findMany({ where: { archived: false }, orderBy: { expenseDate: 'desc' } });
    csv = 'Date,Category,Description,Amount,Mode\n' +
      rows.map((r) => [r.expenseDate.toISOString().slice(0, 10), r.category, r.description || '', r.amount, r.paymentMode || ''].map(sanitizeCsvCell).join(',')).join('\n');
  } else {
    res.status(404).json({ error: 'Unknown export type' });
    return;
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename=ssebike_${kind}.csv`);
  res.send('\ufeff' + csv);
});

export default router;
