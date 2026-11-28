const {
  getReportRanges,
  isValidDateString,
  addDays,
  formatDay,
  formatRange,
} = require('../src/utils/dateRanges');

describe('getReportRanges', () => {
  test('matches the example in the brief (15 Oct 2026)', () => {
    expect(getReportRanges('2026-10-15')).toEqual({
      daily: { from: '2026-10-15', to: '2026-10-15' },
      monthToDate: { from: '2026-10-01', to: '2026-10-15' },
      monthly: { from: '2026-09-01', to: '2026-09-30' },
    });
  });

  test('January looks back to December of the previous year', () => {
    expect(getReportRanges('2026-01-10').monthly).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  test('March looks back to February (non-leap and leap years)', () => {
    expect(getReportRanges('2026-03-05').monthly).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(getReportRanges('2028-03-05').monthly).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  test('month-to-date on the 1st is a single day', () => {
    expect(getReportRanges('2026-10-01').monthToDate).toEqual({ from: '2026-10-01', to: '2026-10-01' });
  });
});

describe('date helpers', () => {
  test('isValidDateString', () => {
    expect(isValidDateString('2026-10-15')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('15-10-2026')).toBe(false);
    expect(isValidDateString(20261015)).toBe(false);
  });

  test('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('formatting', () => {
    expect(formatDay('2026-10-15')).toBe('15 Oct 2026');
    expect(formatRange('2026-10-01', '2026-10-15')).toBe('1 Oct – 15 Oct 2026');
    expect(formatRange('2026-09-01', '2026-09-30')).toBe('1 Sep – 30 Sep 2026');
    expect(formatRange('2026-10-15', '2026-10-15')).toBe('15 Oct 2026');
  });
});
