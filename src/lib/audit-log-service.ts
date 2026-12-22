import { supabase } from '@/integrations/supabase/client';
import { nextDay, sanitizeAuditSearch, stockholmDayStart } from './audit-log';

export interface AuditLogEntry {
  id: string;
  createdAt: string;
  actorName: string;
  action: string;
  entityType: string;
  entityLabel: string;
  changes: unknown;
}

export interface AuditLogFilters {
  /** First day, YYYY-MM-DD in Swedish time; empty for no lower limit. */
  from: string;
  /** Last day (inclusive), YYYY-MM-DD in Swedish time; empty for no upper limit. */
  to: string;
  /** Entity type, or empty for all. */
  entityType: string;
  /** Free text matched against the person who made the change and the changed object. */
  search: string;
}

export const AUDIT_PAGE_SIZE = 25;

/** One page of the log, newest first, filtered in the database. Only administrators receive rows. */
export async function fetchAuditLog(filters: AuditLogFilters, page: number): Promise<{ entries: AuditLogEntry[]; total: number }> {
  const offset = (page - 1) * AUDIT_PAGE_SIZE;
  let query = supabase
    .from('admin_audit_logs')
    .select('id, created_at, actor_name, action, entity_type, entity_label, changes', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id')
    .range(offset, offset + AUDIT_PAGE_SIZE - 1);
  if (filters.from) query = query.gte('created_at', stockholmDayStart(filters.from));
  if (filters.to) query = query.lt('created_at', stockholmDayStart(nextDay(filters.to)));
  if (filters.entityType) query = query.eq('entity_type', filters.entityType);
  const search = sanitizeAuditSearch(filters.search);
  if (search) query = query.or(`actor_name.ilike.%${search}%,entity_label.ilike.%${search}%`);

  const { data, error, count } = await query;
  if (error) throw error;
  return {
    total: count ?? 0,
    entries: (data ?? []).map((row) => ({
      id: row.id, createdAt: row.created_at, actorName: row.actor_name, action: row.action,
      entityType: row.entity_type, entityLabel: row.entity_label, changes: row.changes,
    })),
  };
}
