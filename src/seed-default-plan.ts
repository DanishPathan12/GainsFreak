import 'dotenv/config';
import mongoose from 'mongoose';
import { defaultPlan } from './default-plan';

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gainsfreak');
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection is unavailable');

  const users = db.collection('users');
  const plans = db.collection('plans');
  let inserted = 0;
  for await (const user of users.find({}, { projection: { _id: 1 } })) {
    const result = await plans.updateOne(
      { userId: user._id },
      { $setOnInsert: { userId: user._id, ...defaultPlan } },
      { upsert: true },
    );
    inserted += result.upsertedCount;
  }
  console.log(`Added the default plan for ${inserted} user(s). Existing plans were preserved.`);
}

seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => mongoose.disconnect());
