import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import { filterEmployees } from '@/lib/employees';
import { fetchMyEmployees } from '@/lib/employees-service';
import { formatLastLogin } from '@/lib/format-last-login';

export function EmployeesPage() {
  const { user, isAdmin, isApprover, isLineManager } = useAuth();
  // Names and e-mail addresses typed here must not end up in the page address or browser history.
  const [search, setSearch] = useState('');

  const employees = useQuery({
    queryKey: ['my-employees', user?.id],
    queryFn: fetchMyEmployees,
    enabled: Boolean(user) && (isAdmin || isApprover || isLineManager),
  });
  const all = employees.data ?? [];
  const visible = filterEmployees(all, search);

  return (
    <ProtectedPage requireDeputyAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-h1-sm">Mina anställda</h1>
          <p className="text-muted-foreground mt-1">
            {isAdmin
              ? 'Här ser du alla användare, när de senast loggade in och när de senast registrerade tid.'
              : 'Här ser du de personer du ansvarar för, när de senast loggade in och när de senast registrerade tid.'}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Anställda</CardTitle>
            <CardDescription>
              {employees.isSuccess ? `${visible.length} av ${all.length} personer visas.` : 'Senast registrerad tid visar när personen själv senast lade till eller ändrade tid.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 max-w-md">
              <Label htmlFor="employee-search">Sök på namn, e-post, organisation eller team</Label>
              <Input id="employee-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            {employees.error ? (
              <div role="alert" className="flex flex-col items-start gap-3">
                <p>Kunde inte läsa dina anställda.</p>
                <Button variant="outline" onClick={() => void employees.refetch()}>Försök igen</Button>
              </div>
            ) : employees.isPending ? (
              <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar anställda">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : all.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Det finns inga personer i de organisationer du ansvarar för ännu.
              </p>
            ) : visible.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Ingen person matchar sökningen.</p>
            ) : (
              <>
              <ul className="md:hidden divide-y" aria-label="Mina anställda">
                {visible.map((employee) => (
                  <li key={employee.id} className="py-3 space-y-1">
                    <div>{employee.name}</div>
                    {employee.email !== employee.name && <div className="text-sm text-muted-foreground break-all">{employee.email}</div>}
                    <div className="text-sm text-muted-foreground">{employee.organizationName ?? 'Ingen organisation'}</div>
                    <dl className="text-sm grid grid-cols-2 gap-x-3 gap-y-1 pt-1">
                      <dt className="text-muted-foreground">Team</dt>
                      <dd>{employee.teamName ?? 'Inget team'}</dd>
                      <dt className="text-muted-foreground">Senast inloggad</dt>
                      <dd className="tabular-nums">{formatLastLogin(employee.lastSignInAt)}</dd>
                      <dt className="text-muted-foreground">Senast registrerad tid</dt>
                      <dd className="tabular-nums">{formatLastLogin(employee.lastTimeRegisteredAt)}</dd>
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block overflow-x-auto">
                <Table aria-label="Mina anställda">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Namn</TableHead>
                      <TableHead>Organisation</TableHead>
                      <TableHead>Team</TableHead>
                      <TableHead>Senast inloggad</TableHead>
                      <TableHead>Senast registrerad tid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((employee) => (
                      <TableRow key={employee.id}>
                        <TableCell>
                          <div>{employee.name}</div>
                          {employee.email !== employee.name && <div className="text-sm text-muted-foreground">{employee.email}</div>}
                        </TableCell>
                        <TableCell>{employee.organizationName ?? 'Ingen organisation'}</TableCell>
                        <TableCell>{employee.teamName ?? 'Inget team'}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatLastLogin(employee.lastSignInAt)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatLastLogin(employee.lastTimeRegisteredAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
