const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');

async function setupDatabase() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(sql);
}

async function resetDatabase() {
  await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
}

async function closeDatabase() {
  await pool.end();
}

let counter = 0;
/** Registers a fresh user and returns { token, user, auth } where auth is the header value. */
async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'Password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, auth: `Bearer ${res.body.token}`, body };
}

const addReading = (auth, reading) =>
  request(app).post('/api/readings').set('Authorization', auth).send(reading);

module.exports = { app, pool, setupDatabase, resetDatabase, closeDatabase, createUser, addReading };
