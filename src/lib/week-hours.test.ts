import { describe, expect, it } from 'vitest';
import { summarizeWeekHours, type DayHours } from './week-hours';

const day = (worked: number, absence = 0, expected = 8): DayHours => ({ expected, worked, absence });

describe('week hours at submission', () => {
  it('does not accept 20 hours of vacation and no work as a complete week', () => {
    const week = summarizeWeekHours([day(0, 8), day(0, 8), day(0, 4), day(0), day(0)]);
    expect(week).toMatchObject({ worked: 0, absence: 20, expected: 20, minimum: 15, meetsMinimum: false, isComplete: false });
  });
  it('accepts a full week of absence', () => {
    expect(summarizeWeekHours(Array.from({ length: 5 }, () => day(0, 8)))).toMatchObject({ expected: 0, meetsMinimum: true, isComplete: true });
  });
  it('accepts work that fills the time left after absence', () => {
    expect(summarizeWeekHours([day(0, 8), day(0, 8), day(4, 4), day(8), day(8)])).toMatchObject({ worked: 20, expected: 20, isComplete: true });
  });
  it('allows submission from 75 percent of the expected time', () => {
    expect(summarizeWeekHours([day(8), day(8), day(8), day(6), day(0)])).toMatchObject({ meetsMinimum: true, isComplete: false });
    expect(summarizeWeekHours([day(8), day(8), day(8), day(5.5), day(0)]).meetsMinimum).toBe(false);
  });
  it('does not let absence on a day off lower the time expected on other days', () => {
    expect(summarizeWeekHours([day(8), day(0, 8, 0)]).expected).toBe(8);
  });
});
