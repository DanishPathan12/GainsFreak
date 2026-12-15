import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';
import { db, pool } from './db';
import { bodySnapshots, otps, plans, sessions, users } from './schema';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { randomInt } from 'crypto';
import { z, ZodError } from 'zod';
import { defaultPlan } from './default-plan';

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 16) throw new Error('JWT_SECRET must contain at least 16 characters');
const jwtSecret: string = secret;
const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));
const emailSchema = z.string().trim().email().max(254).transform(s => s.toLowerCase());
const asyncRoute = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req, res)).catch(next); };
const auth = (req: Request, res: Response, next: NextFunction) => { try { const token = req.header('Authorization')?.replace(/^Bearer /, ''); if (!token) throw new Error(); const payload = jwt.verify(token, jwtSecret) as { sub: string }; res.locals.userId = payload.sub; next(); } catch { res.status(401).json({ error: 'Please sign in again.' }); } };
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
app.get('/health', (_req, res) => res.json({ ok: true }));
app.post('/auth/request-otp', authLimiter, asyncRoute(async (req, res) => {
  const email = emailSchema.parse(req.body.email);
  const code = randomInt(100000, 1000000).toString();
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: email, subject: 'Your GainsFreak sign-in code', text: `Your sign-in code is ${code}. It expires in 10 minutes.` });
  } else if (process.env.NODE_ENV !== 'production' && process.env.DEV_OTP === 'true') console.log(`Development OTP for ${email}: ${code}`);
  else return res.status(503).json({ error: 'Email delivery is not configured.' });
  const values = { email, hash: await bcrypt.hash(code, 10), expiresAt: new Date(Date.now() + 600000), attempts: 0 };
  await db.insert(otps).values(values).onConflictDoUpdate({ target: otps.email, set: values });
  res.json({ message: 'Code sent. Check your email.' });
}));
app.post('/auth/verify-otp', authLimiter, asyncRoute(async (req, res) => {
  const { email, code } = z.object({ email: emailSchema, code: z.string().regex(/^\d{6}$/) }).parse(req.body);
  const [otp] = await db.update(otps).set({ attempts: sql`${otps.attempts} + 1` })
    .where(and(eq(otps.email, email), gt(otps.expiresAt, new Date()), lt(otps.attempts, 5))).returning();
  if (!otp) return res.status(400).json({ error: 'Code expired or invalid. Request a new one.' });
  if (!(await bcrypt.compare(code, otp.hash))) return res.status(400).json({ error: 'Incorrect code.' });
  const consumed = await db.delete(otps).where(and(eq(otps.email, email), eq(otps.hash, otp.hash))).returning();
  if (!consumed.length) return res.status(400).json({ error: 'Code expired or invalid. Request a new one.' });
  await db.insert(users).values({ email }).onConflictDoNothing({ target: users.email });
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const token = jwt.sign({}, jwtSecret, { subject: user.id, expiresIn: '30d' });
  res.json({ token, user });
}));
app.use('/api', auth);
app.get('/api/profile', asyncRoute(async (_req, res) => { const [user] = await db.select().from(users).where(eq(users.id, res.locals.userId)); if (!user) return res.status(404).json({ error: 'User not found.' }); res.json(user); }));
app.put('/api/profile', asyncRoute(async (req, res) => {
  const body = z.object({ name: z.string().trim().max(80), age: z.number().int().min(13).max(120).nullable(), heightCm: z.number().min(50).max(250).nullable(), weightKg: z.number().min(20).max(500).nullable(), bodyFat: z.number().min(1).max(75).nullable(), goal: z.string().max(120), sex: z.enum(['male', 'female']).nullable().optional(), waistCm: z.number().min(20).max(300).nullable().optional(), neckCm: z.number().min(10).max(100).nullable().optional(), activityFactor: z.union([z.literal(1.2), z.literal(1.375), z.literal(1.55), z.literal(1.725), z.literal(1.9)]).nullable().optional(), calorieIntake: z.number().min(0).max(20000).nullable().optional(), averageIntake: z.number().min(0).max(20000).nullable().optional(), weightChangeKg: z.number().min(-200).max(200).nullable().optional(), trackingDays: z.number().int().min(1).max(3650).nullable().optional() }).parse(req.body);
  const snapshotDate = z.string().date().optional().parse(req.body.snapshotDate) ?? new Date().toISOString().slice(0, 10);
  const user = await db.transaction(async tx => {
    const [updated] = await tx.update(users).set({ ...body, updatedAt: new Date() }).where(eq(users.id, res.locals.userId)).returning();
    if (!updated) return null;
    const snapshot = { age: updated.age, heightCm: updated.heightCm, weightKg: updated.weightKg, sex: updated.sex, waistCm: updated.waistCm, neckCm: updated.neckCm, activityFactor: updated.activityFactor, calorieIntake: updated.calorieIntake };
    await tx.insert(bodySnapshots).values({ userId: updated.id, date: snapshotDate, ...snapshot }).onConflictDoUpdate({ target: [bodySnapshots.userId, bodySnapshots.date], set: snapshot });
    return updated;
  });
  res.json(user);
}));
app.get('/api/body-snapshots', asyncRoute(async (_req, res) => { res.json(await db.select().from(bodySnapshots).where(eq(bodySnapshots.userId, res.locals.userId)).orderBy(desc(bodySnapshots.date)).limit(1000)); }));
app.get('/api/plan', asyncRoute(async (_req, res) => { await db.insert(plans).values({ userId: res.locals.userId, ...defaultPlan }).onConflictDoNothing({ target: plans.userId }); const [plan] = await db.select().from(plans).where(eq(plans.userId, res.locals.userId)); res.json(plan); }));
app.put('/api/plan', asyncRoute(async (req, res) => {
  const body = z.object({ split: z.string().max(80), days: z.array(z.object({ day: z.number().int().min(0).max(6), title: z.string().max(80), exercises: z.array(z.string().trim().min(1).max(100)).max(30) })).max(7) }).refine(v => new Set(v.days.map(d => d.day)).size === v.days.length, 'Days must be unique').parse(req.body);
  const [plan] = await db.insert(plans).values({ userId: res.locals.userId, ...body }).onConflictDoUpdate({ target: plans.userId, set: body }).returning();
  res.json(plan);
}));
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
app.get('/api/sessions', asyncRoute(async (_req, res) => { res.json(await db.select().from(sessions).where(eq(sessions.userId, res.locals.userId)).orderBy(desc(sessions.date)).limit(365)); }));
app.get('/api/sessions/export', asyncRoute(async (_req, res) => { res.json(await db.select().from(sessions).where(eq(sessions.userId, res.locals.userId)).orderBy(desc(sessions.date))); }));
app.put('/api/sessions/:date', asyncRoute(async (req, res) => {
  const date = dateString.parse(req.params.date);
  const body = z.object({ title: z.string().max(80), attended: z.boolean(), sets: z.array(z.object({ exercise: z.string().trim().min(1).max(100), weightKg: z.number().min(0).max(1000), reps: z.number().int().min(1).max(1000) })).max(100) }).parse(req.body);
  const [session] = await db.insert(sessions).values({ userId: res.locals.userId, date, ...body }).onConflictDoUpdate({ target: [sessions.userId, sessions.date], set: { ...body, updatedAt: new Date() } }).returning();
  res.json(session);
}));
app.use((_req, res) => { res.status(404).json({ error: 'API endpoint not found.' }); });
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => { if (err instanceof ZodError) return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input.' }); console.error(err); res.status(500).json({ error: 'Something went wrong.' }); });
async function start() { await pool.query('SELECT 1'); app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () => console.log(`API listening on port ${process.env.PORT || 4000}`)); }
start().catch(err => { console.error(err); process.exit(1); });
