/** Share of the expected working time that must be registered before a week can be submitted. */
export const MINIMUM_WEEK_SHARE = 0.75;

export interface DayHours {
  expected: number;
  worked: number;
  absence: number;
}

const round = (hours: number) => Math.round(hours * 100) / 100;

/** Working time left to do on a day once registered absence is taken off. */
export const expectedAfterAbsence = (expected: number, absence: number): number => Math.max(0, expected - absence);

/**
 * Absence lowers the expected time and is therefore never counted as worked time too.
 * Counting it on both sides would make a half-empty week look complete.
 */
export function summarizeWeekHours(days: readonly DayHours[]) {
  const worked = round(days.reduce((sum, day) => sum + day.worked, 0));
  const absence = round(days.reduce((sum, day) => sum + day.absence, 0));
  const expected = round(days.reduce((sum, day) => sum + expectedAfterAbsence(day.expected, day.absence), 0));
  const minimum = round(expected * MINIMUM_WEEK_SHARE);
  return { worked, absence, expected, minimum, meetsMinimum: worked >= minimum, isComplete: worked >= expected };
}
