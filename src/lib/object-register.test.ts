import { describe, expect, it } from 'vitest';
import {
  emptyObjectInput, filterObjects, normalizeObjectInput, parseObjectImportRows, sortObjects, validateObjectInput, type ObjectRow,
} from './object-register';

const input = (overrides: Partial<ReturnType<typeof emptyObjectInput>> = {}) => ({
  ...emptyObjectInput(), ciNumber: 'CI-1', name: 'E-tjänstplattform', organizationId: 'org-1', ...overrides,
});
const row = (overrides: Partial<ObjectRow>): ObjectRow => ({
  id: 'a', ciNumber: 'CI-1', name: 'E-tjänstplattform', systemOwner: 'Anna Andersson', systemAdministrator: null, organizationId: 'org-1',
  organizationName: 'IT-avdelningen', objectNumber: '1234567', serviceType: null, customerId: null, customerName: '', isActive: true, ...overrides,
});
const organizations = [{ id: 'org-1', name: 'IT-avdelningen' }];
const header = ['CI nummer', 'Systemnamn', 'Systemägare', 'Systemförvaltare', 'Organisation', 'Objektnummer'];

describe('validateObjectInput', () => {
  const form = { requireOrganization: true };
  it('accepts an object with a CI number, a name and an organization', () => {
    expect(validateObjectInput(input(), form)).toBeNull();
  });
  it('requires a CI number or an object number', () => {
    expect(validateObjectInput(input({ ciNumber: ' ' }), form)).toBe('Ange CI-nummer eller objektnummer.');
    expect(validateObjectInput(input({ ciNumber: '', objectNumber: '1234567' }), form)).toBeNull();
  });
  it('requires a system name', () => {
    expect(validateObjectInput(input({ name: '  ' }), form)).toBe('Ange systemnamn.');
  });
  it('requires exactly seven digits in the object number', () => {
    for (const objectNumber of ['123456', '12345678', 'OBJ-001', '12345a7']) {
      expect(validateObjectInput(input({ objectNumber }), form)).toBe('Objektnumret måste bestå av exakt sju siffror.');
    }
  });
  it('requires an owning organization in the form but not in an import', () => {
    expect(validateObjectInput(input({ organizationId: '' }), form)).toBe('Välj ägande organisation.');
    expect(validateObjectInput(input({ organizationId: '' }), { requireOrganization: false })).toBeNull();
  });
  it('requires a customer for customised services only', () => {
    expect(validateObjectInput(input({ serviceType: 'Anpassad drift' }), form)).toBe('Välj kund. Anpassade tjänster måste ha en kund.');
    expect(validateObjectInput(input({ serviceType: 'Anpassad förvaltning', customerId: 'c-1' }), form)).toBeNull();
    expect(validateObjectInput(input({ serviceType: 'Bastjänst IT infrastruktur' }), form)).toBeNull();
  });
  it('rejects an unknown service type', () => {
    expect(validateObjectInput(input({ serviceType: 'Annat' }), form)).toBe('Okänd tjänstetyp.');
  });
});

describe('normalizeObjectInput', () => {
  it('drops the customer when the service type does not need one', () => {
    expect(normalizeObjectInput(input({ serviceType: 'Bastjänst IT infrastruktur', customerId: 'c-1' })).customerId).toBe('');
    expect(normalizeObjectInput(input({ serviceType: 'Anpassad drift', customerId: 'c-1' })).customerId).toBe('c-1');
  });
});

describe('filterObjects and sortObjects', () => {
  const rows = [row({ id: 'a' }), row({ id: 'b', ciNumber: 'CI-2', name: 'Ärendesystem', systemOwner: 'Erik Öberg', organizationName: 'Ekonomi', isActive: false })];
  it('matches every search word regardless of case', () => {
    expect(filterObjects(rows, 'ERIK ekonomi').map(item => item.id)).toEqual(['b']);
    expect(filterObjects(rows, 'erik it-avdelningen')).toEqual([]);
    expect(filterObjects(rows, '  ')).toHaveLength(2);
  });
  it('sorts in Swedish order, where Ä comes after Z', () => {
    expect(sortObjects(rows, 'name', 'asc').map(item => item.id)).toEqual(['a', 'b']);
    expect(sortObjects(rows, 'name', 'desc').map(item => item.id)).toEqual(['b', 'a']);
  });
  it('puts active objects first when sorting ascending on status', () => {
    expect(sortObjects([rows[1], rows[0]], 'isActive', 'asc').map(item => item.id)).toEqual(['a', 'b']);
  });
});

describe('parseObjectImportRows', () => {
  it('reads rows, matches the organization by name and keeps the file row number', () => {
    const preview = parseObjectImportRows([header, ['CI-9', ' Lönesystem ', 'Anna', 'Erik', 'it-AVDELNINGEN', '7654321'], ['', '', '', '', '', ''], ['', 'Arkiv', '', '', '', '1111111']], organizations, []);
    expect(preview).toHaveLength(2);
    expect(preview[0]).toMatchObject({ rowNumber: 2, ciNumber: 'CI-9', name: 'Lönesystem', organizationId: 'org-1', objectNumber: '7654321', issue: '' });
    expect(preview[1]).toMatchObject({ rowNumber: 4, ciNumber: '', organizationId: '', issue: '' });
  });
  it('explains why a row cannot be imported', () => {
    const preview = parseObjectImportRows([header,
      ['', 'Utan nummer', '', '', '', ''],
      ['CI-2', '', '', '', '', ''],
      ['CI-3', 'Fel objekt', '', '', '', 'OBJ-001'],
      ['CI-4', 'Okänd org', '', '', 'Finns inte', ''],
      ['ci-1', 'Finns redan', '', '', '', ''],
      ['CI-5', 'Första', '', '', '', ''],
      ['CI-5', 'Andra', '', '', '', ''],
    ], organizations, [{ ciNumber: 'CI-1', objectNumber: null, name: 'E-tjänstplattform' }]);
    expect(preview.map(item => item.issue)).toEqual([
      'Ange CI-nummer eller objektnummer.',
      'Ange systemnamn.',
      'Objektnumret måste bestå av exakt sju siffror.',
      'Organisationen finns inte. Lägg upp den under Organisationer eller rätta namnet.',
      'Objektet finns redan i registret.',
      '',
      'Objektet förekommer flera gånger i filen.',
    ]);
  });
  it('treats rows without a CI number as the same object only when object number and name both match', () => {
    const existing = [{ ciNumber: null, objectNumber: '1111111', name: 'Arkiv' }];
    const preview = parseObjectImportRows([header, ['', 'arkiv', '', '', '', '1111111'], ['', 'Arkiv 2', '', '', '', '1111111']], organizations, existing);
    expect(preview.map(item => item.issue)).toEqual(['Objektet finns redan i registret.', '']);
  });
  it('requires the system name column and one of the number columns', () => {
    expect(() => parseObjectImportRows([['CI nummer'], ['CI-1']], organizations, [])).toThrow('Filen måste ha kolumnen Systemnamn.');
    expect(() => parseObjectImportRows([['Systemnamn'], ['A']], organizations, [])).toThrow('Filen måste ha kolumnen CI nummer eller Objektnummer.');
    expect(() => parseObjectImportRows([header], organizations, [])).toThrow('Filen innehåller inga objekt.');
  });
  it('refuses more than 500 rows', () => {
    const many = Array.from({ length: 501 }, (_, index) => [`CI-${index}`, 'System', '', '', '', '']);
    expect(() => parseObjectImportRows([header, ...many], organizations, [])).toThrow('Importera högst 500 objekt per fil.');
  });
});
