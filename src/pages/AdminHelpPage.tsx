import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  Shield, FileCheck, FolderKanban, Building2, ListChecks, CalendarOff,
  Timer, CalendarX, Users, BarChart3, Wrench, History, FileSpreadsheet,
} from 'lucide-react';

export default function AdminHelpPage() {
  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in max-w-4xl">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="h-7 w-7 text-primary" />
            Administratörsmanual
          </h1>
          <p className="text-muted-foreground mt-1">
            Översikt av administrationsfunktionerna i tidrapporteringen.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Administrationssidor</CardTitle>
            <CardDescription>Vad varje sida används till.</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="w-full">
              <AccordionItem value="approvals">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><FileCheck className="h-4 w-4" /> Godkännanden</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Här ser du veckor som anställda skickat in. Antalet väntande veckor visas också som en gul siffra på menyn <em>Chef</em>, där även <em>Justera tidrapport</em> finns.</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li><strong>Godkänn</strong> – låser perioden för användaren.</li>
                    <li><strong>Återsänd</strong> – skickar tillbaka veckan med en kommentar så användaren kan rätta till. Kommentaren visas både i listan över återsända veckor och på själva veckan.</li>
                  </ul>
                  <p>Godkännare och linjechefer (utan adminrättigheter) ser samma sida i huvudmenyn.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="adjust">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Wrench className="h-4 w-4" /> Justera tidrapport</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Som admin kan du gå in och justera en användares vecka direkt – även om den är godkänd. Välj användare och vecka, ändra timmar eller rader och spara.</p>
                  <p>Alla justeringar loggas under <em>Historik</em> så det går att spåra vad som ändrats och av vem.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="history">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><History className="h-4 w-4" /> Historik</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Granskningslogg över ändringar på tidposter: vem som skapade, ändrade eller tog bort en rad och när. Filtrera på datumintervall och användare.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="projects">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><FolderKanban className="h-4 w-4" /> Projekt</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Skapa, redigera eller ta bort projekt. Varje projekt kopplas till en kund och kan ha medlemmar.</p>
                  <p>Inaktivera ett projekt istället för att ta bort det om det redan finns inrapporterad tid på det.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="customers">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Building2 className="h-4 w-4" /> Kunder</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Hantera kundregistret. Kunder kopplas till projekt och används i rapporter och fakturaunderlag.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="activities">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><ListChecks className="h-4 w-4" /> Aktiviteter</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Aktiviteter är generiska och tillgängliga för alla projekt som standard.</p>
                  <p>Aktivera <strong>Lås till specifika projekt</strong> i dialogen för att begränsa en aktivitet till ett urval av projekt. Då visas den endast på de projekten i tidregistreringen.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="absence">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><CalendarOff className="h-4 w-4" /> Frånvaro</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Hantera frånvaroorsaker (t.ex. semester, sjuk, VAB, föräldraledig). Dessa visas i tidregistreringen när användaren väljer projektet <em>Frånvaro</em>.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="time-types">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Timer className="h-4 w-4" /> Tidstyper</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Konfigurera vilka tidstyper som finns (normaltid, enkel övertid, kvalificerad övertid m.fl.) samt om de är debiterbara.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="bridge-days">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><CalendarX className="h-4 w-4" /> Klämdagar</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  Markera klämdagar för året. Dessa markeras i veckovyn som arbetsfria dagar tillsammans med svenska helgdagar.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="users">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><Users className="h-4 w-4" /> Användare</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Lista över alla användare och deras roller. Här kan du:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Tilldela eller ta bort rollerna <strong>admin</strong> och <strong>godkännare</strong>.</li>
                    <li>Återställa en användares lösenord (användaren tvingas välja nytt vid nästa inloggning).</li>
                    <li>Se status på konton.</li>
                  </ul>
                  <p>Den första registrerade användaren blir automatiskt admin.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="reports">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Rapporter & export</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Under <em>Rapporter</em> finns vyer för <strong>Översikt</strong>, <strong>Per kund</strong>, <strong>Per projekt</strong>, <strong>Per användare</strong> och <strong>Export</strong>.</p>
                  <p>Filtrera på datumintervall, användare, projekt eller kund.</p>
                  <p className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4" /> Exportera vecko- och dagrapporter samt aktivitet per användare till Excel, eller skapa en sammanfattning som PDF.</p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bra att veta</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>• Endast administratörer ser administrationsmenyn och de fullständiga rapporterna.</p>
            <p>• Godkännare har bara åtkomst till sidan <em>Godkännanden</em>, inte resten av administrationen.</p>
            <p>• Linjechefer godkänner tidrapporter för sin egen organisation och för de organisationer som lagts till under <em>Användare</em>. En linjechef kan inte godkänna sin egen tid.</p>
            <p>• Linjechefer kan under menyn <em>Chef</em> även justera tidrapporter för medarbetare i de organisationer de godkänner för, aldrig sin egen.</p>
            <p>• <em>Projektportfölj</em> visas för administratörer, linjechefer och användare med rollen projektportföljansvarig, som delas ut under <em>Användare</em>. Där visas bara utvecklingsprojekt, och bara summor per projekt, inga enskilda tidrader.</p>
            <p>• Återställning av lösenord görs via <em>Användare</em> – användaren tvingas välja ett nytt vid nästa inloggning.</p>
            <p>• Återsända veckor får en kommentar så användaren förstår vad som behöver justeras.</p>
            <p>• Justeringar som admin gör på en användares vecka loggas i <em>Historik</em>.</p>
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
