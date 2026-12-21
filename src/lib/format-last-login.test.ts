import { describe, expect, it } from 'vitest';
import { formatLastLogin } from './format-last-login';

describe('formatLastLogin', () => {
  it('shows that the user has never signed in', () => {
    expect(formatLastLogin(null)).toBe('Aldrig');
  });

  it('formats the latest sign-in as Swedish date and time in Stockholm time', () => {
    expect(formatLastLogin('2026-12-21T20:44:00.000Z')).toBe('2026-12-21 21:44');
  });

  it('handles daylight saving time in Stockholm', () => {
    expect(formatLastLogin('2026-07-01T10:15:00.000Z')).toBe('2026-07-01 12:15');
  });

  it('does not present an invalid timestamp as a real login', () => {
    expect(formatLastLogin('not-a-date')).toBe('Okänt datum');
  });
});
