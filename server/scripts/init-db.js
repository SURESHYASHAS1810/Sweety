// Creates the tables (safe to run more than once). Usage: npm run db:init
const fs = require('fs');
const path = require('path');
const { config, assertConfig } = require('../src/config');

assertConfig();
const { pool } = require('../src/db');

async function main() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(sql);
  console.log(`Database ready (${new URL(config.databaseUrl).pathname.slice(1)}).`);
}

main()
  .catch((err) => {
    console.error('Could not set up the database:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
