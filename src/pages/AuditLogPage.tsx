import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  AUDIT_ENTITY_LABELS, auditActionLabel, auditChangeText, auditEntityLabel, describeAuditChanges, formatAuditTime,
} from '@/lib/audit-log';
import { AUDIT_PAGE_SIZE, fetchAuditLog, type AuditLogEntry, type AuditLogFilters } from '@/lib/audit-log-service';

type FilterKey = 'from' | 'to' | 'type' | 'q';

const entityOptions = Object.entries(AUDIT_ENTITY_LABELS).sort((a, b) => a[1].localeCompare(b[1], 'sv-SE'));
const INLINE_CHANGE_LIMIT = 3;

function ChangeList({ entry }: { entry: AuditLogEntry }) {
  const changes = describeAuditChanges(entry.changes);
  if (changes.length === 0) return <span className="text-dark-secondary">Inga detaljer</span>;
  const list = (
    <dl className="flex flex-col gap-1">
      {changes.map((change) => (
        <div key={change.field} className="flex flex-wrap gap-x-2">
          <dt className="text-dark-secondary">{change.label}:</dt>
          <dd className="break-words">{auditChangeText(change, entry.action)}</dd>
        </div>
      ))}
    </dl>
  );
  if (changes.length <= INLINE_CHANGE_LIMIT) return list;
  return (
    <details>
      <summary className="cursor-pointer">Visa {changes.length} fält</summary>
      <div className="pt-2">{list}</div>
    </details>
  );
}

export function AuditLogPage() {
  const { user, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters: AuditLogFilters = {
    from: searchParams.get('from') ?? '',
    to: searchParams.get('to') ?? '',
    entityType: searchParams.get('type') ?? '',
    search: searchParams.get('q') ?? '',
  };
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const [searchText, setSearchText] = useState(filters.search);
  useEffect(() => { setSearchText(filters.search); }, [filters.search]);

  const log = useQuery({
    queryKey: ['audit-log', user?.id, filters.from, filters.to, filters.entityType, filters.search, page],
    queryFn: () => fetchAuditLog(filters, page),
    enabled: Boolean(user) && isAdmin,
    placeholderData: keepPreviousData,
  });

  function setFilter(key: FilterKey, value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      next.delete('page');
      return next;
    }, { replace: true });
  }
  function setPage(nextPage: number) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextPage > 1) next.set('page', String(nextPage)); else next.delete('page');
      return next;
    });
  }

  const activeCount = [filters.from, filters.to, filters.entityType, filters.search].filter(Boolean).length;
  const total = log.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const entries = log.data?.entries ?? [];
  const clearFilters = () => setSearchParams({}, { replace: true });

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-h1-sm">Revisionslogg</h1>
          <p className="text-muted-foreground mt-1">
            Visar vem som har ändrat användare, roller, vikarier, projekt och grunddata, och när. Loggen kan inte ändras eller rensas.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Händelser</CardTitle>
            <CardDescription role="status">
              {log.isPending ? 'Läser revisionsloggen…' : `${total} ${total === 1 ? 'händelse' : 'händelser'}${pageCount > 1 ? `, sida ${page} av ${pageCount}` : ''}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              role="search"
              aria-label="Filtrera revisionsloggen"
              className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 mb-4"
              onSubmit={(event) => { event.preventDefault(); setFilter('q', searchText.trim()); }}
            >
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="audit-from">Från och med</label>
                <input id="audit-from" type="date" className="sk-form-input sk-form-input-md w-full" value={filters.from} max={filters.to || undefined} onChange={(event) => setFilter('from', event.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="audit-to">Till och med</label>
                <input id="audit-to" type="date" className="sk-form-input sk-form-input-md w-full" value={filters.to} min={filters.from || undefined} onChange={(event) => setFilter('to', event.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="audit-type">Typ</label>
                <select id="audit-type" className="sk-form-select sk-form-select-md font-normal w-full" value={filters.entityType} onChange={(event) => setFilter('type', event.target.value)}>
                  <option value="">Alla typer</option>
                  {entityOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="audit-search">Sök på person eller objekt</label>
                <div className="flex gap-2">
                  <input id="audit-search" type="search" className="sk-form-input sk-form-input-md w-full" placeholder="Namn eller projekt" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
                  <Button type="submit" variant="outline">Sök</Button>
                </div>
              </div>
            </form>

            {log.error ? (
              <div role="alert" className="flex flex-col items-center gap-3 py-8">
                <p>Kunde inte läsa revisionsloggen.</p>
                <Button variant="outline" onClick={() => void log.refetch()}>Försök igen</Button>
              </div>
            ) : log.isPending ? (
              <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar revisionsloggen">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <p className="text-center text-muted-foreground">
                  {activeCount > 0 ? 'Inga händelser matchar filtren.' : 'Ändringar visas här så snart någon gör dem.'}
                </p>
                {activeCount > 0 && <Button variant="outline" onClick={clearFilters}>Rensa filter</Button>}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table aria-label="Revisionslogg">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tid</TableHead>
                        <TableHead>Utförd av</TableHead>
                        <TableHead>Händelse</TableHead>
                        <TableHead>Gäller</TableHead>
                        <TableHead>Ändring</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell className="align-top whitespace-nowrap tabular-nums">{formatAuditTime(entry.createdAt)}</TableCell>
                          <TableCell className="align-top">{entry.actorName}</TableCell>
                          <TableCell className="align-top">{auditEntityLabel(entry.entityType)}: {auditActionLabel(entry.action, entry.entityType).toLowerCase()}</TableCell>
                          <TableCell className="align-top">{entry.entityLabel}</TableCell>
                          <TableCell className="align-top"><ChangeList entry={entry} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
                  {activeCount > 0 ? <Button variant="outline" onClick={clearFilters}>Rensa filter</Button> : <span />}
                  {pageCount > 1 && (
                    <nav className="flex flex-wrap items-center gap-3" aria-label="Sidor i revisionsloggen">
                      <Button variant="outline" disabled={page <= 1 || log.isFetching} onClick={() => setPage(page - 1)}>Föregående sida</Button>
                      <Button variant="outline" disabled={page >= pageCount || log.isFetching} onClick={() => setPage(page + 1)}>Nästa sida</Button>
                    </nav>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
