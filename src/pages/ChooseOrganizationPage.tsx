import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { organizationChoiceLabel, organizationOptions } from '@/lib/organization-hierarchy';
import { requestOwnOrganization, fetchOrganizations } from '@/lib/organizations-service';

/** First sign-in for an account created through single sign-on: the user picks their organization before anything else. */
export function ChooseOrganizationPage() {
  const { user, loading, mustChooseOrganization, refreshUserMeta, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [organizationId, setOrganizationId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate('/auth');
  }, [user, loading, navigate]);

  const organizations = useQuery({
    queryKey: ['organizations', 'hierarchy'],
    queryFn: fetchOrganizations,
    enabled: Boolean(user),
  });
  const options = useMemo(() => organizationOptions(organizations.data ?? []), [organizations.data]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    if (!organizationId) {
      setError('Välj den organisation du tillhör.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await requestOwnOrganization(user.id, organizationId);
    } catch (chooseError) {
      setSubmitting(false);
      toast({
        title: 'Organisationen kunde inte sparas',
        description: chooseError instanceof Error ? chooseError.message : undefined,
        variant: 'destructive',
      });
      return;
    }
    await refreshUserMeta();
    setSubmitting(false);
    toast({ title: 'Ditt val är skickat', description: 'En administratör bekräftar din organisation. Därefter kan du rapportera tid på organisationens projekt.' });
    navigate('/', { replace: true });
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted">
      <div className="w-full max-w-md fade-in">
        <Card className="shadow-[var(--shadow-lg)]">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 p-3 rounded-xl bg-primary w-fit">
              <Building2 className="h-6 w-6 text-primary-foreground" />
            </div>
            <CardTitle>Välj din organisation</CardTitle>
            <CardDescription>
              {mustChooseOrganization
                ? 'Välkommen till tidrapporteringen! Välj den organisation du tillhör för att komma igång. En administratör bekräftar valet, som sedan styr vilka projekt du kan rapportera tid på och vem som godkänner din tid.'
                : 'Ditt val av organisation är registrerat. Kontakta en administratör om det behöver ändras.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!mustChooseOrganization ? (
              <Button asChild className="w-full">
                <Link to="/">Till tidrapporteringen</Link>
              </Button>
            ) : organizations.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : organizations.isError ? (
              <div className="space-y-4">
                <p className="text-sm text-destructive" role="alert">Organisationerna kunde inte hämtas.</p>
                <Button className="w-full" onClick={() => organizations.refetch()}>Försök igen</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-2 min-w-0">
                  <Label htmlFor="own-organization">Organisation</Label>
                  <Select value={organizationId} onValueChange={(value) => { setOrganizationId(value); setError(null); }}>
                    <SelectTrigger id="own-organization" className="text-left" aria-invalid={Boolean(error)} aria-describedby="own-organization-help">
                      <SelectValue placeholder="Välj organisation">{options.find((option) => option.id === organizationId)?.name}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.id} value={option.id}>{organizationChoiceLabel(option)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="own-organization-help" className="text-sm text-muted-foreground">
                    Valet görs en gång och gäller när en administratör har bekräftat det.
                  </p>
                </div>
                {options.length === 0 && (
                  <p className="text-sm text-muted-foreground">Det finns inga organisationer att välja ännu. Kontakta en administratör.</p>
                )}
                {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
                <Button type="submit" className="w-full" disabled={submitting || options.length === 0}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Skicka och fortsätt
                </Button>
              </form>
            )}
            <Button variant="ghost" className="w-full mt-2" onClick={() => signOut()}>Logga ut</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
