import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, REMEMBER_ME_KEY } from '@/hooks/useAuth';
import { lovable } from '@/integrations/lovable';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Clock, Loader2 } from 'lucide-react';
import { z } from 'zod';

const signInSchema = z.object({
  email: z.string().email('Ange en giltig e-postadress'),
  password: z.string().min(6, 'Lösenordet måste vara minst 6 tecken'),
});
const signUpSchema = z.object({
  email: z.string().email('Ange en giltig e-postadress'),
  password: z
    .string()
    .min(12, 'Lösenordet måste vara minst 12 tecken')
    .max(72, 'Lösenordet får inte vara längre än 72 tecken')
    .regex(/[A-ZÅÄÖ]/, 'Lösenordet måste innehålla minst en versal (A-Z)')
    .regex(/[a-zåäö]/, 'Lösenordet måste innehålla minst en gemen (a-z)')
    .regex(/[0-9]/, 'Lösenordet måste innehålla minst en siffra')
    .regex(/[^A-Za-zÅÄÖåäö0-9]/, 'Lösenordet måste innehålla minst ett specialtecken'),
  fullName: z.string().trim().min(2, 'Ange ditt namn').max(100),
});

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rememberMe, setRememberMe] = useState(() => localStorage.getItem(REMEMBER_ME_KEY) === 'true');
  const [loading, setLoading] = useState(false);
  const [microsoftLoading, setMicrosoftLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { signIn, signUp, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => { if (user) navigate('/'); }, [user, navigate]);

  async function handleMicrosoftSignIn() {
    setMicrosoftLoading(true);
    localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
    try {
      const result = await lovable.auth.signInWithOAuth('microsoft', {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) throw result.error;
      // The auth listener handles navigation only after the session is available.
      if (result.redirected) return;
      setMicrosoftLoading(false);
    } catch {
      setMicrosoftLoading(false);
      toast({
        title: 'Inloggning misslyckades',
        description: 'Det gick inte att logga in med Microsoft. Försök igen.',
        variant: 'destructive',
      });
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    const res = signInSchema.safeParse({ email, password });
    if (!res.success) {
      const errs: Record<string, string> = {};
      res.error.issues.forEach((er) => { if (er.path[0]) errs[er.path[0] as string] = er.message; });
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      toast({
        title: 'Inloggning misslyckades',
        description: error.message === 'Invalid login credentials'
          ? 'Ogiltig e-post eller lösenord.' : error.message,
        variant: 'destructive',
      });
    } else {
      navigate('/');
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const res = signUpSchema.safeParse({ email, password, fullName });
    if (!res.success) {
      const errs: Record<string, string> = {};
      res.error.issues.forEach((er) => { if (er.path[0]) errs[er.path[0] as string] = er.message; });
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await signUp(email, password, fullName);
    setLoading(false);
    if (error) {
      toast({
        title: 'Registrering misslyckades',
        description: error.message.includes('registered') ? 'E-posten är redan registrerad.' : error.message,
        variant: 'destructive',
      });
    } else {
      toast({ title: 'Konto skapat', description: 'Du är nu inloggad.' });
      navigate('/');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted">
      <div className="w-full max-w-md fade-in">
        <div className="flex justify-center mb-8">
          <div className="flex flex-col items-center">
            <div className="flex items-end gap-3">
              <div className="p-4 rounded-xl bg-primary shadow-[var(--shadow-md)]">
                <Clock className="h-10 w-10 text-primary-foreground" />
              </div>
              <h1 className="text-4xl font-bold pb-1">Tidrapport</h1>
            </div>
            <p className="text-sm text-muted-foreground mt-2">Tidrapportering för team</p>
          </div>
        </div>

        <Card className="shadow-[var(--shadow-lg)]">
          <CardHeader className="text-center">
            <CardTitle>Välkommen</CardTitle>
            <CardDescription>Logga in på ditt konto</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="signin-email">E-post</Label>
                <Input id="signin-email" type="email" placeholder="du@exempel.se"
                  value={email} onChange={(e) => setEmail(e.target.value)} required />
                {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="signin-password">Lösenord</Label>
                <Input id="signin-password" type="password" placeholder="••••••••"
                  value={password} onChange={(e) => setPassword(e.target.value)} required />
                {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="remember-me" checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked === true)} />
                <Label htmlFor="remember-me" className="text-sm font-normal cursor-pointer">
                  Kom ihåg mig – håll mig inloggad längre
                </Label>
              </div>
              <Button type="submit" className="w-full" disabled={loading || microsoftLoading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Logga in
              </Button>
            </form>
            <div className="mt-[var(--sk-spacing-16)]">
              <button type="button" className="sk-btn sk-btn-md sk-btn-secondary w-full"
                disabled={loading || microsoftLoading} aria-disabled={loading || microsoftLoading}
                aria-busy={microsoftLoading} onClick={handleMicrosoftSignIn}>
                {microsoftLoading ? 'Ansluter till Microsoft…' : 'Logga in med Microsoft'}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
