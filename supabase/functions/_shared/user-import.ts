export const importRoles = { Medarbetare: 'employee', Linjechef: 'line_manager', Godkännare: 'approver' } as const;
export type ImportRole = typeof importRoles[keyof typeof importRoles];
export interface ImportUser {
  rowNumber: number;
  fullName: string;
  email: string;
  organizationId: string;
  role: ImportRole;
}
export interface ImportResult {
  rowNumber: number;
  email: string;
  status: 'ready' | 'created' | 'skipped' | 'error';
  message: string;
  password?: string;
}
export const normalizeImportText = (value: string): string => value.trim().toLocaleLowerCase('sv-SE');
export function validateImportUser(row: ImportUser): string | null {
  if (!Number.isInteger(row.rowNumber) || row.rowNumber < 2) return 'Ogiltigt radnummer';
  if (!row.fullName.trim() || row.fullName.length > 200) return 'Ange namn med högst 200 tecken';
  if (row.email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) return 'Ange en giltig e-postadress';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.organizationId)) return 'Välj en befintlig organisation';
  if (!Object.values(importRoles).includes(row.role)) return 'Roll måste vara Medarbetare, Linjechef eller Godkännare';
  return null;
}
export function generateImportPassword(): string {
  // Uniform selection from 64 characters; 24 independent characters = 144 bits.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), value => alphabet[value & 63]).join('');
}
