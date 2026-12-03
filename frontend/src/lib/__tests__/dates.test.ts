import { describe, expect, it } from 'vitest';
import { addDays, addMonths, formatIsoDate, monthGrid, parseIso, todayIso } from '../dates';

describe('calendar helpers', () => {
  it('parses only real ISO dates', () => {
    expect(parseIso('2024-02-29')).toEqual({ y: 2024, m: 1, d: 29 });
    expect(parseIso('2026-02-29')).toBeNull();
    expect(parseIso('3/12/2026')).toBeNull();
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('clamps the day when moving by months', () => {
    expect(addMonths({ y: 2026, m: 0, d: 31 }, 1)).toEqual({ y: 2026, m: 1, d: 28 });
    expect(addMonths({ y: 2026, m: 0, d: 15 }, -13)).toEqual({ y: 2024, m: 11, d: 15 });
  });

  it('builds a six-week Monday-first grid', () => {
    const grid = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual({ iso: '2026-11-30', day: 30, inMonth: false });
    expect(grid[1]).toEqual({ iso: '2026-12-01', day: 1, inMonth: true });
    expect(grid.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it('formats for display and reads today from the local calendar', () => {
    expect(formatIsoDate('2026-12-03')).toBe('3 Dec 2026');
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
