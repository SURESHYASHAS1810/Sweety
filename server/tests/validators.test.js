const { validateReadingInput } = require('../src/validators/readings');

const TODAY = '2026-11-28';
const valid = { value: 120, date: '2026-11-20', slot: 'AFTER_LUNCH' };

describe('validateReadingInput', () => {
  test('accepts a valid reading', () => {
    expect(validateReadingInput(valid, TODAY)).toEqual({ data: valid });
  });

  test('accepts the boundaries 40 and 600, and numeric strings', () => {
    expect(validateReadingInput({ ...valid, value: 40 }, TODAY).data.value).toBe(40);
    expect(validateReadingInput({ ...valid, value: 600 }, TODAY).data.value).toBe(600);
    expect(validateReadingInput({ ...valid, value: '135' }, TODAY).data.value).toBe(135);
  });

  test.each([undefined, null, '', '   '])('requires a value (%p)', (value) => {
    expect(validateReadingInput({ ...valid, value }, TODAY).error).toBe('Please enter a glucose value.');
  });

  test.each([39, 601, 0, -5, 100.5, 'abc', '12.5', NaN])('rejects value %p', (value) => {
    expect(validateReadingInput({ ...valid, value }, TODAY).error).toBe(
      'Value must be between 40 and 600 mg/dl.'
    );
  });

  test('rejects a future date but allows today', () => {
    expect(validateReadingInput({ ...valid, date: '2026-11-29' }, TODAY).error).toBe(
      'Date cannot be in the future.'
    );
    expect(validateReadingInput({ ...valid, date: TODAY }, TODAY).data).toBeDefined();
  });

  test('rejects missing / invalid slot and date', () => {
    expect(validateReadingInput({ ...valid, slot: undefined }, TODAY).error).toBe('Please choose a time slot.');
    expect(validateReadingInput({ ...valid, slot: 'MIDNIGHT' }, TODAY).error).toBe('Please choose a time slot.');
    expect(validateReadingInput({ ...valid, date: undefined }, TODAY).error).toBe('Please choose a date.');
    expect(validateReadingInput({ ...valid, date: '2026-02-31' }, TODAY).error).toBe('Please enter a valid date.');
  });
});
