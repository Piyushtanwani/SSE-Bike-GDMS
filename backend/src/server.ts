import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { prisma } from './lib/prisma';
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import dashboardRoutes from './routes/dashboard';
import customerRoutes from './routes/customers';
import supplierRoutes from './routes/suppliers';
import productRoutes from './routes/products';
import purchaseRoutes from './routes/purchases';
import invoiceRoutes from './routes/invoices';
import serviceRoutes from './routes/services';
import warrantyRoutes from './routes/warranties';
import partRoutes from './routes/parts';
import expenseRoutes from './routes/expenses';
import reportRoutes from './routes/reports';
import auditRoutes from './routes/audit';
import returnRoutes from './routes/returns';
import settingRoutes from './routes/settings';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const allowedOrigins = new Set([
  (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  'https://sse-bike-gdms.vercel.app',
  'http://localhost:5173',
]);
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = (req.headers.origin || '').replace(/\/+$/, '');
    const referer = req.headers.referer || '';
    const originOk = !origin || allowedOrigins.has(origin);
    const refererOk = !referer || Array.from(allowedOrigins).some((o) => referer.startsWith(o));
    if (!originOk) {
      res.status(403).json({ error: 'CSRF check failed: invalid Origin' });
      return;
    }
    if (!origin && !refererOk) {
      res.status(403).json({ error: 'CSRF check failed: invalid Referer' });
      return;
    }
  }
  next();
});
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/api/v1/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected', service: 'ssebike-gdms-v3' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/purchases', purchaseRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/services', serviceRoutes);
app.use('/api/v1/warranties', warrantyRoutes);
app.use('/api/v1/parts', partRoutes);
app.use('/api/v1/expenses', expenseRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/audit', auditRoutes);
app.use('/api/v1/returns', returnRoutes);
app.use('/api/v1/settings', settingRoutes);

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`S.S. E-BIKE GDMS v3 API running on http://localhost:${PORT}`);
  });
}

export default app;
