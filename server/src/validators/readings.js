const { SLOT_KEYS, MIN_VALUE, MAX_VALUE } = require('../constants/slots');
const { isValidDateString } = require('../utils/dateRanges');

const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`,
  slotRequired: 'Please choose a time slot.',
  dateRequired: 'Please choose a date.',
  dateInvalid: 'Please enter a valid date.',
  dateFuture: 'Date cannot be in the future.',
  maxPerDay: 'You can add only 4 readings per day.',
};

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/**
 * Validates the shape of a reading payload (no database access).
 * Returns { error } with the first problem found, or { data } with clean values.
 */
function validateReadingInput(body, today) {
  const { value: rawValue, date, slot } = body || {};

  if (isBlank(rawValue)) return { error: MESSAGES.valueRequired };

  let value = NaN;
  if (typeof rawValue === 'number') value = rawValue;
  else if (typeof rawValue === 'string' && /^\d+$/.test(rawValue.trim())) value = Number(rawValue.trim());

  if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
    return { error: MESSAGES.valueRange };
  }

  if (isBlank(slot)) return { error: MESSAGES.slotRequired };
  if (!SLOT_KEYS.includes(slot)) return { error: MESSAGES.slotRequired };

  if (isBlank(date)) return { error: MESSAGES.dateRequired };
  if (!isValidDateString(date)) return { error: MESSAGES.dateInvalid };
  if (date > today) return { error: MESSAGES.dateFuture };

  return { data: { value, date, slot } };
}

module.exports = { validateReadingInput, MESSAGES };
