import { describe, expect, it } from 'vitest';
import { buildEmailNotificationContent, emailWeekLabel, isoWeek } from '../../supabase/functions/_shared/email-notification-content';

describe('email notification content', () => {
  it('uses the ISO week-year around New Year', () => {
    expect(isoWeek('2027-01-01')).toEqual({ week: 53, year: 2026 });
    expect(isoWeek('2027-01-04')).toEqual({ week: 1, year: 2027 });
    expect(emailWeekLabel('2026-12-21', '2026-12-27')).toBe('v. 52 2026 (2026-12-21–2026-12-27)');
  });

  it('builds a reminder with week dates and login link', () => {
    const message = buildEmailNotificationContent({
      kind: 'week_reminder', recipientName: 'Ada', weekStart: '2026-12-21', weekEnd: '2026-12-27', appUrl: 'https://tidrapport.example.se',
    });
    expect(message.subject).toBe('Påminnelse: skicka in tidrapporten för v. 52 2026');
    expect(message.text).toContain('Hej Ada!');
    expect(message.text).toContain('2026-12-21–2026-12-27');
    expect(message.text).toContain('https://tidrapport.example.se');
  });

  it('includes reviewer and comment when a week is returned', () => {
    const message = buildEmailNotificationContent({
      kind: 'week_returned', recipientName: 'Ada', weekStart: '2026-12-21', weekEnd: '2026-12-27',
      reviewerName: 'Chefen', comment: 'Kontrollera fredagen.',
    });
    expect(message.subject).toBe('Din tidrapport för v. 52 2026 har skickats tillbaka');
    expect(message.text).toContain('skickats tillbaka av Chefen');
    expect(message.text).toContain('Kommentar:\nKontrollera fredagen.');
  });

  it('does not include an unapproved link', () => {
    const message = buildEmailNotificationContent({
      kind: 'week_reminder', recipientName: '', weekStart: '2026-12-21', weekEnd: '2026-12-27', appUrl: 'javascript:alert(1)',
    });
    expect(message.text).toContain('Hej där!');
    expect(message.text).not.toContain('javascript:');
  });
});
