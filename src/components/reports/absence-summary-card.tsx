import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { fetchAbsenceSummary } from '@/lib/absence-summary';
import { formatNumber } from '@/lib/format-number';

interface AbsenceSummaryCardProps {
  userId: string;
  year: number;
}

/** The year's registered absence per reason, in hours and working days. */
export function AbsenceSummaryCard({ userId, year }: AbsenceSummaryCardProps) {
  const { data, isPending, error } = useQuery({
    queryKey: ['absence-summary', userId, year],
    queryFn: () => fetchAbsenceSummary(userId, year),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Frånvaro {year}</CardTitle>
        <CardDescription>All registrerad frånvaro under året, per orsak. En dag räknas som 8 timmar.</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <p role="alert">Frånvarosammanställningen kunde inte hämtas. Ladda om sidan och försök igen.</p>
        ) : data.rows.length === 0 ? (
          <p className="text-muted-foreground">Ingen frånvaro är registrerad under {year}.</p>
        ) : (
          <div className="overflow-auto">
            <Table aria-label={`Frånvaro ${year} per orsak`}>
              <TableHeader>
                <TableRow>
                  <TableHead>Orsak</TableHead>
                  <TableHead className="text-right">Timmar</TableHead>
                  <TableHead className="text-right">Dagar</TableHead>
                  <TableHead className="text-right">Varav godkända timmar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row) => (
                  <TableRow key={row.reasonId ?? row.name}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-right mono">{formatNumber(row.hours, 2)}</TableCell>
                    <TableCell className="text-right mono">{formatNumber(row.days, 1)}</TableCell>
                    <TableCell className="text-right mono">{formatNumber(row.approvedHours, 2)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell>Summa</TableCell>
                  <TableCell className="text-right mono">{formatNumber(data.totalHours, 2)}</TableCell>
                  <TableCell className="text-right mono">{formatNumber(data.totalDays, 1)}</TableCell>
                  <TableCell className="text-right mono">{formatNumber(data.rows.reduce((sum, row) => sum + row.approvedHours, 0), 2)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
