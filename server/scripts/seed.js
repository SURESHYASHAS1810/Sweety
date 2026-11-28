// Creates a demo user with ~2 months of sample readings. Usage: npm run seed
// Safe to re-run: it resets the demo user's readings each time.
const bcrypt = require('bcryptjs');
const { config, assertConfig } = require('../src/config');

assertConfig();
const { pool, withTransaction } = require('../src/db');
const { SLOT_KEYS } = require('../src/constants/slots');
const { todayInTimezone, addDays } = require('../src/utils/dateRanges');

const DEMO = { name: 'Demo Patient', email: 'demo@sweety.app', password: 'Demo@1234' };
const DAYS = 75; // covers this month, the previous month, and a bit more

// Tiny deterministic random generator, so the demo data is the same every run.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Typical ranges (mg/dl) per slot: fasting is lower, after meals is higher.
const RANGES = {
  MORNING_FASTING: [82, 128],
  AFTER_BREAKFAST: [120, 195],
  AFTER_LUNCH: [115, 205],
  AFTER_DINNER: [118, 215],
};

async function main() {
  const rand = mulberry32(2026);
  const today = todayInTimezone(config.timezone);
  const passwordHash = await bcrypt.hash(DEMO.password, 10);

  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [DEMO.name, DEMO.email, passwordHash]
    );
    const userId = rows[0].id;
    await client.query('DELETE FROM readings WHERE user_id = $1', [userId]);

    let inserted = 0;
    for (let i = 0; i < DAYS; i += 1) {
      const date = addDays(today, -i);
      for (const slot of SLOT_KEYS) {
        // Today is left partly empty on purpose so the app shows an in-progress day.
        if (i === 0 && slot !== 'MORNING_FASTING') continue;
        // Skip ~12% of readings, like a real patient who forgets sometimes.
        if (rand() < 0.12) continue;

        const [lo, hi] = RANGES[slot];
        let value = Math.round(lo + rand() * (hi - lo));
        const roll = rand();
        if (roll < 0.04) value = 58 + Math.round(rand() * 10); // occasional low
        else if (roll > 0.96) value = 215 + Math.round(rand() * 55); // occasional high

        await client.query(
          'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
          [userId, date, slot, value]
        );
        inserted += 1;
      }
    }
    console.log(`Seeded ${inserted} readings for ${DEMO.email}`);
  });

  console.log(`Log in with  email: ${DEMO.email}   password: ${DEMO.password}`);
}

main()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
