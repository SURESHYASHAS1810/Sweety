const express = require('express');
const { pool, withTransaction } = require('../db');
const { config } = require('../config');
const { HttpError } = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { validateReadingInput, MESSAGES } = require('../validators/readings');
const { isValidDateString, todayInTimezone } = require('../utils/dateRanges');
const { SLOT_KEYS, SLOT_LABELS, MAX_READINGS_PER_DAY } = require('../constants/slots');

const router = express.Router();
router.use(requireAuth);

const COLUMNS = 'id, reading_date AS date, slot, value, created_at, updated_at';
const SLOT_ORDER_SQL = `array_position(ARRAY[${SLOT_KEYS.map((k) => `'${k}'`).join(',')}], slot)`;

const article = (label) => (/^[aeiou]/i.test(label) ? 'an' : 'a');
const duplicateMessage = (slot) =>
  `You already have ${article(SLOT_LABELS[slot])} ${SLOT_LABELS[slot]} reading for this date.`;

const serialize = (row) => ({
  id: row.id,
  date: row.date,
  slot: row.slot,
  slotLabel: SLOT_LABELS[row.slot],
  value: row.value,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const todayForUser = () => todayInTimezone(config.timezone);

/**
 * Applies the business rules that need the database, then inserts or updates.
 * A per-user-per-day advisory lock makes the "max 4 / one per slot" checks safe
 * even if two requests arrive at the same moment.
 */
function saveReading({ userId, id = null, value, date, slot }) {
  return withTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1::int, hashtext($2))', [userId, date]);

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS count FROM readings
        WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3::int)`,
      [userId, date, id]
    );
    if (countRows[0].count >= MAX_READINGS_PER_DAY) {
      throw new HttpError(409, MESSAGES.maxPerDay);
    }

    const { rows: dupRows } = await client.query(
      `SELECT 1 FROM readings
        WHERE user_id = $1 AND reading_date = $2 AND slot = $3 AND ($4::int IS NULL OR id <> $4::int)`,
      [userId, date, slot, id]
    );
    if (dupRows.length) throw new HttpError(409, duplicateMessage(slot));

    if (id === null) {
      const { rows } = await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [userId, date, slot, value]
      );
      return rows[0];
    }

    const { rows } = await client.query(
      `UPDATE readings
          SET reading_date = $3, slot = $4, value = $5, updated_at = now()
        WHERE id = $1 AND user_id = $2
        RETURNING ${COLUMNS}`,
      [id, userId, date, slot, value]
    );
    if (!rows[0]) throw new HttpError(404, 'Reading not found.');
    return rows[0];
  });
}

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Reading not found.');
  return id;
}

function validateOrThrow(body) {
  const { error, data } = validateReadingInput(body, todayForUser());
  if (error) throw new HttpError(400, error);
  return data;
}

// GET /api/readings?date=YYYY-MM-DD | from=&to=  &page=1&limit=20&order=asc|desc
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { date, from, to } = req.query;
    for (const [name, v] of [['date', date], ['from', from], ['to', to]]) {
      if (v !== undefined && !isValidDateString(v)) {
        throw new HttpError(400, `"${name}" must be a valid date in YYYY-MM-DD format.`);
      }
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
    const direction = req.query.order === 'asc' ? 'ASC' : 'DESC';

    const where = ['user_id = $1'];
    const params = [req.user.id];
    if (date) {
      params.push(date);
      where.push(`reading_date = $${params.length}`);
    }
    if (from) {
      params.push(from);
      where.push(`reading_date >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      where.push(`reading_date <= $${params.length}`);
    }
    const whereSql = where.join(' AND ');

    const { rows: totalRows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM readings WHERE ${whereSql}`,
      params
    );
    const total = totalRows[0].total;

    const { rows } = await pool.query(
      `SELECT ${COLUMNS} FROM readings
        WHERE ${whereSql}
        ORDER BY reading_date ${direction}, ${SLOT_ORDER_SQL} ASC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    );

    res.json({
      data: rows.map(serialize),
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = validateOrThrow(req.body);
    const row = await saveReading({ userId: req.user.id, ...data });
    res.status(201).json({ reading: serialize(row) });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = validateOrThrow(req.body);
    const row = await saveReading({ userId: req.user.id, id, ...data });
    res.json({ reading: serialize(row) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { rowCount } = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [
      id,
      req.user.id,
    ]);
    if (!rowCount) throw new HttpError(404, 'Reading not found.');
    res.status(204).end();
  })
);

module.exports = router;
