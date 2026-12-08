import { db, pool } from './db';
import { plans, users } from './schema';
import { defaultPlan } from './default-plan';

async function seed() {
  const allUsers = await db.select({ id: users.id }).from(users);
  let inserted = 0;
  for (const user of allUsers) {
    const result = await db.insert(plans).values({ userId: user.id, ...defaultPlan })
      .onConflictDoNothing({ target: plans.userId }).returning({ id: plans.id });
    inserted += result.length;
  }
  console.log(`Added the default plan for ${inserted} user(s). Existing plans were preserved.`);
}
seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
