import { Router } from 'express';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { InvoiceType, PaymentStatus, ProductStatus, Role, WarrantyStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { nextDocumentNo } from '../lib/counters';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const invoiceLineSchema = z.object({
  productId: z.coerce.number().int(),
  unitPrice: z.coerce.number().min(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  hsn: z.string().trim().optional().nullable(),
});

const createInvoiceSchema = z.object({
  invoiceType: z.enum([InvoiceType.GST, InvoiceType.NON_GST]),
  invoiceDate: z.string().min(1),
  customerId: z.coerce.number().int().optional().nullable(),
  customerName: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  customerGstin: z.string().trim().optional().nullable(),
  placeOfSupply: z.string().trim().default('Gujarat'),
  paymentMode: z.string().trim().default('Cash'),
  markPaid: z.boolean().default(false),
  notes: z.string().max(500).optional().nullable(),
  items: z.array(invoiceLineSchema).min(1),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  paymentDate: z.string().min(1),
  paymentMode: z.string().trim().min(1),
  reference: z.string().trim().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

router.get('/', async (_req, res) => {
  const invoices = await prisma.invoice.findMany({
    include: { items: true, payments: true },
    orderBy: { id: 'desc' },
    take: 200,
  });
  res.json({ invoices });
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { items: true, payments: true, customer: true },
  });
  if (!invoice) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }
  res.json({ invoice });
});

router.post('/', requireRoles(Role.OWNER, Role.MANAGER, Role.SALES_EMPLOYEE), async (req, res) => {
  const parsed = createInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid invoice data', details: parsed.error.flatten() });
    return;
  }

  try {
    const invDate = new Date(parsed.data.invoiceDate);
    const invoice = await prisma.$transaction(async (tx) => {
      let customerName = parsed.data.customerName?.trim() || '';
      let phone = parsed.data.phone || null;
      let address = parsed.data.address || null;
      let customerGstin = parsed.data.customerGstin || null;

      let resolvedCustomerId: number | null = parsed.data.customerId || null;
      if (parsed.data.customerId) {
        const cust = await tx.customer.findUnique({ where: { id: parsed.data.customerId } });
        if (!cust) throw new Error('CUSTOMER_NOT_FOUND');
        customerName = cust.name;
        phone = cust.phone;
        address = cust.address;
        customerGstin = cust.gstin;
      }
      if (!customerName) throw new Error('CUSTOMER_REQUIRED');
      if (!resolvedCustomerId) {
        const newCust = await tx.customer.create({
          data: {
            name: customerName,
            phone,
            address,
            gstin: customerGstin,
          },
        });
        resolvedCustomerId = newCust.id;
      }

      let subtotal = new Decimal(0);
      let taxTotal = new Decimal(0);
      const lineRecords: Array<{
        product: any;
        unitPrice: Decimal;
        taxRate: Decimal;
        taxAmount: Decimal;
        lineTotal: Decimal;
        hsn: string | null;
      }> = [];

      const seenProductIds = new Set<number>();
      for (const line of parsed.data.items) {
        if (seenProductIds.has(line.productId)) {
          throw new Error('DUPLICATE_VEHICLE');
        }
        seenProductIds.add(line.productId);
        const product = await tx.product.findUnique({ where: { id: line.productId } });
        if (!product || product.status !== ProductStatus.IN_STOCK) {
          throw new Error('VEHICLE_NOT_AVAILABLE');
        }
        const unitPrice = new Decimal(line.unitPrice);
        const taxRate = parsed.data.invoiceType === InvoiceType.GST ? new Decimal(line.taxRate) : new Decimal(0);
        const taxAmount = unitPrice.mul(taxRate).div(100).toDecimalPlaces(2);
        const lineTotal = unitPrice.plus(taxAmount).toDecimalPlaces(2);

        subtotal = subtotal.plus(unitPrice);
        taxTotal = taxTotal.plus(taxAmount);
        lineRecords.push({ product, unitPrice, taxRate, taxAmount, lineTotal, hsn: line.hsn || null });
      }

      const sameState = parsed.data.placeOfSupply.trim().toLowerCase() === 'gujarat';
      const cgst = sameState ? taxTotal.div(2).toDecimalPlaces(2) : new Decimal(0);
      const sgst = sameState ? taxTotal.minus(cgst).toDecimalPlaces(2) : new Decimal(0);
      const igst = !sameState ? taxTotal : new Decimal(0);
      const total = subtotal.plus(taxTotal).toDecimalPlaces(2);

      const invoiceNo = await nextDocumentNo(tx, 'SSE', invDate);

      const created = await tx.invoice.create({
        data: {
          invoiceNo,
          invoiceType: parsed.data.invoiceType,
          customerId: resolvedCustomerId,
          customerName,
          phone,
          address,
          customerGstin,
          invoiceDate: invDate,
          placeOfSupply: parsed.data.placeOfSupply,
          subtotal: subtotal.toNumber(),
          taxAmount: taxTotal.toNumber(),
          cgst: cgst.toNumber(),
          sgst: sgst.toNumber(),
          igst: igst.toNumber(),
          total: total.toNumber(),
          paidAmount: parsed.data.markPaid ? total.toNumber() : 0,
          paymentMode: parsed.data.paymentMode,
          paymentStatus: parsed.data.markPaid ? PaymentStatus.PAID : PaymentStatus.UNPAID,
          notes: parsed.data.notes || null,
          createdBy: req.user?.username,
        },
      });

      if (parsed.data.markPaid) {
        await tx.paymentEntry.create({
          data: {
            invoiceId: created.id,
            amount: total.toNumber(),
            paymentDate: invDate,
            paymentMode: parsed.data.paymentMode,
            reference: 'Initial invoice payment',
            notes: 'Paid at invoice creation',
            createdBy: req.user?.username,
          },
        });
      }

      for (const rec of lineRecords) {
        await tx.invoiceItem.create({
          data: {
            invoiceId: created.id,
            productId: rec.product.id,
            description: rec.product.model,
            hsn: rec.hsn,
            serialNo: rec.product.serialNo,
            qty: 1,
            unitPrice: rec.unitPrice.toNumber(),
            taxable: rec.unitPrice.toNumber(),
            taxRate: rec.taxRate.toNumber(),
            taxAmount: rec.taxAmount.toNumber(),
            lineTotal: rec.lineTotal.toNumber(),
          },
        });

        const updatedProd = await tx.product.updateMany({
          where: { id: rec.product.id, status: ProductStatus.IN_STOCK },
          data: { status: ProductStatus.SOLD },
        });
        if (updatedProd.count !== 1) {
          throw new Error('VEHICLE_NOT_AVAILABLE');
        }

        const endDate = new Date(invDate);
        endDate.setMonth(endDate.getMonth() + (rec.product.warrantyMonths || 0));
        const claimNo = await nextDocumentNo(tx, 'SSE/WR', invDate);

        await tx.warranty.create({
          data: {
            claimNo,
            customerId: resolvedCustomerId,
            customerName,
            phone,
            serialNo: rec.product.serialNo,
            saleInvoice: invoiceNo,
            startDate: invDate,
            endDate,
            issue: 'Warranty registration',
            status: WarrantyStatus.REGISTERED,
            createdBy: req.user?.username,
          },
        });
      }

      return created;
    });

    await logAudit(req.user?.username, 'CREATE_INVOICE', invoice.invoiceNo);
    res.status(201).json({ invoice });
  } catch (err: any) {
    if (err.message === 'VEHICLE_NOT_AVAILABLE') res.status(409).json({ error: 'Selected vehicle is not in stock' });
    else if (err.message === 'DUPLICATE_VEHICLE') res.status(400).json({ error: 'Same vehicle cannot be added twice in one invoice' });
    else if (err.message === 'CUSTOMER_REQUIRED') res.status(400).json({ error: 'Customer name is required' });
    else res.status(400).json({ error: 'Failed to create invoice' });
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
      const inv = await tx.invoice.findUnique({ where: { id } });
      if (!inv) throw new Error('NOT_FOUND');

      const total = new Decimal(inv.total.toString());
      const paid = new Decimal(inv.paidAmount.toString());
      const amount = new Decimal(parsed.data.amount);
      if (paid.plus(amount).gt(total.plus(0.01))) {
        throw new Error('OVERPAYMENT');
      }

      await tx.paymentEntry.create({
        data: {
          invoiceId: id,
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

      return tx.invoice.update({
        where: { id },
        data: { paidAmount: newPaid.toNumber(), paymentStatus: status },
      });
    });

    await logAudit(req.user?.username, 'RECORD_CUSTOMER_PAYMENT', `${updated.invoiceNo}: ₹${parsed.data.amount}`);
    res.json({ invoice: updated });
  } catch (err: any) {
    if (err.message === 'NOT_FOUND') res.status(404).json({ error: 'Invoice not found' });
    else if (err.message === 'OVERPAYMENT') res.status(400).json({ error: 'Payment exceeds outstanding balance' });
    else res.status(400).json({ error: 'Failed to record payment' });
  }
});

const updateInvoiceSchema = z.object({
  invoiceNo: z.string().trim().min(1),
  invoiceDate: z.string().min(1),
  customerName: z.string().trim().min(1),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  customerGstin: z.string().trim().optional().nullable(),
  placeOfSupply: z.string().trim().optional().nullable(),
  paymentMode: z.string().trim().optional().nullable(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  notes: z.string().max(2000).optional().nullable(),
});

router.patch('/:id', requireRoles(Role.OWNER, Role.MANAGER), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid invoice update data' });
    return;
  }
  try {
    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        invoiceNo: parsed.data.invoiceNo,
        invoiceDate: new Date(parsed.data.invoiceDate),
        customerName: parsed.data.customerName,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        customerGstin: parsed.data.customerGstin || null,
        placeOfSupply: parsed.data.placeOfSupply || null,
        paymentMode: parsed.data.paymentMode || null,
        ...(parsed.data.paymentStatus ? { paymentStatus: parsed.data.paymentStatus } : {}),
        notes: parsed.data.notes || null,
      },
    });
    await logAudit(req.user?.username, 'UPDATE_INVOICE', updated.invoiceNo);
    res.json({ invoice: updated });
  } catch (err: any) {
    res.status(409).json({ error: err.code === 'P2002' ? 'Invoice number already exists' : 'Failed to update invoice' });
  }
});

export default router;
