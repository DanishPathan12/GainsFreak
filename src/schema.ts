import { randomUUID } from 'crypto';
import { boolean, doublePrecision, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export type PlanDay = { day: number; title: string; exercises: string[] };
export type WorkoutSet = { exercise: string; weightKg: number; reps: number };
const id = () => text('id').primaryKey().$defaultFn(() => randomUUID());

export const users = pgTable('users', {
  id: id(), email: text('email').notNull().unique(), name: text('name').notNull().default(''),
  age: integer('age'), heightCm: doublePrecision('height_cm'), weightKg: doublePrecision('weight_kg'),
  sex: text('sex'), waistCm: doublePrecision('waist_cm'), neckCm: doublePrecision('neck_cm'),
  activityFactor: doublePrecision('activity_factor'), calorieIntake: doublePrecision('calorie_intake'),
  averageIntake: doublePrecision('average_intake'), weightChangeKg: doublePrecision('weight_change_kg'), trackingDays: integer('tracking_days'),
  bodyFat: doublePrecision('body_fat'), goal: text('goal').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
export const otps = pgTable('otps', {
  email: text('email').primaryKey(), hash: text('hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(), attempts: integer('attempts').notNull().default(0),
});
export const plans = pgTable('plans', {
  id: id(), userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
  split: text('split').notNull().default('My split'), days: jsonb('days').$type<PlanDay[]>().notNull().default([]),
});
export const sessions = pgTable('sessions', {
  id: id(), userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  date: text('date').notNull(), title: text('title').notNull().default(''), attended: boolean('attended').notNull().default(true),
  sets: jsonb('sets').$type<WorkoutSet[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex('sessions_user_date_idx').on(table.userId, table.date)]);

// One snapshot per local calendar day when a user saves their profile.
export const bodySnapshots = pgTable('body_snapshots', {
  id: id(), userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  date: text('date').notNull(), age: integer('age'), heightCm: doublePrecision('height_cm'),
  weightKg: doublePrecision('weight_kg'), sex: text('sex'), waistCm: doublePrecision('waist_cm'),
  neckCm: doublePrecision('neck_cm'), activityFactor: doublePrecision('activity_factor'),
  calorieIntake: doublePrecision('calorie_intake'),
}, table => [uniqueIndex('body_snapshots_user_date_idx').on(table.userId, table.date)]);
