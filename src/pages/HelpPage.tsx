import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { BookOpen, Clock, Send, Copy, CalendarDays, Save, KeyRound, LogOut } from 'lucide-react';

export default function HelpPage() {
  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in max-w-4xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <BookOpen className="h-7 w-7 text-primary" />
              Användarmanual
            </h1>
            <p className="text-muted-foreground mt-1">
              En kort guide som hjälper dig komma igång med tidrapporteringen.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" /> Kom igång
            </CardTitle>
            <CardDescription>De vanligaste sakerna du behöver veta.</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="w-full">
              <AccordionItem value="login">
                <AccordionTrigger>Logga in och ut</AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Logga in med din e-postadress och ditt lösenord på inloggningssidan. Lösenordet behöver vara minst 12 tecken.</p>
                  <p className="flex items-center gap-2"><LogOut className="h-4 w-4" /> Du loggas ut automatiskt efter 30 minuters inaktivitet, eller efter 8 timmar.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="register">
                <AccordionTrigger>Registrera tid på en vecka</AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Gå till <strong>Tidregistrering</strong>. Du ser den aktuella veckan med en rad per projekt/aktivitet.</p>
                  <ol className="list-decimal pl-5 space-y-1">
                    <li>Klicka på <em>Lägg till rad</em> för att skapa en ny rad.</li>
                    <li>Välj <strong>projekt</strong> och eventuell <strong>aktivitet</strong>.</li>
                    <li>Fyll i timmar för respektive dag.</li>
                    <li>Välj <strong>tidstyp</strong> (t.ex. normaltid eller övertid) om det behövs.</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="absence">
                <AccordionTrigger>Rapportera frånvaro</AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Välj projektet <strong>Frånvaro</strong> på en rad. Välj sedan orsak (t.ex. semester, sjuk, VAB) och fyll i timmar för aktuella dagar.</p>
                  <p>När frånvaro är vald behövs ingen tidstyp.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="navigate">
                <AccordionTrigger className="flex items-center gap-2">
                  <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Navigera mellan veckor</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Använd pilarna eller veckoväljaren längst upp för att byta vecka. Klick på datumikonen öppnar en kalender där du snabbt kan hoppa till en specifik vecka.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="save">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Spara ändringar</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Ändringar sparas när du klickar på <strong>Spara</strong>. Om du försöker byta vecka eller lämna sidan med osparade ändringar varnas du.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="copy">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Copy className="h-4 w-4" /> Kopiera föregående vecka</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Använd knappen <em>Kopiera föregående vecka</em> för att snabbt återanvända projekt och aktiviteter från veckan innan. Timmar fylls inte i automatiskt.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="submit">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Send className="h-4 w-4" /> Skicka in för godkännande</span>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>När veckan är klar klickar du på <strong>Skicka in</strong>. Statusen ändras till <em>Inskickad</em> och en chef granskar.</p>
                  <p>Om en period återskickas av chef kan du justera och skicka in igen.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="status">
                <AccordionTrigger>Vad betyder statusarna?</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-1">
                  <p><strong>Utkast</strong> – du arbetar fortfarande med veckan.</p>
                  <p><strong>Inskickad</strong> – väntar på godkännande från chef.</p>
                  <p><strong>Godkänd</strong> – tiden är klar och låst.</p>
                  <p><strong>Återskickad</strong> – chef vill att du justerar något innan den godkänns.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="password">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Glömt lösenord</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Kontakta en administratör om du behöver återställa ditt lösenord eller om du inte kommer åt ditt konto.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tips</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>• Helgdagar och klämdagar markeras automatiskt i veckovyn.</p>
            <p>• Du kan dra rader för att ordna om dem i den ordning som passar dig bäst.</p>
            <p>• Spara ofta – då slipper du tappa ändringar om du blir avbruten.</p>
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
