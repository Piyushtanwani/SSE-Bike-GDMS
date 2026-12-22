import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { requireAuth, requireRoles } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRoles(Role.OWNER, Role.MANAGER));

const expenseSchema = z.object({
  expenseDate: z.string().min(1),
  category: z.string().trim().min(1),
  description: z.string().max(500).optional().nullable(),
  amount: z.coerce.number().positive(),
  paymentMode: z.string().trim().default('Cash'),
});

router.get('/', async (_req, res) => {
  const expenses = await prisma.expense.findMany({
    where: { archived: false },
    orderBy: { expenseDate: 'desc' },
  });
  res.json({ expenses });
});

router.post('/', async (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid expense data' });
    return;
  }
  const expense = await prisma.expense.create({
    data: {
      expenseDate: new Date(parsed.data.expenseDate),
      category: parsed.data.category,
      description: parsed.data.description || null,
      amount: parsed.data.amount,
      paymentMode: parsed.data.paymentMode,
      createdBy: req.user?.username,
    },
  });
  await logAudit(req.user?.username, 'ADD_EXPENSE', `${expense.category}: ₹${expense.amount}`);
  res.status(201).json({ expense });
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid expense data' });
    return;
  }
  const expense = await prisma.expense.update({
    where: { id },
    data: {
      expenseDate: new Date(parsed.data.expenseDate),
      category: parsed.data.category,
      description: parsed.data.description || null,
      amount: parsed.data.amount,
      paymentMode: parsed.data.paymentMode,
    },
  });
  await logAudit(req.user?.username, 'UPDATE_EXPENSE', `ID ${id}: ${expense.category} ₹${expense.amount}`);
  res.json({ expense });
});

router.patch('/:id/archive', async (req, res) => {
  const id = Number(req.params.id);
  const expense = await prisma.expense.update({ where: { id }, data: { archived: true } });
  await logAudit(req.user?.username, 'ARCHIVE_EXPENSE', `ID ${id}`);
  res.json({ expense });
});

export default router;
