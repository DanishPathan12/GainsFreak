import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoose, { Schema } from 'mongoose';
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
const userSchema = new Schema({ email: { type: String, unique: true, required: true }, name: { type: String, default: '' }, age: Number, heightCm: Number, weightKg: Number, bodyFat: Number, goal: { type: String, default: '' } }, { timestamps: true });
const otpSchema = new Schema({ email: { type: String, unique: true }, hash: String, expiresAt: Date, attempts: { type: Number, default: 0 } });
const planSchema = new Schema({ userId: { type: Schema.Types.ObjectId, required: true, unique: true }, split: { type: String, default: 'My split' }, days: [{ day: Number, title: String, exercises: [String] }] });
const sessionSchema = new Schema({ userId: { type: Schema.Types.ObjectId, required: true, index: true }, date: { type: String, required: true }, title: String, attended: { type: Boolean, default: true }, sets: [{ exercise: String, weightKg: Number, reps: Number }] }, { timestamps: true });
sessionSchema.index({ userId: 1, date: 1 }, { unique: true });
const User = mongoose.model('User', userSchema), Otp = mongoose.model('Otp', otpSchema), Plan = mongoose.model('Plan', planSchema), Session = mongoose.model('Session', sessionSchema);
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
  await Otp.findOneAndUpdate({ email }, { hash: await bcrypt.hash(code, 10), expiresAt: new Date(Date.now() + 600000), attempts: 0 }, { upsert: true });
  res.json({ message: 'Code sent. Check your email.' });
}));
app.post('/auth/verify-otp', authLimiter, asyncRoute(async (req, res) => {
  const { email, code } = z.object({ email: emailSchema, code: z.string().regex(/^\d{6}$/) }).parse(req.body);
  const otp = await Otp.findOne({ email });
  if (!otp || !otp.expiresAt || otp.expiresAt < new Date() || otp.attempts >= 5) return res.status(400).json({ error: 'Code expired or invalid. Request a new one.' });
  otp.attempts += 1; await otp.save();
  if (!otp.hash || !(await bcrypt.compare(code, otp.hash))) return res.status(400).json({ error: 'Incorrect code.' });
  await Otp.deleteOne({ _id: otp._id });
  const user = await User.findOneAndUpdate({ email }, { $setOnInsert: { email } }, { upsert: true, new: true });
  const token = jwt.sign({}, jwtSecret, { subject: String(user._id), expiresIn: '30d' });
  res.json({ token, user });
}));
app.use('/api', auth);
app.get('/api/profile', asyncRoute(async (_req, res) => { const user = await User.findById(res.locals.userId); if (!user) return res.status(404).json({ error: 'User not found.' }); res.json(user); }));
app.put('/api/profile', asyncRoute(async (req, res) => {
  const body = z.object({ name: z.string().trim().max(80), age: z.number().int().min(13).max(120).nullable(), heightCm: z.number().min(50).max(250).nullable(), weightKg: z.number().min(20).max(500).nullable(), bodyFat: z.number().min(1).max(75).nullable(), goal: z.string().max(120) }).parse(req.body);
  res.json(await User.findByIdAndUpdate(res.locals.userId, body, { new: true, runValidators: true }));
}));
app.get('/api/plan', asyncRoute(async (_req, res) => { const plan = await Plan.findOneAndUpdate({ userId: res.locals.userId }, { $setOnInsert: { userId: res.locals.userId, ...defaultPlan } }, { upsert: true, new: true, setDefaultsOnInsert: false }); res.json(plan); }));
app.put('/api/plan', asyncRoute(async (req, res) => {
  const body = z.object({ split: z.string().max(80), days: z.array(z.object({ day: z.number().int().min(0).max(6), title: z.string().max(80), exercises: z.array(z.string().trim().min(1).max(100)).max(30) })).max(7) }).refine(v => new Set(v.days.map(d => d.day)).size === v.days.length, 'Days must be unique').parse(req.body);
  res.json(await Plan.findOneAndUpdate({ userId: res.locals.userId }, body, { upsert: true, new: true, runValidators: true }));
}));
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
app.get('/api/sessions', asyncRoute(async (_req, res) => { res.json(await Session.find({ userId: res.locals.userId }).sort({ date: -1 }).limit(365)); }));
app.put('/api/sessions/:date', asyncRoute(async (req, res) => {
  const date = dateString.parse(req.params.date);
  const body = z.object({ title: z.string().max(80), attended: z.boolean(), sets: z.array(z.object({ exercise: z.string().trim().min(1).max(100), weightKg: z.number().min(0).max(1000), reps: z.number().int().min(1).max(1000) })).max(100) }).parse(req.body);
  res.json(await Session.findOneAndUpdate({ userId: res.locals.userId, date }, body, { upsert: true, new: true, runValidators: true }));
}));
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => { if (err instanceof ZodError) return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input.' }); console.error(err); res.status(500).json({ error: 'Something went wrong.' }); });
async function start() { await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gainsfreak'); app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () => console.log(`API listening on port ${process.env.PORT || 4000}`)); }
start().catch(err => { console.error(err); process.exit(1); });
