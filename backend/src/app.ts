import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { pool } from './db/client';
import { requireAdmin, requireTeacher } from './middleware/auth';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { classroomRouter } from './routes/classroom';
import { interventionsRouter } from './routes/interventions';
import { signalsRouter } from './routes/signals';
import { analysisRouter } from './routes/analysis';
import { privacyRouter } from './routes/privacy';
import { accessLog } from './services/access-log';

export const app = express();
app.disable('x-powered-by');
// The site proxies requests from the same machine; only that proxy may report the client address.
app.set('trust proxy', 'loopback');
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', service: 'tanymtor-backend', database: 'connected' }); }
  catch { res.status(503).json({ status: 'unavailable', database: 'unavailable' }); }
});
app.use(accessLog);
app.use('/api/auth', authRouter);
app.use('/api/admin', requireAdmin, adminRouter);
app.use('/api/classroom', requireTeacher, classroomRouter);
app.use('/api/signals', requireTeacher, signalsRouter);
app.use('/api/interventions', requireTeacher, interventionsRouter);
app.use('/api/analysis', requireTeacher, analysisRouter);
app.use('/api/privacy', requireTeacher, privacyRouter);
app.use((_req, res) => { res.status(404).json({ error: 'Маршрут не найден' }); });
app.use((error: Error & { status?: number; code?: string }, _req: Request, res: Response, _next: NextFunction) => {
  const status = error.code === '23505' ? 409 : error.status && (error.status >= 400 && error.status < 500 || error.status === 502 || error.status === 503) ? error.status : 500;
  // Database/validator error messages can contain imported names and comments.
  if (status === 500) console.error('API request failed');
  res.status(status).json({ error: status === 500 ? 'Ошибка сервера. Повторите запрос позже' : status === 409 ? 'Такая запись уже существует или решение уже принято' : error.message });
});
