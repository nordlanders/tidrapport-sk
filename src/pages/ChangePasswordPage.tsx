import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { changeOwnPassword } from '@/lib/password-service';
import { canChangeLocalPassword, EXTERNAL_PASSWORD_MESSAGE } from '@/lib/password-identity';
import { EmptyState } from '@/design-system/sundsvall-design-system-e0288b';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, KeyRound } from 'lucide-react';

const passwordSchema = z
  .string()
  .min(12, 'Lösenordet måste vara minst 12 tecken')
  .max(72, 'Lösenordet får inte vara längre än 72 tecken')
  .regex(/[A-ZÅÄÖ]/, 'Lösenordet måste innehålla minst en versal (A-Z)')
  .regex(/[a-zåäö]/, 'Lösenordet måste innehålla minst en gemen (a-z)')
  .regex(/[0-9]/, 'Lösenordet måste innehålla minst en siffra')
  .regex(/[^A-Za-zÅÄÖåäö0-9]/, 'Lösenordet måste innehålla minst ett specialtecken');

export default function ChangePasswordPage() {
  const { user, loading, mustChangePassword, refreshUserMeta } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate('/auth');
  }, [user, loading, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canChangeLocalPassword(user)) return;
    setError(null);

    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Ogiltigt lösenord');
      return;
    }
    if (password !== confirm) {
      setError('Lösenorden matchar inte');
      return;
    }

    setSubmitting(true);
    try {
      await changeOwnPassword(password);
    } catch (changeError) {
      setSubmitting(false);
      toast({
        title: 'Kunde inte uppdatera lösenord',
        description: changeError instanceof Error ? changeError.message : undefined,
        variant: 'destructive',
      });
      return;
    }
    await refreshUserMeta();

    setSubmitting(false);
    toast({ title: 'Lösenord uppdaterat' });
    navigate('/');
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!canChangeLocalPassword(user)) {
    return <EmptyState title="Lösenordet hanteras hos din inloggningsleverantör" description={EXTERNAL_PASSWORD_MESSAGE} action={<Link to="/">Till tidregistrering</Link>} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted">
      <div className="w-full max-w-md fade-in">
        <Card className="shadow-[var(--shadow-lg)]">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 p-3 rounded-xl bg-primary w-fit">
              <KeyRound className="h-6 w-6 text-primary-foreground" />
            </div>
            <CardTitle>Byt lösenord</CardTitle>
            <CardDescription>
              {mustChangePassword
                ? 'Du måste välja ett nytt lösenord innan du kan fortsätta.'
                : 'Välj ett nytt lösenord för ditt konto.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nytt lösenord</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Bekräfta lösenord</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Minst 12 tecken, versal, gemen, siffra och specialtecken.
              </p>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Spara nytt lösenord
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
