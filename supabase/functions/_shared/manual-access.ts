// Which manuals a signed-in user may read. Shared by the help-content function, which enforces it, and the
// app, which uses it to choose tabs. Everyone is an ordinary user too, so the user manual is always included.
export const MANUAL_KINDS = ['user', 'manager', 'economy', 'portfolio', 'admin'] as const;
export type ManualKind = (typeof MANUAL_KINDS)[number];

export interface ManualReader {
  roles: readonly string[];
  /** Deputy for a manager or approver today. */
  isDeputy: boolean;
}

const MANUAL_ROLES: Record<Exclude<ManualKind, 'user'>, readonly string[]> = {
  manager: ['admin', 'line_manager', 'approver'],
  economy: ['admin', 'economy'],
  portfolio: ['admin', 'line_manager', 'portfolio_manager'],
  admin: ['admin'],
};

export function canReadManual(manual: ManualKind, reader: ManualReader): boolean {
  if (manual === 'user') return true;
  if (manual === 'manager' && reader.isDeputy) return true;
  return MANUAL_ROLES[manual].some((role) => reader.roles.includes(role));
}

export const readableManuals = (reader: ManualReader): ManualKind[] =>
  MANUAL_KINDS.filter((manual) => canReadManual(manual, reader));
