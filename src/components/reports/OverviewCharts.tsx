import { useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  PieChart, Pie, Cell, LineChart, Line, ComposedChart, ReferenceLine, LabelList,
} from 'recharts';
import {
  addDays, eachDayOfInterval, format, getISOWeek, getISOWeekYear, parseISO,
  startOfWeek, endOfWeek,
} from 'date-fns';
import { sv } from 'date-fns/locale';
import { isNonWorkingDay, isDayBeforeHoliday } from '@/lib/swedishHolidays';


interface OverviewEntry {
  entry_date: string;
  hours: number;
  is_absence: boolean;
  project: { name: string; customer: { id: string; name: string } | null } | null;
  activity: { id: string; name: string } | null;
  absence_reason: { id: string; name: string } | null;
  user: { full_name: string | null; email: string } | null;
}

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  'hsl(var(--primary))',
  'hsl(var(--success))',
  'hsl(var(--warning))',
  'hsl(var(--info))',
];

// Separat palett för frånvarokategorier så de aldrig krockar med projektfärger.
const ABSENCE_COLORS = [
  'hsl(var(--destructive))',
  'hsl(var(--warning))',
  'hsl(var(--muted-foreground))',
  'hsl(var(--accent-foreground))',
];

function expectedHoursForDay(d: Date): number {
  if (isNonWorkingDay(d)) return 0;
  if (isDayBeforeHoliday(d)) return 5;
  return 8;
}

const numberFmt = (v: number) => v.toLocaleString('sv-SE', { maximumFractionDigits: 2 });

interface Props {
  dimension: 'mine' | 'project';
  entries: OverviewEntry[];
  absenceEntries: OverviewEntry[];
  from: string;
  to: string;
}

export function OverviewCharts({ dimension, entries, absenceEntries, from, to }: Props) {
  // Veckodata: timmar per vecka + normaltid (reducerad med frånvaro)
  const weekData = useMemo(() => {
    const start = startOfWeek(parseISO(from), { weekStartsOn: 1 });
    const end = endOfWeek(parseISO(to), { weekStartsOn: 1 });
    const weeks: { key: string; label: string; start: Date }[] = [];
    let cur = start;
    while (cur <= end) {
      const wk = getISOWeek(cur);
      const yr = getISOWeekYear(cur);
      weeks.push({ key: `${yr}-${String(wk).padStart(2, '0')}`, label: `v.${wk}`, start: cur });
      cur = addDays(cur, 7);
    }
    const absPerDay: Record<string, number> = {};
    absenceEntries.forEach(e => {
      if (e.is_absence) absPerDay[e.entry_date] = (absPerDay[e.entry_date] ?? 0) + Number(e.hours);
    });
    const workByWeek: Record<string, number> = {};
    const absByWeek: Record<string, number> = {};
    entries.forEach(e => {
      const d = parseISO(e.entry_date);
      const k = `${getISOWeekYear(d)}-${String(getISOWeek(d)).padStart(2, '0')}`;
      if (e.is_absence) absByWeek[k] = (absByWeek[k] ?? 0) + Number(e.hours);
      else workByWeek[k] = (workByWeek[k] ?? 0) + Number(e.hours);
    });
    const rangeStart = parseISO(from);
    const rangeEnd = parseISO(to);
    return weeks.map(w => {
      const weekEnd = addDays(w.start, 6);
      const clipStart = w.start < rangeStart ? rangeStart : w.start;
      const clipEnd = weekEnd > rangeEnd ? rangeEnd : weekEnd;
      const days = clipStart <= clipEnd
        ? eachDayOfInterval({ start: clipStart, end: clipEnd })
        : [];
      const ordinary = days.reduce((s, d) => s + expectedHoursForDay(d), 0);
      const normal = days.reduce((s, d) => {
        const exp = expectedHoursForDay(d);
        const abs = absPerDay[format(d, 'yyyy-MM-dd')] ?? 0;
        return s + Math.max(0, exp - abs);
      }, 0);
      return {
        label: w.label,
        Arbete: Number((workByWeek[w.key] ?? 0).toFixed(2)),
        Frånvaro: Number((absByWeek[w.key] ?? 0).toFixed(2)),
        Normaltid: Number(normal.toFixed(2)),
        Ordinarie: Number(ordinary.toFixed(2)),
      };
    });
  }, [entries, absenceEntries, from, to]);

  const [includeAbsenceInBreakdown, setIncludeAbsenceInBreakdown] = useState(false);

  // Projektfördelning (för "mine") respektive användarfördelning (för "project")
  const breakdownData = useMemo(() => {
    const map = new Map<string, number>();
    entries.forEach(e => {
      if (e.is_absence && !includeAbsenceInBreakdown) return;
      let key: string;
      if (e.is_absence) {
        key = e.absence_reason?.name ? `Frånvaro: ${e.absence_reason.name}` : 'Frånvaro';
      } else {
        key = dimension === 'mine'
          ? (e.project?.name ?? 'Okänt projekt')
          : (e.user?.full_name || e.user?.email || 'Okänd');
      }
      map.set(key, (map.get(key) ?? 0) + Number(e.hours));
    });
    return Array.from(map.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(2)) }))
      .sort((a, b) => b.hours - a.hours);
  }, [entries, dimension, includeAbsenceInBreakdown]);

  // Stabil färgtilldelning: projekt/användare får färger baserat på sin ordning när frånvaro
  // är exkluderad, så färgerna inte hoppar när toggeln växlas. Frånvarokategorier får färger
  // ur en separat palett.
  const breakdownColorMap = useMemo(() => {
    const workMap = new Map<string, number>();
    const absMap = new Map<string, number>();
    entries.forEach(e => {
      if (e.is_absence) {
        const key = e.absence_reason?.name ? `Frånvaro: ${e.absence_reason.name}` : 'Frånvaro';
        absMap.set(key, (absMap.get(key) ?? 0) + Number(e.hours));
      } else {
        const key = dimension === 'mine'
          ? (e.project?.name ?? 'Okänt projekt')
          : (e.user?.full_name || e.user?.email || 'Okänd');
        workMap.set(key, (workMap.get(key) ?? 0) + Number(e.hours));
      }
    });
    const colors = new Map<string, string>();
    Array.from(workMap.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([name], i) => colors.set(name, CHART_COLORS[i % CHART_COLORS.length]));
    Array.from(absMap.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([name], i) => colors.set(name, ABSENCE_COLORS[i % ABSENCE_COLORS.length]));
    return colors;
  }, [entries, dimension]);


  // Aktivitetsfördelning – relevant för projektrapporten, även illustrativ för min rapport
  const activityData = useMemo(() => {
    const map = new Map<string, number>();
    entries.forEach(e => {
      if (e.is_absence) return;
      const k = e.activity?.name ?? '(Ingen aktivitet)';
      map.set(k, (map.get(k) ?? 0) + Number(e.hours));
    });
    return Array.from(map.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(2)) }))
      .sort((a, b) => b.hours - a.hours);
  }, [entries]);

  // Frånvarofördelning per orsak (endast min rapport). Dagar räknas för
  // semester med 8 timmar per heldag; andra frånvaroorsaker visas enbart i timmar.
  const absenceByReason = useMemo(() => {
    const isVacationReason = (n: string) => n.toLowerCase().startsWith('semester');
    const map = new Map<string, { name: string; hours: number; days: number; isVacation: boolean; label: string }>();
    absenceEntries.forEach(e => {
      const k = e.absence_reason?.name ?? 'Frånvaro';
      const ex = map.get(k) ?? { name: k, hours: 0, days: 0, isVacation: isVacationReason(k), label: '' };
      ex.hours += Number(e.hours);
      if (ex.isVacation) ex.days += Number(e.hours) / 8;
      map.set(k, ex);
    });
    return Array.from(map.values())
      .map(r => {
        const hours = Number(r.hours.toFixed(2));
        const days = Number(r.days.toFixed(2));
        return {
          name: r.name,
          hours,
          days,
          isVacation: r.isVacation,
          label: r.isVacation ? `${numberFmt(hours)} h (${numberFmt(days)} d)` : `${numberFmt(hours)} h`,
        };
      })
      .sort((a, b) => b.hours - a.hours);
  }, [absenceEntries]);
  const absenceTotals = useMemo(() => ({
    hours: absenceByReason.reduce((s, r) => s + r.hours, 0),
    days: absenceByReason.reduce((s, r) => r.isVacation ? s + r.days : s, 0),
  }), [absenceByReason]);



  // Daglig trend
  const dailyData = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(from), end: parseISO(to) });
    const byDay: Record<string, { work: number; abs: number }> = {};
    entries.forEach(e => {
      const k = e.entry_date;
      if (!byDay[k]) byDay[k] = { work: 0, abs: 0 };
      if (e.is_absence) byDay[k].abs += Number(e.hours);
      else byDay[k].work += Number(e.hours);
    });
    return days.map(d => {
      const k = format(d, 'yyyy-MM-dd');
      const entry = byDay[k] ?? { work: 0, abs: 0 };
      return {
        label: format(d, 'd/M', { locale: sv }),
        Arbete: Number(entry.work.toFixed(2)),
        Frånvaro: Number(entry.abs.toFixed(2)),
      };
    });
  }, [entries, from, to]);

  const breakdownTitle = dimension === 'mine' ? 'Timmar per projekt' : 'Timmar per användare';
  const breakdownDesc = dimension === 'mine'
    ? 'Fördelning av arbetad tid över dina projekt'
    : 'Fördelning av arbetad tid över projektets användare';

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Timmar per vecka</CardTitle>
          <CardDescription>Arbete och frånvaro jämfört med ordinarie arbetstid (reducerad med frånvaro)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weekData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  domain={[0, (dataMax: number) => Math.max(45, Math.ceil((dataMax + 5) / 5) * 5)]}
                  ticks={[0, 8, 16, 24, 32, 40, 48]}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(v: number) => `${numberFmt(v)} h`}
                  contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                />
                <Legend />
                <ReferenceLine
                  y={40}
                  stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="2 6"
                  ifOverflow="extendDomain"
                  label={{ value: 'Normalvecka 40 h', position: 'insideTopRight', fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                />
                <Bar dataKey="Arbete" stackId="a" fill={CHART_COLORS[0]} />
                <Bar dataKey="Frånvaro" stackId="a" fill={CHART_COLORS[3]} />
                <Line type="stepAfter" dataKey="Ordinarie" name="Ordinarie veckotid" stroke={CHART_COLORS[4]} strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Normaltid" name="Normaltid (efter frånvaro)" stroke={CHART_COLORS[1]} strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle>{breakdownTitle}</CardTitle>
                <CardDescription>{breakdownDesc}</CardDescription>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch
                  id="include-absence-breakdown"
                  checked={includeAbsenceInBreakdown}
                  onCheckedChange={setIncludeAbsenceInBreakdown}
                />
                <Label htmlFor="include-absence-breakdown" className="text-sm font-normal cursor-pointer">
                  Inkludera frånvaro
                </Label>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {breakdownData.length === 0 ? (
              <p className="text-muted-foreground text-sm py-8 text-center">Ingen arbetstid att visa.</p>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdownData}
                      dataKey="hours"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label={(d: { name: string; hours: number }) => `${d.name}: ${numberFmt(d.hours)}h`}
                    >
                      {breakdownData.map((d, i) => (
                        <Cell key={i} fill={breakdownColorMap.get(d.name) ?? CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => `${numberFmt(v)} h`}
                      contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Timmar per aktivitet</CardTitle>
            <CardDescription>Fördelning av arbetad tid över aktiviteter</CardDescription>
          </CardHeader>
          <CardContent>
            {activityData.length === 0 ? (
              <p className="text-muted-foreground text-sm py-8 text-center">Ingen arbetstid att visa.</p>
            ) : (
              <div className="w-full" style={{ height: Math.max(320, 40 * activityData.length) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityData} layout="vertical" margin={{ top: 8, right: 56, left: 16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      width={140}
                      interval={0}
                      tickMargin={8}
                    />
                    <Tooltip
                      formatter={(v: number) => `${numberFmt(v)} h`}
                      contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                    />
                    <Bar dataKey="hours" fill={CHART_COLORS[3]} radius={[0, 4, 4, 0]}>
                      <LabelList
                        content={({
                          x,
                          y,
                          width,
                          height,
                          value,
                          offset = 5,
                        }: {
                          x?: number;
                          y?: number;
                          width?: number;
                          height?: number;
                          value?: number;
                          offset?: number;
                        }) => {
                          const labelX = (x ?? 0) + (width ?? 0) + offset;
                          const labelY = (y ?? 0) + (height ?? 0) / 2;
                          return (
                            <text
                              x={labelX}
                              y={labelY}
                              textAnchor="start"
                              dominantBaseline="middle"
                              fill="hsl(var(--muted-foreground))"
                              fontSize={12}
                            >
                              {typeof value === 'number' ? `${numberFmt(value)} h` : value}
                            </text>
                          );
                        }}
                        position="right"
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daglig trend</CardTitle>
          <CardDescription>Rapporterade timmar per dag i vald period</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  formatter={(v: number) => `${numberFmt(v)} h`}
                  contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                />
                <Legend />
                <Line type="monotone" dataKey="Arbete" stroke={CHART_COLORS[0]} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Frånvaro" stroke={CHART_COLORS[3]} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {dimension === 'mine' && absenceByReason.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Frånvaro per orsak</CardTitle>
            <CardDescription>
              Fördelning av registrerad frånvaro. Dagar beräknas för semester med 8 timmar per heldag.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={absenceByReason} layout="vertical" margin={{ top: 8, right: 80, left: 16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} width={140} />
                  <Tooltip
                    formatter={(v: number) => `${numberFmt(v)} h`}
                    contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                  />
                  <Bar dataKey="hours" name="Timmar" fill={CHART_COLORS[2]} radius={[0, 4, 4, 0]}>
                    <LabelList
                      dataKey="label"
                      position="right"
                      style={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Frånvaroorsak</TableHead>
                  <TableHead className="text-right">Timmar</TableHead>
                  <TableHead className="text-right">Dagar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {absenceByReason.map(r => (
                  <TableRow key={r.name}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-right mono">{numberFmt(r.hours)}</TableCell>
                    <TableCell className="text-right mono">
                      {r.isVacation ? numberFmt(r.days) : '–'}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell>Totalt</TableCell>
                  <TableCell className="text-right mono">{numberFmt(absenceTotals.hours)}</TableCell>
                  <TableCell className="text-right mono">
                    {absenceTotals.days > 0 ? numberFmt(absenceTotals.days) : '–'}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
