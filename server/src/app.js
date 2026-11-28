const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { config } = require('./config');
const { SLOTS, MIN_VALUE, MAX_VALUE } = require('./constants/slots');
const { todayInTimezone } = require('./utils/dateRanges');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Set TRUST_PROXY=1 when running behind a reverse proxy (e.g. the nginx container).
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Public constants the UI needs (so labels and limits live in one place).
app.get('/api/meta', (req, res) =>
  res.json({ today: todayInTimezone(config.timezone), slots: SLOTS, min: MIN_VALUE, max: MAX_VALUE })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/readings', require('./routes/readings'));
app.use('/api/reports', require('./routes/reports'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
