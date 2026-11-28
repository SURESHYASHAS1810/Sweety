const SLOTS = [
  { key: 'MORNING_FASTING', label: 'Morning (fasting)' },
  { key: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { key: 'AFTER_LUNCH', label: 'After lunch' },
  { key: 'AFTER_DINNER', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

module.exports = { SLOTS, SLOT_KEYS, SLOT_LABELS, MIN_VALUE, MAX_VALUE, MAX_READINGS_PER_DAY };
