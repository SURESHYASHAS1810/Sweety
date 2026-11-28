// All dates are handled as plain 'YYYY-MM-DD' strings and calculated in UTC,
// so the server's local timezone can never shift a date by one day.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => d.toISOString().slice(0, 10);

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && toIso(d) === value; // rejects e.g. 2026-02-31
}

/** Today's date (YYYY-MM-DD) in the given IANA timezone. */
function todayInTimezone(timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/**
 * Date ranges for the three reports, relative to the selected date.
 *  - daily:       the selected date
 *  - monthToDate: 1st of that month -> selected date
 *  - monthly:     the whole previous calendar month
 */
function getReportRanges(dateStr) {
  const [year, month] = dateStr.split('-').map(Number);
  const prevStart = new Date(Date.UTC(year, month - 2, 1));
  const prevEnd = new Date(Date.UTC(year, month - 1, 0)); // day 0 = last day of previous month
  return {
    daily: { from: dateStr, to: dateStr },
    monthToDate: { from: `${year}-${pad(month)}-01`, to: dateStr },
    monthly: { from: toIso(prevStart), to: toIso(prevEnd) },
  };
}

function parts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

/** "15 Oct 2026" */
function formatDay(dateStr) {
  const { y, m, d } = parts(dateStr);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "1 Oct – 15 Oct 2026" (or a single day when from === to) */
function formatRange(from, to) {
  if (from === to) return formatDay(from);
  const a = parts(from);
  const b = parts(to);
  const left = a.y === b.y ? `${a.d} ${MONTHS[a.m - 1]}` : formatDay(from);
  return `${left} – ${formatDay(to)}`;
}

module.exports = {
  isValidDateString,
  todayInTimezone,
  addDays,
  getReportRanges,
  formatDay,
  formatRange,
};
