const request = require('supertest');
const { app, pool, setupDatabase, resetDatabase, closeDatabase, createUser } = require('./helpers');

beforeAll(setupDatabase);
beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('POST /api/auth/register', () => {
  test('creates a user, returns a token, and stores a bcrypt hash (never the plain password)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: expect.any(Number), name: 'Asha', email: 'asha@example.com' });
    expect(res.body.user.password_hash).toBeUndefined();

    const { rows } = await pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toBe('Password123');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$10\$/); // bcrypt format
  });

  test('rejects duplicate emails (case-insensitive)', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'Password123' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  test.each([
    [{ name: '', email: 'a@b.co', password: 'Password123' }, 'Please enter your name.'],
    [{ name: 'A', email: 'not-an-email', password: 'Password123' }, 'Please enter a valid email address.'],
    [{ name: 'A', email: 'a@b.co', password: 'short' }, 'Password must be at least 8 characters.'],
  ])('validates input %#', async (body, message) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
  });
});

describe('POST /api/auth/login and protected routes', () => {
  test('logs in with the right password and rejects the wrong one', async () => {
    const { body } = await createUser({ email: 'login@example.com' });

    const ok = await request(app).post('/api/auth/login').send({ email: 'LOGIN@example.com', password: body.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));

    const bad = await request(app).post('/api/auth/login').send({ email: 'login@example.com', password: 'wrong-password' });
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe('Incorrect email or password.');

    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'whatever123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toBe('Incorrect email or password.');
  });

  test('protected routes need a valid token', async () => {
    expect((await request(app).get('/api/readings')).status).toBe(401);
    expect((await request(app).get('/api/reports/daily')).status).toBe(401);
    expect((await request(app).get('/api/readings').set('Authorization', 'Bearer garbage')).status).toBe(401);

    const { auth } = await createUser();
    expect((await request(app).get('/api/auth/me').set('Authorization', auth)).status).toBe(200);
    expect((await request(app).get('/api/readings').set('Authorization', auth)).status).toBe(200);
  });
});
