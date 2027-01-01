// Display rules for the audit log of administrative changes. Rows are written by database triggers only.
import { formatNumber } from './format-number';
import { emailProviderLabel, smtpSecurityLabel } from './email-settings';
import { employmentTypeLabel } from './hourly-rates';
import { projectTypeLabel } from './project-filter';
import { activityAudienceLabel } from './activity-groups';

export type AuditAction = 'insert' | 'update' | 'delete';

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  user: 'Användare',
  role: 'Roll',
  approval_organization: 'Godkännares organisation',
  deputy: 'Vikarie',
  project: 'Projekt',
  project_manager: 'Projektledare',
  project_member: 'Projektmedlem',
  project_organization: 'Projektets organisation',
  organization: 'Organisation',
  customer: 'Kund',
  activity: 'Aktivitet',
  activity_type: 'Aktivitetstyp',
  service_type_mapping: 'Tjänstetypskoppling',
  activity_project: 'Aktivitet på projekt',
  absence_reason: 'Frånvaroorsak',
  time_type: 'Tidstyp',
  bridge_day: 'Klämdag',
  object: 'Objekt',
  team: 'Team',
  hourly_rate: 'Timpris',
  email_settings: 'E-postserver',
};

/** Entities that only link two things together are added and removed rather than created. */
const LINK_ENTITIES = new Set(['role', 'approval_organization', 'project_manager', 'project_member', 'project_organization', 'activity_project']);

export const auditEntityLabel = (entityType: string): string => AUDIT_ENTITY_LABELS[entityType] ?? entityType;

export function auditActionLabel(action: string, entityType: string): string {
  if (action === 'insert') return LINK_ENTITIES.has(entityType) ? 'Tillagd' : 'Skapad';
  if (action === 'delete') return 'Borttagen';
  return 'Ändrad';
}

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Namn', email: 'E-post', audience: 'Användargrupp', organization_id: 'Organisation', requested_organization_id: 'Önskad organisation', parent_id: 'Överordnad organisation', manager_id: 'Ansvarig chef', team_id: 'Team', must_change_password: 'Måste byta lösenord',
  role: 'Roll', user_id: 'Användare', approver_id: 'Godkännare', delegator_id: 'Chef', delegate_id: 'Vikarie',
  starts_on: 'Från', ends_on: 'Till', is_active: 'Aktiv', created_by: 'Skapad av', created_by_name: 'Skapad av (namn)',
  name: 'Namn', description: 'Beskrivning', customer_id: 'Kund', active: 'Aktiv', is_public: 'Gemensamt projekt',
  restrict_activities: 'Begränsade aktiviteter', require_time_type: 'Kräver tidstyp', is_default: 'Standardval',
  is_capex: 'CAPEX', economic_project_number: 'Ekonomiskt projektnummer', opex_project_number: 'OPEX-nummer',
  pob_number: 'POB-nummer', ended_on: 'Avslutsdatum', project_type: 'Projekttyp', linked_entity_type: 'Kopplad typ',
  object_number: 'Objektnummer', configuration_item_id: 'Objekt eller CI', budget_hours: 'Timbudget', project_id: 'Projekt', activity_id: 'Aktivitet', activity_type_id: 'Aktivitetstyp',
  contact_email: 'Kontakt, e-post', contact_phone: 'Kontakt, telefon', notes: 'Anteckningar', code: 'Kod',
  ci_number: 'CI-nummer', system_owner: 'Systemägare', system_administrator: 'Systemförvaltare', service_type: 'Tjänstetyp',
  is_object_default: 'Aktivitet giltig för objekt och CI', is_object_project: 'Hör till objektregistret',
  billable: 'Debiterbar', employment_type: 'Kategori', hourly_rate: 'Timpris (kr)', valid_from: 'Gäller från', sort_order: 'Sortering', factor: 'Faktor', day_date: 'Datum',
  provider: 'Skicka e-post med', sender_name: 'Avsändarnamn', sender_address: 'Avsändaradress', smtp_host: 'Mailserver', smtp_port: 'Port',
  smtp_security: 'Kryptering', smtp_username: 'Användarnamn', password_changed_at: 'Lösenord ändrat',
};

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administratör', employee: 'Medarbetare', approver: 'Godkännare',
  line_manager: 'Linjechef', portfolio_manager: 'Projektportföljansvarig', economy: 'Ekonomi',
};

export const auditFieldLabel = (field: string): string => FIELD_LABELS[field] ?? field;

/** Human-readable value; an empty value is shown as a dash. */
export function formatAuditValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '–';
  if (typeof value === 'boolean') return value ? 'Ja' : 'Nej';
  if (typeof value === 'number' && field === 'smtp_port') return String(value);
  if (typeof value === 'number') return formatNumber(value, Number.isInteger(value) ? 0 : 2);
  if (typeof value === 'string') {
    if (field === 'provider') return emailProviderLabel(value);
    if (field === 'smtp_security') return smtpSecurityLabel(value);
    if (field === 'password_changed_at') return formatAuditTime(value);
    if (field === 'role') return ROLE_LABELS[value] ?? value;
    if (field === 'employment_type') return employmentTypeLabel(value);
    if (field === 'audience') return activityAudienceLabel(value);
    if (field === 'project_type') return projectTypeLabel(value) ?? value;
    return value;
  }
  return JSON.stringify(value);
}

export interface AuditChange { field: string; label: string; oldValue: string; newValue: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** One line per changed field, sorted by label. */
export function describeAuditChanges(changes: unknown): AuditChange[] {
  if (!isRecord(changes)) return [];
  return Object.entries(changes)
    .map(([field, change]) => {
      const pair = isRecord(change) ? change : {};
      return {
        field,
        label: auditFieldLabel(field),
        oldValue: formatAuditValue(field, pair.old),
        newValue: formatAuditValue(field, pair.new),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'sv-SE'));
}

/** What to show for one field: both values for an update, otherwise only the value that exists. */
export function auditChangeText(change: AuditChange, action: string): string {
  if (action === 'insert') return change.newValue;
  if (action === 'delete') return change.oldValue;
  return `${change.oldValue} → ${change.newValue}`;
}

const stockholmTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

/** YYYY-MM-DD HH:mm in Swedish time, regardless of the browser's time zone. */
export const formatAuditTime = (iso: string): string => stockholmTime.format(new Date(iso));

/** The instant a Swedish calendar day starts, as an ISO timestamp. */
export function stockholmDayStart(date: string): string {
  for (const offset of ['+01:00', '+02:00']) {
    const candidate = new Date(`${date}T00:00:00${offset}`);
    if (formatAuditTime(candidate.toISOString()) === `${date} 00:00`) return candidate.toISOString();
  }
  return new Date(`${date}T00:00:00+01:00`).toISOString();
}

export function nextDay(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/** Removes characters with a meaning in the filter syntax, so a search can only ever be text. */
export const sanitizeAuditSearch = (search: string): string =>
  search.replace(/[,()%_*\\"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
