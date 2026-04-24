import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog';
import { Loader2, FileCheck, Check, Undo2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { sv } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';

interface Entry {
  id: string; entry_date: string; hours: number; description: string | null;
  status: string; user_id: string;
  project: { name: string; customer: { name: string } | null } | null;
  user: { full_name: string | null; email: string } | null;
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [returnDialog, setReturnDialog] = useState<Entry | null>(null);
  const [returnComment, setReturnComment] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from('time_entries')
      .select('id, entry_date, hours, description, status, user_id, project:projects(name, customer:customers(name))')
      .eq('status', 'submitted')
      .order('entry_date', { ascending: true });
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      setEntries([]);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as any[];
    const userIds = Array.from(new Set(rows.map(r => r.user_id)));
    let profilesById: Record<string, { full_name: string | null; email: string }> = {};
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      profilesById = Object.fromEntries((profs ?? []).map((p: any) => [p.id, { full_name: p.full_name, email: p.email }]));
    }
    const enriched = rows.map(r => ({ ...r, user: profilesById[r.user_id] ?? null })) as Entry[];
    setEntries(enriched);
    setLoading(false);
  }

  async function approve(e: Entry) {
    const { error } = await supabase.from('time_entries').update({
      status: 'approved', reviewed_by: user!.id, reviewed_at: new Date().toISOString()
    }).eq('id', e.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Godkänd' }); load(); }
  }

  async function returnEntry() {
    if (!returnDialog) return;
    const { error: e1 } = await supabase.from('time_entries').update({
      status: 'returned', reviewed_by: user!.id, reviewed_at: new Date().toISOString()
    }).eq('id', returnDialog.id);
    if (e1) { toast({ title: 'Fel', description: e1.message, variant: 'destructive' }); return; }
    if (returnComment.trim()) {
      await supabase.from('timesheet_comments').insert({
        time_entry_id: returnDialog.id, author_id: user!.id, comment: returnComment.trim()
      });
    }
    toast({ title: 'Återskickad' });
    setReturnDialog(null);
    setReturnComment('');
    load();
  }

  // group by user
  const byUser = entries.reduce((acc, e) => {
    const k = e.user_id;
    (acc[k] ||= { user: e.user, items: [] }).items.push(e);
    return acc;
  }, {} as Record<string, { user: Entry['user']; items: Entry[] }>);

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-3xl font-bold">Godkännanden</h1>
          <p className="text-muted-foreground mt-1">Granska och godkänn inskickade tidsposter</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16 text-muted-foreground">
              Inga väntande godkännanden. 🎉
            </CardContent>
          </Card>
        ) : (
          Object.entries(byUser).map(([uid, group]) => {
            const total = group.items.reduce((s, e) => s + Number(e.hours), 0);
            return (
              <Card key={uid}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck className="h-5 w-5 text-primary" />
                    {group.user?.full_name || group.user?.email}
                  </CardTitle>
                  <CardDescription>
                    {group.items.length} poster • <span className="mono font-semibold">{total.toFixed(2)} h</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {group.items.map((e) => (
                      <div key={e.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{e.project?.name}</span>
                            {e.project?.customer && (
                              <span className="text-xs text-muted-foreground">— {e.project.customer.name}</span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {format(parseISO(e.entry_date), 'EEE d MMM yyyy', { locale: sv })}
                          </p>
                          {e.description && <p className="text-sm mt-1">{e.description}</p>}
                        </div>
                        <span className="mono font-semibold">{Number(e.hours).toFixed(2)} h</span>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => approve(e)} className="gap-1">
                            <Check className="h-3 w-3" /> Godkänn
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setReturnDialog(e)} className="gap-1">
                            <Undo2 className="h-3 w-3" /> Återsänd
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}

        <Dialog open={!!returnDialog} onOpenChange={(o) => !o && setReturnDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Återsänd tidpost</DialogTitle>
              <DialogDescription>Lämna en kommentar till medarbetaren.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <Label htmlFor="ret-comment">Kommentar</Label>
              <Textarea id="ret-comment" rows={4} value={returnComment} onChange={(e) => setReturnComment(e.target.value)}
                placeholder="Förklara varför posten skickas tillbaka..." />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReturnDialog(null)}>Avbryt</Button>
              <Button onClick={returnEntry}>Skicka tillbaka</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}
