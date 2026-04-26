import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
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
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { signIn, signUp, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => { if (user) navigate('/'); }, [user, navigate]);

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
            <CardDescription>Logga in eller skapa ett konto</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="signin">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="signin">Logga in</TabsTrigger>
                <TabsTrigger value="signup">Skapa konto</TabsTrigger>
              </TabsList>
              <TabsContent value="signin">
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
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Logga in
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Namn</Label>
                    <Input id="signup-name" type="text" placeholder="För- och efternamn"
                      value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                    {errors.fullName && <p className="text-sm text-destructive">{errors.fullName}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">E-post</Label>
                    <Input id="signup-email" type="email" placeholder="du@exempel.se"
                      value={email} onChange={(e) => setEmail(e.target.value)} required />
                    {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Lösenord</Label>
                    <Input id="signup-password" type="password" placeholder="Minst 12 tecken"
                      value={password} onChange={(e) => setPassword(e.target.value)} required />
                    {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                    <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-0.5">
                      <li>Minst 12 tecken</li>
                      <li>Minst en versal (A–Z) och en gemen (a–z)</li>
                      <li>Minst en siffra och ett specialtecken</li>
                      <li>Får inte finnas i kända lösenordsläckor</li>
                    </ul>
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Skapa konto
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Den första registrerade användaren blir automatiskt admin.
                  </p>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
