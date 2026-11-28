const express = require('express');
const { pool } = require('../db');
const { config } = require('../config');
const { HttpError } = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { SLOT_KEYS, SLOT_LABELS } = require('../constants/slots');
const {
  isValidDateString,
  todayInTimezone,
  getReportRanges,
  formatRange,
} = require('../utils/dateRanges');
const { MESSAGES } = require('../validators/readings');

const router = express.Router();
router.use(requireAuth);

/** highest / lowest / average (1 decimal) / count for one user in a date range. */
async function getStats(userId, from, to) {
  const { rows } = await pool.query(
    `SELECT MAX(value)              AS highest,
            MIN(value)              AS lowest,
            ROUND(AVG(value), 1)    AS average,
            COUNT(*)::int           AS count
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  const r = rows[0];
  return {
    highest: r.highest,
    lowest: r.lowest,
    average: r.average === null ? null : Number(r.average),
    count: r.count,
  };
}

async function getReadings(userId, from, to) {
  const order = `array_position(ARRAY[${SLOT_KEYS.map((k) => `'${k}'`).join(',')}], slot)`;
  const { rows } = await pool.query(
    `SELECT id, reading_date AS date, slot, value
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
      ORDER BY reading_date, ${order}`,
    [userId, from, to]
  );
  return rows.map((r) => ({ ...r, slotLabel: SLOT_LABELS[r.slot] }));
}

/** Reads ?date=, defaults to today, rejects bad or future dates. */
function selectedDate(req) {
  const today = todayInTimezone(config.timezone);
  const date = req.query.date ?? today;
  if (!isValidDateString(date)) throw new HttpError(400, 'Please enter a valid date.');
  if (date > today) throw new HttpError(400, MESSAGES.dateFuture);
  return date;
}

function buildReport(type) {
  return asyncHandler(async (req, res) => {
    const date = selectedDate(req);
    const ranges = getReportRanges(date);
    const { from, to } = ranges[type];

    const report = {
      type,
      selectedDate: date,
      range: { from, to },
      rangeLabel: formatRange(from, to),
      stats: await getStats(req.user.id, from, to),
    };
    // The daily report also lists every reading with its slot.
    if (type === 'daily') report.readings = await getReadings(req.user.id, from, to);

    res.json(report);
  });
}

router.get('/daily', buildReport('daily'));
router.get('/month-to-date', buildReport('monthToDate'));
router.get('/monthly', buildReport('monthly'));

module.exports = router;
