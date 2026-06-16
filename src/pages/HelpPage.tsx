import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  BookOpen, Clock, Send, Copy, CalendarDays, Save, KeyRound, LogOut,
  MessageCircle, GripVertical, Undo2, BarChart3, FileSpreadsheet,
} from 'lucide-react';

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
                  <p>Första gången du loggar in (eller efter att admin återställt ditt lösenord) tvingas du välja ett nytt lösenord.</p>
                  <p className="flex items-center gap-2"><LogOut className="h-4 w-4" /> Du loggas ut automatiskt efter 30 minuters inaktivitet, eller efter 8 timmar.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="register">
                <AccordionTrigger>Registrera tid på en vecka</AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Gå till <strong>Tidregistrering</strong>. Veckotabellen visar en rad per projekt/aktivitet med en kolumn per veckodag.</p>
                  <ol className="list-decimal pl-5 space-y-1">
                    <li>Klicka på <strong>Lägg till rad</strong> för att skapa en ny rad.</li>
                    <li>Välj <strong>projekt</strong> och eventuell <strong>aktivitet</strong>.</li>
                    <li>Välj <strong>tidstyp</strong> (t.ex. normaltid eller övertid) om det behövs.</li>
                    <li>Fyll i antal timmar för respektive dag. Decimaler skrivs med komma.</li>
                  </ol>
                  <p>Veckans totala timmar visas i kortets rubrik och jämförs mot förväntad arbetstid. Är summan lägre markeras den i gult.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="absence">
                <AccordionTrigger>Rapportera frånvaro</AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Välj projektet <strong>Frånvaro</strong> på en rad. Välj sedan orsak (t.ex. semester, sjuk, VAB, föräldraledig) och fyll i timmar för aktuella dagar.</p>
                  <p>När frånvaro är vald behövs ingen tidstyp.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="navigate">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Navigera mellan veckor</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Använd pilarna för att gå en vecka bakåt eller framåt. Klick på veckoknappen öppnar en kalender där du kan hoppa till en specifik vecka. Knappen <strong>Idag</strong> tar dig snabbt tillbaka till innevarande vecka.</p>
                  <p>Svenska helgdagar och konfigurerade klämdagar markeras automatiskt i tabellen.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="save">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Spara ändringar</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Ändringar sparas när du klickar på <strong>Spara</strong>. Knappen blir markerad så fort du har osparade ändringar.</p>
                  <p>Om du försöker byta vecka eller lämna sidan med osparade ändringar varnas du så du inte tappar arbete.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="comments">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><MessageCircle className="h-4 w-4" /> Kommentar per rad</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Längst till höger på varje rad finns en pratbubbla. Klicka på den för att lägga till en kommentar som sparas på raden för den aktuella veckan – t.ex. en notering till granskaren eller en påminnelse till dig själv.</p>
                  <p>När en kommentar finns lyser pratbubblan ljusgult så att du tydligt ser vilka rader som har en notering.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="reorder">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><GripVertical className="h-4 w-4" /> Ordna om rader</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Använd handtaget längst till vänster på varje rad för att dra raden uppåt eller nedåt. Ordningen sparas per vecka och används även som standard på kommande veckor som du inte sorterat manuellt.</p>
                  <p>Sorteringen bestäms i tre steg:</p>
                  <ol className="list-decimal pl-5 space-y-1">
                    <li><strong>Gruppering (alltid först):</strong> projektrader visas före frånvarorader, och ofullständiga rader (utan valt projekt eller frånvaroorsak) hamnar alltid sist.</li>
                    <li><strong>Din egen ordning:</strong> inom varje grupp gäller den ordning du satt med drag och släpp. Ordningen är knuten till radens innehåll (projekt, aktivitet, tidstyp eller frånvaroorsak), så den ligger kvar även efter att veckan sparats och laddats om.</li>
                    <li><strong>Automatisk ordning:</strong> rader du inte dragit sorteras alfabetiskt på projekt-/frånvaronamn, därefter aktivitet och slutligen tidstyp.</li>
                  </ol>
                  <p>Nya rader läggs sist i sin grupp tills du själv drar dem på plats.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="copy">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Copy className="h-4 w-4" /> Kopiera förra veckan</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Använd knappen <em>Kopiera förra veckan</em> för att snabbt återanvända projekt, aktiviteter och tidstyper från veckan innan. Inga timmar fylls i automatiskt – du fyller själv i dem för innevarande vecka.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="submit">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Send className="h-4 w-4" /> Skicka in för godkännande</span>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>När veckan är klar klickar du på <strong>Skicka in vecka</strong>. Statusen ändras till <em>Inskickad</em> och en godkännare granskar.</p>
                  <p>Spara alltid eventuella ändringar innan du skickar in – annars är knappen blockerad.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="returned">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Undo2 className="h-4 w-4" /> Återsända veckor</span>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Om en godkännare återsänder en vecka visas en gul varningsruta överst på sidan med snabblänkar till veckorna som behöver åtgärdas. I veckan visas också granskarens kommentar.</p>
                  <p>Korrigera tiderna, spara och skicka in veckan på nytt.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="status">
                <AccordionTrigger>Vad betyder statusarna?</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-1">
                  <p><strong>Utkast</strong> – du arbetar fortfarande med veckan.</p>
                  <p><strong>Inskickad</strong> – väntar på godkännande.</p>
                  <p><strong>Godkänd</strong> – tiden är klar och låst för redigering.</p>
                  <p><strong>Återsänd</strong> – granskaren vill att du justerar något innan godkännande.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="reports">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Egna rapporter</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Under <strong>Rapporter</strong> kan du se din egen registrerade tid i vecko- och dagvy och filtrera på datumintervall.</p>
                  <p className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4" /> Du kan även exportera data till Excel.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="password">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Byt eller glöm lösenord</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Du kan när som helst byta lösenord via menyn uppe till höger (klicka på din e-postadress och välj <em>Byt lösenord</em>).</p>
                  <p>Har du glömt ditt lösenord behöver en administratör återställa det åt dig.</p>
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
            <p>• Dra rader i handtaget för att ordna dem i den följd som passar dig bäst.</p>
            <p>• Spara ofta – då slipper du tappa ändringar om du blir avbruten.</p>
            <p>• En ljusgul pratbubbla i raden betyder att det finns en kommentar för veckan.</p>
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
