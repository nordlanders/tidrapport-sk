export const ACTIVITY_AUDIENCES = ['all', 'employee', 'manager'] as const;
export type ActivityAudience = typeof ACTIVITY_AUDIENCES[number];

export function activityAudienceLabel(value: string): string {
  switch (value) {
    case 'employee': return 'Medarbetare';
    case 'manager': return 'Chefer';
    default: return 'Alla användare';
  }
}