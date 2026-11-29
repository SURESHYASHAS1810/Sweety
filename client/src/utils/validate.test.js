import { validateReading } from './validate';

const ctx = { min: 40, max: 600, today: '2026-11-28' };
const ok = { value: '120', date: '2026-11-20', slot: 'AFTER_LUNCH' };

describe('validateReading', () => {
  it('accepts a valid reading and the boundaries', () => {
    expect(validateReading(ok, ctx)).toBe('');
    expect(validateReading({ ...ok, value: '40' }, ctx)).toBe('');
    expect(validateReading({ ...ok, value: 600 }, ctx)).toBe('');
  });

  it('requires a value', () => {
    expect(validateReading({ ...ok, value: '' }, ctx)).toBe('Please enter a glucose value.');
    expect(validateReading({ ...ok, value: '  ' }, ctx)).toBe('Please enter a glucose value.');
  });

  it.each(['39', '601', '100.5', '-1', 'abc'])('rejects %s', (value) => {
    expect(validateReading({ ...ok, value }, ctx)).toBe('Value must be between 40 and 600 mg/dl.');
  });

  it('rejects future dates but allows today', () => {
    expect(validateReading({ ...ok, date: '2026-11-29' }, ctx)).toBe('Date cannot be in the future.');
    expect(validateReading({ ...ok, date: '2026-11-28' }, ctx)).toBe('');
  });

  it('asks for a slot', () => {
    expect(validateReading({ ...ok, slot: '' }, ctx)).toBe('Please choose a time slot.');
  });
});
