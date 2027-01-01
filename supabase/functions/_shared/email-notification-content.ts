export type EmailNotificationKind = 'week_reminder' | 'week_returned';

export interface EmailNotificationContentInput {
  kind: EmailNotificationKind;
  recipientName: string;
  weekStart: string;
  weekEnd: string;
  reviewerName?: string;
  comment?: string;
  appUrl?: string;
}

export interface EmailNotificationContent {
  subject: string;
  text: string;
}

/** ISO week and week-year, calculated in UTC so the result does not depend on the server timezone. */
export function isoWeek(dateIso: string): { week: number; year: number } {
  const date = new Date(`${dateIso}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new Error('Ogiltigt datum');
  const thursday = new Date(date);
  const mondayBasedDay = (date.getUTCDay() + 6) % 7;
  thursday.setUTCDate(date.getUTCDate() + 3 - mondayBasedDay);
  const year = thursday.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(year, 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - firstDay);
  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 24 * 60 * 60 * 1000));
  return { week, year };
}

export function emailWeekLabel(weekStart: string, weekEnd: string): string {
  const { week, year } = isoWeek(weekStart);
  return `v. ${week} ${year} (${weekStart}–${weekEnd})`;
}

/** Builds the Swedish plain-text messages. The same content is used for every configured mail server. */
export function buildEmailNotificationContent(input: EmailNotificationContentInput): EmailNotificationContent {
  const week = emailWeekLabel(input.weekStart, input.weekEnd);
  const recipient = input.recipientName.trim() || 'där';
  const link = input.appUrl && /^https?:\/\/\S+$/.test(input.appUrl) ? input.appUrl : '';
  const login = link ? `Logga in i Tidrapportering: ${link}` : 'Logga in i Tidrapportering.';

  if (input.kind === 'week_returned') {
    const reviewer = input.reviewerName?.trim() ? ` av ${input.reviewerName.trim()}` : '';
    const comment = input.comment?.trim() ? `\nKommentar:\n${input.comment.trim()}\n` : '';
    return {
      subject: `Din tidrapport för ${week.split(' (')[0]} har skickats tillbaka`,
      text: `Hej ${recipient}!\n\nDin tidrapport för ${week} har skickats tillbaka${reviewer}.\n${comment}\nGranska veckan, gör nödvändiga ändringar och skicka in den igen.\n${login}\n`,
    };
  }

  return {
    subject: `Påminnelse: skicka in tidrapporten för ${week.split(' (')[0]}`,
    text: `Hej ${recipient}!\n\nVeckan ${week} har passerat, men din tidrapport är fortfarande inte inskickad.\n\n${login} och skicka in veckan.\n`,
  };
}
