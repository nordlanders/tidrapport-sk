import { describe, expect, it } from 'vitest';
import { formatHoursInput, parseHoursInput, stepHours, weekdayIndex } from './day-view';

describe('weekdayIndex', () => {
  it('counts Monday as the first day of the week', () => {
    expect(weekdayIndex(new Date(2026, 11, 21))).toBe(0); // Monday
    expect(weekdayIndex(new Date(2026, 11, 24))).toBe(3); // Thursday
    expect(weekdayIndex(new Date(2026, 11, 27))).toBe(6); // Sunday
  });
});

describe('stepHours', () => {
  it('moves in half hours', () => {
    expect(stepHours(0, 1)).toBe(0.5);
    expect(stepHours(8, -1)).toBe(7.5);
  });

  it('snaps uneven values to the next half hour', () => {
    expect(stepHours(7.25, 1)).toBe(7.5);
    expect(stepHours(7.25, -1)).toBe(7);
  });

  it('never goes below 0 or above 16 hours', () => {
    expect(stepHours(0, -1)).toBe(0);
    expect(stepHours(16, 1)).toBe(16);
  });
});

describe('hours input', () => {
  it('reads decimal comma and treats empty as 0', () => {
    expect(parseHoursInput('7,5')).toBe(7.5);
    expect(parseHoursInput(' 8 ')).toBe(8);
    expect(parseHoursInput('')).toBe(0);
  });

  it('rejects text and negative values', () => {
    expect(parseHoursInput('abc')).toBeNull();
    expect(parseHoursInput('-1')).toBeNull();
  });

  it('shows hours with decimal comma and leaves 0 empty', () => {
    expect(formatHoursInput(7.5)).toBe('7,5');
    expect(formatHoursInput(0)).toBe('');
  });
});
