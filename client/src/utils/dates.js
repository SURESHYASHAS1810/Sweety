// Dates are plain 'YYYY-MM-DD' strings everywhere, so the browser's timezone never shifts them.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toIso = (d) => d.toISOString().slice(0, 10);
const parse = (s) => new Date(`${s}T00:00:00Z`);

export function addDays(dateStr, days) {
  const d = parse(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** "15 Oct 2026" */
export function formatDay(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Thu, 15 Oct 2026" */
export function formatLongDay(dateStr) {
  return `${WEEKDAYS[parse(dateStr).getUTCDay()]}, ${formatDay(dateStr)}`;
}

/** "28 Nov" for chart axes */
export function formatShort(dateStr) {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Local calendar date of this browser, used only until the server tells us "today". */
export function localToday() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
