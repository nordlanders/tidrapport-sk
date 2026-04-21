import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { Loader2, Clock, CheckCircle2, FileCheck, Plus, Info } from 'lucide-react';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { sv } from 'date-fns/locale';
import { StatusBadge } from '@/components/StatusBadge';

interface Stats {
  weekHours: number;
  monthHours: number;
  pendingApprovals: number;
  myPending: number;
}

interface RecentEntry {
  id: string;
  entry_date: string;
  hours: number;
  description: string | null;
  status: string;
  project: { name: string; customer: { name: string } | null } | null;
}

export default function Index() {
  const { user, fullName, isAdmin } = useAuth();
  const [stats, setStats] = useState<Stats>({ weekHours: 0, monthHours: 0, pendingApprovals: 0, myPending: 0 });
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => { if (user) load(); }, [user, isAdmin]);

  async function load() {
    setLoadingData(true);
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

    const [{ data: weekData }, { data: monthData }, { data: myPendingData }, { data: recentData }] = await Promise.all([
      supabase.from('time_entries').select('hours').eq('user_id', user!.id)
        .gte('entry_date', fmt(weekStart)).lte('entry_date', fmt(weekEnd)),
      supabase.from('time_entries').select('hours').eq('user_id', user!.id)
        .gte('entry_date', fmt(monthStart)),
      supabase.from('time_entries').select('id', { count: 'exact', head: true })
        .eq('user_id', user!.id).eq('status', 'submitted'),
      supabase.from('time_entries')
        .select('id, entry_date, hours, description, status, project:projects(name, customer:customers(name))')
        .eq('user_id', user!.id).order('entry_date', { ascending: false }).limit(5),
    ]);

    let pendingApprovals = 0;
    if (isAdmin) {
      const { count } = await supabase.from('time_entries').select('id', { count: 'exact', head: true }).eq('status', 'submitted');
      pendingApprovals = count ?? 0;
    }

    setStats({
      weekHours: (weekData ?? []).reduce((s, r) => s + Number(r.hours), 0),
      monthHours: (monthData ?? []).reduce((s, r) => s + Number(r.hours), 0),
      pendingApprovals,
      myPending: (myPendingData as any)?.length ?? 0,
    });
    setRecent((recentData ?? []) as any);
    setLoadingData(false);
  }

  return (
    <ProtectedPage>
      <div className="space-y-8 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              Välkommen{fullName ? `, ${fullName}` : ''}!
            </h1>
            <p className="text-muted-foreground mt-1">
              Tidrapportering – logga din arbetstid och håll koll på dina rapporter
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 px-3 py-2 rounded-md">
            <Info className="h-4 w-4 text-primary" />
            <span>{format(new Date(), 'EEEE d MMMM yyyy', { locale: sv })}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Timmar denna vecka</p>
                <p className="text-3xl font-bold mono mt-1">{stats.weekHours.toFixed(1)}</p>
              </div>
              <div className="p-3 rounded-lg bg-primary/10">
                <Clock className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Timmar denna månad</p>
                <p className="text-3xl font-bold mono mt-1">{stats.monthHours.toFixed(1)}</p>
              </div>
              <div className="p-3 rounded-lg bg-accent/10">
                <CheckCircle2 className="h-5 w-5 text-accent" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mina inskickade</p>
                <p className="text-3xl font-bold mono mt-1">{stats.myPending}</p>
              </div>
              <div className="p-3 rounded-lg bg-info/10">
                <FileCheck className="h-5 w-5 text-info" />
              </div>
            </div>
          </div>
          {isAdmin && (
            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Väntande godkännanden</p>
                  <p className="text-3xl font-bold mono mt-1">{stats.pendingApprovals}</p>
                </div>
                <div className="p-3 rounded-lg bg-warning/10">
                  <FileCheck className="h-5 w-5 text-warning-foreground" />
                </div>
              </div>
            </div>
          )}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                Senaste tidsposter
              </CardTitle>
              <CardDescription>Dina fem senaste registrerade poster</CardDescription>
            </div>
            <Link to="/time">
              <Button className="gap-2">
                <Plus className="h-4 w-4" /> Ny tidpost
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loadingData ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : recent.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Inga tidsposter ännu. Klicka på "Ny tidpost" för att börja.
              </p>
            ) : (
              <div className="space-y-3">
                {recent.map((e) => (
                  <div key={e.id} className="border rounded-lg p-4 flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold truncate">{e.project?.name ?? 'Okänt projekt'}</h3>
                        <StatusBadge status={e.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(e.entry_date), 'EEEE d MMMM yyyy', { locale: sv })}
                        {e.project?.customer?.name && ` • ${e.project.customer.name}`}
                      </p>
                      {e.description && <p className="text-sm mt-1 truncate">{e.description}</p>}
                    </div>
                    <div className="text-right">
                      <span className="mono font-semibold text-lg">{Number(e.hours).toFixed(1)}</span>
                      <span className="text-sm text-muted-foreground ml-1">h</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
