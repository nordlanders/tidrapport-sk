import { describe, expect, it } from 'vitest';
import {
  auditActionLabel, auditChangeText, describeAuditChanges, formatAuditTime, formatAuditValue,
  nextDay, sanitizeAuditSearch, stockholmDayStart,
} from './audit-log';

describe('audit log display', () => {
  it('names linked things as added and other things as created', () => {
    expect(auditActionLabel('insert', 'role')).toBe('Tillagd');
    expect(auditActionLabel('insert', 'project')).toBe('Skapad');
    expect(auditActionLabel('update', 'project')).toBe('Ändrad');
    expect(auditActionLabel('delete', 'role')).toBe('Borttagen');
  });

  it('shows previous and new value for each changed field', () => {
    const changes = describeAuditChanges({
      organization_id: { old: 'IT', new: 'Ekonomi' },
      team_id: { old: null, new: 'Applikationsförvaltning' },
      manager_id: { old: null, new: 'Anna Andersson' },
      budget_hours: { old: null, new: 1250.5 },
    });
    expect(changes.map((change) => change.label)).toEqual(['Ansvarig chef', 'Organisation', 'Team', 'Timbudget']);
    expect(auditChangeText(changes[0], 'update')).toBe('– → Anna Andersson');
    expect(auditChangeText(changes[1], 'update')).toBe('IT → Ekonomi');
    expect(auditChangeText(changes[2], 'update')).toBe('– → Applikationsförvaltning');
    expect(auditChangeText(changes[3], 'update')).toBe(`– → ${formatAuditValue('budget_hours', 1250.5)}`);
    expect(formatAuditValue('budget_hours', 1250.5)).toContain(',50');
  });

  it('shows only the existing value for created and removed rows', () => {
    const [role] = describeAuditChanges({ role: { old: null, new: 'line_manager' } });
    expect(auditChangeText(role, 'insert')).toBe('Linjechef');
    const [removed] = describeAuditChanges({ role: { old: 'admin', new: null } });
    expect(auditChangeText(removed, 'delete')).toBe('Administratör');
  });

  it('writes yes and no for switches and tolerates unexpected data', () => {
    expect(formatAuditValue('active', true)).toBe('Ja');
    expect(formatAuditValue('active', false)).toBe('Nej');
    expect(describeAuditChanges(null)).toEqual([]);
    expect(describeAuditChanges({ name: 'oväntat' })[0].newValue).toBe('–');
  });
});

describe('audit log dates', () => {
  it('formats time in Swedish time as YYYY-MM-DD HH:mm', () => {
    expect(formatAuditTime('2026-12-22T19:19:00Z')).toBe('2026-12-22 20:19');
    expect(formatAuditTime('2026-07-01T22:30:00Z')).toBe('2026-07-02 00:30');
  });
  it('starts a day at Swedish midnight in winter and summer', () => {
    expect(stockholmDayStart('2026-12-22')).toBe('2026-12-21T23:00:00.000Z');
    expect(stockholmDayStart('2026-07-01')).toBe('2026-06-30T22:00:00.000Z');
  });
  it('steps over month and year ends', () => {
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2026-02-28')).toBe('2026-03-01');
  });
  it('keeps a search to plain text', () => {
    expect(sanitizeAuditSearch('  Anna, (admin)%_ ')).toBe('Anna admin');
  });
});
