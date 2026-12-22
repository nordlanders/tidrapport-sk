import { describe, expect, it } from 'vitest';
import { parseImportRows } from './user-import';
import { generateImportPassword, validateImportUser } from '../../supabase/functions/_shared/user-import';
const organizationId = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const organizations = [{ id: organizationId, name: 'IT-staben' }];
const headers = ['Namn', 'E-post', 'Organisation', 'Roll'];
const valid = ['Anna Andersson', 'anna@example.se', 'IT-staben', ''];
describe('user import validation', () => {
  it('matches organizations ignoring case and surrounding spaces and defaults to employee', () => {
    const [row] = parseImportRows([headers, ['Anna', ' ANNA@example.se ', ' it-staben ', '']], organizations);
    expect(row).toMatchObject({ email: 'anna@example.se', organizationId, role: 'employee', issue: '' });
  });
  it('rejects an unknown organization', () => {
    expect(parseImportRows([headers, ['Anna', 'anna@example.se', 'Okänd', '']], organizations)[0].issue).not.toBe('');
  });
  it('rejects ambiguous organization names but accepts their ID', () => {
    const duplicate = [...organizations, { id: 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb', name: 'IT-staben' }];
    expect(parseImportRows([headers, valid], duplicate)[0].issue).toContain('inte unikt');
    expect(parseImportRows([headers, ['Anna', 'anna@example.se', organizationId, '']], duplicate)[0].issue).toBe('');
  });
  it('rejects every duplicate email in the same file', () => {
    expect(parseImportRows([headers, valid, ['Bo', 'ANNA@example.se', 'IT-staben', '']], organizations).every(row => row.issue.includes('flera gånger'))).toBe(true);
  });
  it.each(['admin', 'Administratör', 'Okänd'])('does not import unsupported or administrator role %s', role => {
    expect(parseImportRows([headers, ['Anna', 'anna@example.se', 'IT-staben', role]], organizations)[0].issue).toContain('Okänd roll');
  });
  it.each([['Linjechef', 'line_manager'], ['Godkännare', 'approver']])('accepts role %s', (name, role) => {
    expect(parseImportRows([headers, ['Anna', 'anna@example.se', 'IT-staben', name]], organizations)[0]).toMatchObject({ role, issue: '' });
  });
  it('rejects invalid email', () => {
    expect(parseImportRows([headers, ['Anna', 'fel', 'IT-staben', '']], organizations)[0].issue).toContain('e-post');
  });
  it('requires a name', () => {
    expect(parseImportRows([headers, ['', 'anna@example.se', 'IT-staben', '']], organizations)[0].issue).toContain('namn');
  });
  it('retains source row numbers across blank lines', () => {
    expect(parseImportRows([headers, [], valid], organizations)[0].rowNumber).toBe(3);
  });
  it('requires column headers', () => {
    expect(() => parseImportRows([['Namn']], organizations)).toThrow('kolumnerna');
  });
  it('limits files to 100 users', () => {
    expect(() => parseImportRows([headers, ...Array.from({ length: 101 }, () => valid)], organizations)).toThrow('100');
  });
  it('validates roles on the server independently of the file parser', () => {
    const [row] = parseImportRows([headers, valid], organizations);
    expect(validateImportUser({ ...row, role: 'admin' as typeof row.role })).toContain('Roll');
  });
  it('generates different high-entropy start passwords above the minimum length', () => {
    const first = generateImportPassword();
    expect(first).toHaveLength(24);
    expect(first).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(generateImportPassword()).not.toBe(first);
  });
});
