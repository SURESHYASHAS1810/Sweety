const request = require('supertest');
const { app, setupDatabase, resetDatabase, closeDatabase, createUser, addReading } = require('./helpers');

// Mirrors the example in the brief, shifted to 2025 so the dates are always in the past.
const SELECTED = '2025-10-15';

let user;
beforeAll(setupDatabase);
beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
});
afterAll(closeDatabase);

const get = (path, auth = user.auth) => request(app).get(path).set('Authorization', auth);

async function seedExample() {
  await addReading(user.auth, { value: 100, date: '2025-10-15', slot: 'MORNING_FASTING' });
  await addReading(user.auth, { value: 151, date: '2025-10-15', slot: 'AFTER_BREAKFAST' });
  await addReading(user.auth, { value: 130, date: '2025-10-03', slot: 'AFTER_LUNCH' });
  await addReading(user.auth, { value: 200, date: '2025-10-20', slot: 'AFTER_LUNCH' }); // after selected date: excluded from MTD
  await addReading(user.auth, { value: 90, date: '2025-09-01', slot: 'MORNING_FASTING' });
  await addReading(user.auth, { value: 111, date: '2025-09-30', slot: 'AFTER_DINNER' });
  await addReading(user.auth, { value: 300, date: '2025-08-31', slot: 'AFTER_DINNER' }); // outside previous month
  await addReading(user.auth, { value: 55, date: '2025-10-01', slot: 'AFTER_DINNER' });
}

describe('GET /api/reports', () => {
  test('daily report: stats for the selected date plus the readings with slots', async () => {
    await seedExample();
    const res = await get(`/api/reports/daily?date=${SELECTED}`);
    expect(res.status).toBe(200);
    expect(res.body.rangeLabel).toBe('15 Oct 2025');
    expect(res.body.stats).toEqual({ highest: 151, lowest: 100, average: 125.5, count: 2 });
    expect(res.body.readings.map((r) => [r.slotLabel, r.value])).toEqual([
      ['Morning (fasting)', 100],
      ['After breakfast', 151],
    ]);
  });

  test('month-to-date report: 1st of the month up to the selected date', async () => {
    await seedExample();
    const res = await get(`/api/reports/month-to-date?date=${SELECTED}`);
    expect(res.body.range).toEqual({ from: '2025-10-01', to: '2025-10-15' });
    expect(res.body.rangeLabel).toBe('1 Oct – 15 Oct 2025');
    // readings: 100, 151, 130, 55  -> avg 109
    expect(res.body.stats).toEqual({ highest: 151, lowest: 55, average: 109, count: 4 });
    expect(res.body.readings).toBeUndefined();
  });

  test('monthly report: the whole previous month', async () => {
    await seedExample();
    const res = await get(`/api/reports/monthly?date=${SELECTED}`);
    expect(res.body.range).toEqual({ from: '2025-09-01', to: '2025-09-30' });
    expect(res.body.rangeLabel).toBe('1 Sep – 30 Sep 2025');
    expect(res.body.stats).toEqual({ highest: 111, lowest: 90, average: 100.5, count: 2 });
  });

  test('average is rounded to 1 decimal', async () => {
    await addReading(user.auth, { value: 100, date: SELECTED, slot: 'MORNING_FASTING' });
    await addReading(user.auth, { value: 101, date: SELECTED, slot: 'AFTER_BREAKFAST' });
    await addReading(user.auth, { value: 101, date: SELECTED, slot: 'AFTER_LUNCH' });
    const res = await get(`/api/reports/daily?date=${SELECTED}`);
    expect(res.body.stats.average).toBe(100.7); // 100.666...
  });

  test('empty periods return count 0 and null stats', async () => {
    const res = await get(`/api/reports/monthly?date=${SELECTED}`);
    expect(res.status).toBe(200);
    expect(res.body.stats).toEqual({ highest: null, lowest: null, average: null, count: 0 });
  });

  test("reports only include the logged-in user's readings", async () => {
    const other = await createUser();
    await addReading(other.auth, { value: 500, date: SELECTED, slot: 'AFTER_LUNCH' });
    await addReading(user.auth, { value: 100, date: SELECTED, slot: 'AFTER_LUNCH' });
    const res = await get(`/api/reports/daily?date=${SELECTED}`);
    expect(res.body.stats).toEqual({ highest: 100, lowest: 100, average: 100, count: 1 });
  });

  test('rejects invalid or future dates', async () => {
    expect((await get('/api/reports/daily?date=nope')).status).toBe(400);
    const future = await get('/api/reports/daily?date=2999-01-01');
    expect(future.status).toBe(400);
    expect(future.body.error).toBe('Date cannot be in the future.');
  });

  test('defaults to today when no date is given', async () => {
    expect((await get('/api/reports/daily')).status).toBe(200);
  });
});
