import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ClipboardList, Send } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { sv } from 'date-fns/locale';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/hooks/use-toast';

interface Entry {
  id: string; entry_date: string; hours: number; description: string | null;
  status: string;
  project: { name: string; customer: { name: string } | null } | null;
}

export default function MyReportsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('time_entries')
      .select('id, entry_date, hours, description, status, project:projects(name, customer:customers(name))')
      .eq('user_id', user!.id)
      .order('entry_date', { ascending: false }).limit(200);
    setEntries((data ?? []) as any);
    setLoading(false);
  }

  async function submitAllDrafts() {
    const ids = entries.filter(e => e.status === 'draft').map(e => e.id);
    if (ids.length === 0) { toast({ title: 'Inga utkast' }); return; }
    const { error } = await supabase.from('time_entries').update({ status: 'submitted' }).in('id', ids);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Inskickade', description: `${ids.length} poster skickade.` }); load(); }
  }

  // Group by month
  const byMonth = entries.reduce((acc, e) => {
    const key = format(parseISO(e.entry_date), 'yyyy-MM');
    (acc[key] ||= []).push(e);
    return acc;
  }, {} as Record<string, Entry[]>);

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Mina rapporter</h1>
            <p className="text-muted-foreground mt-1">Översikt över dina tidsregistreringar</p>
          </div>
          <Button onClick={submitAllDrafts} className="gap-2">
            <Send className="h-4 w-4" /> Skicka in alla utkast
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16 text-muted-foreground">
              Du har inga registrerade tidsposter ännu.
            </CardContent>
          </Card>
        ) : (
          Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])).map(([month, list]) => {
            const total = list.reduce((s, e) => s + Number(e.hours), 0);
            const approved = list.filter(e => e.status === 'approved').reduce((s, e) => s + Number(e.hours), 0);
            const submitted = list.filter(e => e.status === 'submitted').reduce((s, e) => s + Number(e.hours), 0);
            return (
              <Card key={month}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ClipboardList className="h-5 w-5 text-primary" />
                    {format(parseISO(month + '-01'), 'MMMM yyyy', { locale: sv })}
                  </CardTitle>
                  <CardDescription>
                    Totalt <span className="mono font-semibold">{total.toFixed(2)} h</span>
                    {' • '}Godkänt <span className="mono">{approved.toFixed(2)} h</span>
                    {' • '}Inskickat <span className="mono">{submitted.toFixed(2)} h</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {list.map((e) => (
                      <div key={e.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{e.project?.name}</span>
                            <StatusBadge status={e.status} />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {format(parseISO(e.entry_date), 'EEE d MMM yyyy', { locale: sv })}
                            {e.project?.customer && ` • ${e.project.customer.name}`}
                          </p>
                          {e.description && <p className="text-sm mt-1 truncate">{e.description}</p>}
                        </div>
                        <span className="mono font-semibold">{Number(e.hours).toFixed(2)} h</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </ProtectedPage>
  );
}
