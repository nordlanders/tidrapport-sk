import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, Users, Shield, ShieldOff, FileCheck, FileX, KeyRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface UserRow {
  id: string; email: string; full_name: string | null;
  roles: string[];
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pwTarget, setPwTarget] = useState<UserRow | null>(null);
  const [pwValue, setPwValue] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function handleSetPassword() {
    if (!pwTarget) return;
    if (pwValue.length < 12) {
      toast({ title: 'För kort lösenord', description: 'Minst 12 tecken.', variant: 'destructive' });
      return;
    }
    setPwSaving(true);
    const { data, error } = await supabase.functions.invoke('admin-set-password', {
      body: { user_id: pwTarget.id, new_password: pwValue },
    });
    setPwSaving(false);
    if (error || (data && (data as { error?: string }).error)) {
      const msg = (data as { error?: string } | null)?.error ?? error?.message ?? 'Okänt fel';
      toast({ title: 'Kunde inte sätta lösenord', description: msg, variant: 'destructive' });
      return;
    }
    toast({
      title: 'Lösenord uppdaterat',
      description: `${pwTarget.full_name || pwTarget.email} måste byta lösenord vid nästa inloggning.`,
    });
    setPwTarget(null);
    setPwValue('');
  }

  async function load() {
    setLoading(true);
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from('profiles').select('id, email, full_name').order('full_name'),
      supabase.from('user_roles').select('user_id, role'),
    ]);
    const rolesByUser = (roles ?? []).reduce((acc, r: any) => {
      (acc[r.user_id] ||= []).push(r.role);
      return acc;
    }, {} as Record<string, string[]>);
    setUsers((profiles ?? []).map(p => ({ ...p, roles: rolesByUser[p.id] ?? [] })));
    setLoading(false);
  }

  async function toggleAdmin(u: UserRow) {
    const isAdmin = u.roles.includes('admin');
    if (isAdmin) {
      if (u.id === currentUser?.id) {
        if (!confirm('Du tar bort din egen admin-behörighet. Fortsätt?')) return;
      }
      const { error } = await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'admin');
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Admin borttagen' }); load(); }
    } else {
      const { error } = await supabase.from('user_roles').insert({ user_id: u.id, role: 'admin' });
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Admin tilldelad' }); load(); }
    }
  }

  async function toggleApprover(u: UserRow) {
    const isApprover = u.roles.includes('approver');
    if (isApprover) {
      const { error } = await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'approver');
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Godkännanderätt borttagen' }); load(); }
    } else {
      const { error } = await supabase.from('user_roles').insert({ user_id: u.id, role: 'approver' as any });
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Godkännanderätt tilldelad' }); load(); }
    }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-3xl font-bold">Användare</h1>
          <p className="text-muted-foreground mt-1">Hantera teammedlemmar och roller</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" /> Alla användare
            </CardTitle>
            <CardDescription>
              {users.length} användare. Nya användare registrerar sig själva via inloggningssidan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3">
                {users.map((u) => {
                  const isAdmin = u.roles.includes('admin');
                  const isApprover = u.roles.includes('approver');
                  return (
                    <div key={u.id} className="border rounded-lg p-4 flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold">{u.full_name || u.email}</h3>
                          {isAdmin && (
                            <Badge className="bg-accent text-accent-foreground">Admin</Badge>
                          )}
                          {isApprover && (
                            <Badge className="bg-primary/15 text-primary">Godkännare</Badge>
                          )}
                          {!isAdmin && !isApprover && (
                            <Badge variant="secondary">Medarbetare</Badge>
                          )}
                          {u.id === currentUser?.id && <Badge variant="outline">Du</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{u.email}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button variant="outline" size="sm" onClick={() => { setPwTarget(u); setPwValue(''); }} className="gap-2">
                          <KeyRound className="h-4 w-4" /> Sätt lösenord
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => toggleApprover(u)} className="gap-2">
                          {isApprover ? (
                            <><FileX className="h-4 w-4" /> Ta bort godkännare</>
                          ) : (
                            <><FileCheck className="h-4 w-4" /> Gör till godkännare</>
                          )}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => toggleAdmin(u)} className="gap-2">
                          {isAdmin ? (
                            <><ShieldOff className="h-4 w-4" /> Ta bort admin</>
                          ) : (
                            <><Shield className="h-4 w-4" /> Gör till admin</>
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!pwTarget} onOpenChange={(open) => { if (!open) { setPwTarget(null); setPwValue(''); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sätt nytt lösenord</DialogTitle>
              <DialogDescription>
                {pwTarget?.full_name || pwTarget?.email} kommer tvingas byta lösenord vid nästa inloggning.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="admin-new-password">Nytt lösenord</Label>
              <Input
                id="admin-new-password"
                type="text"
                value={pwValue}
                onChange={(e) => setPwValue(e.target.value)}
                placeholder="Minst 12 tecken"
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                Skicka det nya lösenordet säkert till användaren. De byter sedan själv vid första inloggningen.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setPwTarget(null); setPwValue(''); }} disabled={pwSaving}>
                Avbryt
              </Button>
              <Button onClick={handleSetPassword} disabled={pwSaving}>
                {pwSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Spara lösenord
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}
