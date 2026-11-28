const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const isTest = process.env.NODE_ENV === 'test';

const config = {
  isTest,
  port: Number(process.env.PORT) || 5000,
  databaseUrl: isTest
    ? process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/sweety_test'
    : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

/** Fail fast with a readable message instead of a cryptic crash later. */
function assertConfig() {
  const missing = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.jwtSecret) missing.push('JWT_SECRET');
  if (missing.length) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(', ')}. Copy .env.example to .env and fill them in.`
    );
  }
}

module.exports = { config, assertConfig };
