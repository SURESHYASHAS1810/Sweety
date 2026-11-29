// General guidance only (mg/dl). People should follow the targets their doctor gives them.
export const TARGET_LOW = 70;
export const TARGET_HIGH = 180;

export const STATUS = {
  low: { key: 'low', label: 'Low', hint: `Below ${TARGET_LOW}` },
  in: { key: 'in', label: 'In range', hint: `${TARGET_LOW}–${TARGET_HIGH}` },
  high: { key: 'high', label: 'High', hint: `Above ${TARGET_HIGH}` },
};

export function classify(value) {
  if (value < TARGET_LOW) return STATUS.low;
  if (value > TARGET_HIGH) return STATUS.high;
  return STATUS.in;
}
