// Rules for the object register (objects and configuration items). The database enforces the same rules.
export const OBJECT_SERVICE_TYPES = [
  'Anpassad drift',
  'Anpassad förvaltning',
  'Bastjänst Digital infrastruktur',
  'Bastjänst IT infrastruktur',
] as const;

/** Customised services are delivered to one customer, so they need a customer. */
const CUSTOMER_SERVICE_TYPES: readonly string[] = ['Anpassad drift', 'Anpassad förvaltning'];
export const serviceTypeNeedsCustomer = (serviceType: string): boolean => CUSTOMER_SERVICE_TYPES.includes(serviceType);

export const OBJECT_IMPORT_MAX_ROWS = 500;

export interface ObjectInput {
  ciNumber: string;
  name: string;
  systemOwner: string;
  systemAdministrator: string;
  organizationId: string;
  objectNumber: string;
  serviceType: string;
  customerId: string;
}

export interface ObjectRow {
  id: string;
  ciNumber: string | null;
  name: string;
  systemOwner: string | null;
  systemAdministrator: string | null;
  organizationId: string | null;
  organizationName: string;
  objectNumber: string | null;
  serviceType: string | null;
  customerId: string | null;
  customerName: string;
  isActive: boolean;
}

export const emptyObjectInput = (): ObjectInput => ({
  ciNumber: '', name: '', systemOwner: '', systemAdministrator: '', organizationId: '', objectNumber: '', serviceType: '', customerId: '',
});

/** Trimmed values; a customer is kept only for service types that need one. */
export function normalizeObjectInput(input: ObjectInput): ObjectInput {
  const serviceType = input.serviceType.trim();
  return {
    ciNumber: input.ciNumber.trim(),
    name: input.name.trim(),
    systemOwner: input.systemOwner.trim(),
    systemAdministrator: input.systemAdministrator.trim(),
    organizationId: input.organizationId.trim(),
    objectNumber: input.objectNumber.trim(),
    serviceType,
    customerId: serviceTypeNeedsCustomer(serviceType) ? input.customerId.trim() : '',
  };
}

/** The first problem with an object, or null when it can be saved. The form also requires an owning organization. */
export function validateObjectInput(raw: ObjectInput, options: { requireOrganization: boolean }): string | null {
  const input = normalizeObjectInput(raw);
  if (!input.ciNumber && !input.objectNumber) return 'Ange CI-nummer eller objektnummer.';
  if (!input.name) return 'Ange systemnamn.';
  if (input.objectNumber && !/^[0-9]{7}$/.test(input.objectNumber)) return 'Objektnumret måste bestå av exakt sju siffror.';
  if (input.serviceType && !OBJECT_SERVICE_TYPES.some(type => type === input.serviceType)) return 'Okänd tjänstetyp.';
  if (options.requireOrganization && !input.organizationId) return 'Välj ägande organisation.';
  if (serviceTypeNeedsCustomer(input.serviceType) && !input.customerId) return 'Välj kund. Anpassade tjänster måste ha en kund.';
  return null;
}

const normalizeText = (value: string): string => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sv-SE');

/** Two objects are the same when their CI numbers match, or, without a CI number, their object number and name. */
export function objectIdentity(object: { ciNumber: string | null; objectNumber: string | null; name: string }): string {
  const ciNumber = normalizeText(object.ciNumber ?? '');
  return ciNumber ? `ci:${ciNumber}` : `object:${normalizeText(object.objectNumber ?? '')}|${normalizeText(object.name)}`;
}

export function objectToInput(row: ObjectRow): ObjectInput {
  return {
    ciNumber: row.ciNumber ?? '', name: row.name, systemOwner: row.systemOwner ?? '', systemAdministrator: row.systemAdministrator ?? '',
    organizationId: row.organizationId ?? '', objectNumber: row.objectNumber ?? '', serviceType: row.serviceType ?? '', customerId: row.customerId ?? '',
  };
}

/** Every search word must occur in one of the searchable fields. */
export function filterObjects(rows: ObjectRow[], search: string): ObjectRow[] {
  const words = normalizeText(search).split(' ').filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter(row => {
    const haystack = normalizeText([row.ciNumber, row.name, row.systemOwner, row.systemAdministrator, row.organizationName, row.objectNumber, row.serviceType, row.customerName]
      .filter(Boolean).join(' '));
    return words.every(word => haystack.includes(word));
  });
}

export const OBJECT_SORT_KEYS = ['ciNumber', 'name', 'systemOwner', 'systemAdministrator', 'organizationName', 'objectNumber', 'serviceType', 'isActive'] as const;
export type ObjectSortKey = typeof OBJECT_SORT_KEYS[number];
export type SortDirection = 'asc' | 'desc';
export const isObjectSortKey = (value: string | null): value is ObjectSortKey => OBJECT_SORT_KEYS.some(key => key === value);

/** Swedish alphabetical order; active objects come first when sorting ascending on status. */
export function sortObjects(rows: ObjectRow[], key: ObjectSortKey, direction: SortDirection): ObjectRow[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const compared = key === 'isActive'
      ? Number(b.isActive) - Number(a.isActive)
      : String(a[key] ?? '').localeCompare(String(b[key] ?? ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
    return compared !== 0 ? compared * factor : a.id.localeCompare(b.id);
  });
}

export interface ObjectImportOrganization { id: string; name: string }
export interface ObjectImportPreview extends ObjectInput { rowNumber: number; organizationName: string; issue: string }

const HEADER_ALIASES: Record<'ciNumber' | 'name' | 'systemOwner' | 'systemAdministrator' | 'organization' | 'objectNumber', string[]> = {
  ciNumber: ['ci nummer', 'ci-nummer', 'ci_nummer', 'cinummer'],
  name: ['systemnamn', 'system namn', 'system_name'],
  systemOwner: ['systemägare', 'system ägare', 'system_owner'],
  systemAdministrator: ['systemförvaltare', 'system förvaltare', 'system_administrator'],
  organization: ['organisation', 'organization'],
  objectNumber: ['objektnummer', 'objekt nummer', 'object_number', 'objekt'],
};

/** Turns the rows of an import file into objects, each with the reason it cannot be imported, if any. */
export function parseObjectImportRows(
  grid: unknown[][],
  organizations: ObjectImportOrganization[],
  existing: Array<{ ciNumber: string | null; objectNumber: string | null; name: string }>,
): ObjectImportPreview[] {
  const headers = (grid[0] ?? []).map(value => normalizeText(String(value ?? '')));
  const column = (field: keyof typeof HEADER_ALIASES): number => headers.findIndex(header => HEADER_ALIASES[field].includes(header));
  if (column('name') === -1) throw new Error('Filen måste ha kolumnen Systemnamn.');
  if (column('ciNumber') === -1 && column('objectNumber') === -1) throw new Error('Filen måste ha kolumnen CI nummer eller Objektnummer.');
  const rows = grid.slice(1).map((cells, index) => ({ cells, rowNumber: index + 2 }))
    .filter(({ cells }) => cells.some(cell => String(cell ?? '').trim() !== ''));
  if (rows.length === 0) throw new Error('Filen innehåller inga objekt.');
  if (rows.length > OBJECT_IMPORT_MAX_ROWS) throw new Error(`Importera högst ${OBJECT_IMPORT_MAX_ROWS} objekt per fil.`);

  const known = new Set(existing.map(objectIdentity));
  const seen = new Set<string>();
  return rows.map(({ cells, rowNumber }) => {
    const cell = (field: keyof typeof HEADER_ALIASES): string => {
      const index = column(field);
      return index === -1 ? '' : String(cells[index] ?? '').trim();
    };
    const organizationName = cell('organization');
    const matches = organizations.filter(org => normalizeText(org.name) === normalizeText(organizationName));
    const input = normalizeObjectInput({
      ...emptyObjectInput(), ciNumber: cell('ciNumber'), name: cell('name'), systemOwner: cell('systemOwner'),
      systemAdministrator: cell('systemAdministrator'), objectNumber: cell('objectNumber'), organizationId: matches.length === 1 ? matches[0].id : '',
    });
    const identity = objectIdentity(input);
    let issue = validateObjectInput(input, { requireOrganization: false }) ?? '';
    if (!issue && organizationName && matches.length === 0) issue = 'Organisationen finns inte. Lägg upp den under Organisationer eller rätta namnet.';
    if (!issue && matches.length > 1) issue = 'Organisationens namn är inte unikt.';
    if (!issue && known.has(identity)) issue = 'Objektet finns redan i registret.';
    if (!issue && seen.has(identity)) issue = 'Objektet förekommer flera gånger i filen.';
    seen.add(identity);
    return { ...input, rowNumber, organizationName, issue };
  });
}
