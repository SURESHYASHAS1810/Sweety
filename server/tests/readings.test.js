const request = require('supertest');
const { app, setupDatabase, resetDatabase, closeDatabase, createUser, addReading } = require('./helpers');
const { addDays, todayInTimezone } = require('../src/utils/dateRanges');
const { config } = require('../src/config');

const DATE = '2025-10-15'; // always in the past
const today = () => todayInTimezone(config.timezone);

let user;
beforeAll(setupDatabase);
beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
});
afterAll(closeDatabase);

describe('creating readings', () => {
  test('creates a valid reading', async () => {
    const res = await addReading(user.auth, { value: 110, date: DATE, slot: 'MORNING_FASTING' });
    expect(res.status).toBe(201);
    expect(res.body.reading).toMatchObject({
      value: 110,
      date: DATE,
      slot: 'MORNING_FASTING',
      slotLabel: 'Morning (fasting)',
    });
  });

  test('value is required', async () => {
    const res = await addReading(user.auth, { date: DATE, slot: 'AFTER_LUNCH' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Please enter a glucose value.');
  });

  test.each([39, 601, 100.5, 'abc'])('rejects value %p', async (value) => {
    const res = await addReading(user.auth, { value, date: DATE, slot: 'AFTER_LUNCH' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  test.each([40, 600])('accepts boundary value %p', async (value) => {
    const res = await addReading(user.auth, { value, date: DATE, slot: 'AFTER_LUNCH' });
    expect(res.status).toBe(201);
  });

  test('rejects a future date but accepts today', async () => {
    const future = await addReading(user.auth, { value: 100, date: addDays(today(), 1), slot: 'AFTER_LUNCH' });
    expect(future.status).toBe(400);
    expect(future.body.error).toBe('Date cannot be in the future.');

    const now = await addReading(user.auth, { value: 100, date: today(), slot: 'AFTER_LUNCH' });
    expect(now.status).toBe(201);
  });

  test('only one reading per slot per day', async () => {
    await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_LUNCH' });
    const dup = await addReading(user.auth, { value: 120, date: DATE, slot: 'AFTER_LUNCH' });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toBe('You already have an After lunch reading for this date.');

    await addReading(user.auth, { value: 100, date: DATE, slot: 'MORNING_FASTING' });
    const dup2 = await addReading(user.auth, { value: 90, date: DATE, slot: 'MORNING_FASTING' });
    expect(dup2.body.error).toBe('You already have a Morning (fasting) reading for this date.');
  });

  test('maximum 4 readings per day', async () => {
    for (const slot of ['MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER']) {
      expect((await addReading(user.auth, { value: 100, date: DATE, slot })).status).toBe(201);
    }
    const fifth = await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_DINNER' });
    expect(fifth.status).toBe(409);
    expect(fifth.body.error).toBe('You can add only 4 readings per day.');

    // A different day is unaffected.
    const other = await addReading(user.auth, { value: 100, date: addDays(DATE, 1), slot: 'AFTER_DINNER' });
    expect(other.status).toBe(201);
  });

  test('concurrent duplicate requests create only one reading', async () => {
    const payload = { value: 100, date: DATE, slot: 'AFTER_BREAKFAST' };
    const results = await Promise.all([addReading(user.auth, payload), addReading(user.auth, payload), addReading(user.auth, payload)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
  });
});

describe('listing, editing and deleting', () => {
  test('lists readings for a date in slot order, with pagination info', async () => {
    await addReading(user.auth, { value: 150, date: DATE, slot: 'AFTER_DINNER' });
    await addReading(user.auth, { value: 95, date: DATE, slot: 'MORNING_FASTING' });
    await addReading(user.auth, { value: 120, date: addDays(DATE, 1), slot: 'AFTER_LUNCH' });

    const res = await request(app).get(`/api/readings?date=${DATE}`).set('Authorization', user.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((r) => r.slot)).toEqual(['MORNING_FASTING', 'AFTER_DINNER']);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
  });

  test('paginates with ?page and ?limit', async () => {
    for (let i = 0; i < 5; i += 1) {
      await addReading(user.auth, { value: 100 + i, date: addDays(DATE, i), slot: 'AFTER_LUNCH' });
    }
    const res = await request(app).get('/api/readings?page=2&limit=2').set('Authorization', user.auth);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
  });

  test('edits a reading, and re-applies the rules', async () => {
    const { body } = await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_LUNCH' });
    await addReading(user.auth, { value: 90, date: DATE, slot: 'AFTER_DINNER' });
    const id = body.reading.id;

    const edit = await request(app).put(`/api/readings/${id}`).set('Authorization', user.auth)
      .send({ value: 175, date: DATE, slot: 'AFTER_LUNCH' });
    expect(edit.status).toBe(200);
    expect(edit.body.reading.value).toBe(175);

    const clash = await request(app).put(`/api/readings/${id}`).set('Authorization', user.auth)
      .send({ value: 175, date: DATE, slot: 'AFTER_DINNER' });
    expect(clash.status).toBe(409);
    expect(clash.body.error).toBe('You already have an After dinner reading for this date.');

    const bad = await request(app).put(`/api/readings/${id}`).set('Authorization', user.auth)
      .send({ value: 20, date: DATE, slot: 'AFTER_LUNCH' });
    expect(bad.status).toBe(400);
  });

  test('moving a reading onto a full day is blocked', async () => {
    for (const slot of ['MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER']) {
      await addReading(user.auth, { value: 100, date: DATE, slot });
    }
    const { body } = await addReading(user.auth, { value: 100, date: addDays(DATE, 1), slot: 'AFTER_LUNCH' });
    const res = await request(app).put(`/api/readings/${body.reading.id}`).set('Authorization', user.auth)
      .send({ value: 100, date: DATE, slot: 'AFTER_LUNCH' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('You can add only 4 readings per day.');
  });

  test('deletes a reading, which frees the slot again', async () => {
    const { body } = await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_LUNCH' });
    const del = await request(app).delete(`/api/readings/${body.reading.id}`).set('Authorization', user.auth);
    expect(del.status).toBe(204);
    expect((await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_LUNCH' })).status).toBe(201);
    const again = await request(app).delete(`/api/readings/${body.reading.id}`).set('Authorization', user.auth);
    expect(again.status).toBe(404);
  });
});

describe('data isolation between users', () => {
  test("a user cannot see, edit or delete someone else's readings", async () => {
    const other = await createUser();
    const { body } = await addReading(other.auth, { value: 222, date: DATE, slot: 'AFTER_LUNCH' });
    const id = body.reading.id;

    const list = await request(app).get(`/api/readings?date=${DATE}`).set('Authorization', user.auth);
    expect(list.body.data).toHaveLength(0);

    const edit = await request(app).put(`/api/readings/${id}`).set('Authorization', user.auth)
      .send({ value: 100, date: DATE, slot: 'AFTER_LUNCH' });
    expect(edit.status).toBe(404);

    const del = await request(app).delete(`/api/readings/${id}`).set('Authorization', user.auth);
    expect(del.status).toBe(404);

    const stillThere = await request(app).get(`/api/readings?date=${DATE}`).set('Authorization', other.auth);
    expect(stillThere.body.data).toHaveLength(1);

    // And the same slot on the same date is free for each user independently.
    expect((await addReading(user.auth, { value: 100, date: DATE, slot: 'AFTER_LUNCH' })).status).toBe(201);
  });
});
