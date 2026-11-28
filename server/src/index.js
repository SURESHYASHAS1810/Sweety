const { config, assertConfig } = require('./config');

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = require('./app');
const { pool } = require('./db');

const server = app.listen(config.port, () => {
  console.log(`Sweety API listening on http://localhost:${config.port}`);
});

function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
