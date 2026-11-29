// Mirrors the server's rules so people get instant feedback.
// The server still re-checks everything and has the final say.
export const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: (min, max) => `Value must be between ${min} and ${max} mg/dl.`,
  slotRequired: 'Please choose a time slot.',
  dateRequired: 'Please choose a date.',
  dateFuture: 'Date cannot be in the future.',
};

/** Returns an error message string, or '' when the form values look fine. */
export function validateReading({ value, date, slot }, { min, max, today }) {
  const raw = String(value ?? '').trim();
  if (raw === '') return MESSAGES.valueRequired;
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
    return MESSAGES.valueRange(min, max);
  }
  if (!slot) return MESSAGES.slotRequired;
  if (!date) return MESSAGES.dateRequired;
  if (date > today) return MESSAGES.dateFuture;
  return '';
}
