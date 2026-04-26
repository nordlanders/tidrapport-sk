import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  Shield, FileCheck, FolderKanban, Building2, ListChecks, CalendarOff, Timer, CalendarX, Users, BarChart3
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
                  <p>Här ser du veckor som anställda skickat in. Du kan:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li><strong>Godkänna</strong> – låser perioden.</li>
                    <li><strong>Återskicka</strong> – skicka tillbaka med en kommentar så användaren kan rätta till.</li>
                  </ul>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="projects">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><FolderKanban className="h-4 w-4" /> Projekt</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Skapa, redigera eller ta bort projekt. Varje projekt kopplas till en kund och kan ha medlemmar.</p>
                  <p>Inaktivera ett projekt istället för att ta bort om det redan finns inrapporterad tid på det.</p>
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
                    <li>Tilldela eller ta bort <strong>admin</strong>-rollen.</li>
                    <li>Se vem som är aktiv.</li>
                  </ul>
                  <p>Den första registrerade användaren blir automatiskt admin.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="reports">
                <AccordionTrigger>
                  <span className="flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Rapporter & Export</span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground space-y-2">
                  <p>Under <em>Rapporter</em> hittar du översikter per projekt, kund och användare samt exportfunktion.</p>
                  <p>Filtrera på datumintervall, användare, projekt eller kund. Exportera till CSV eller PDF.</p>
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
            <p>• Endast administratörer ser administrationsmenyn och rapporterna.</p>
            <p>• Återställning av lösenord hanteras av administratör om en användare inte kommer åt sitt konto.</p>
            <p>• Återskickade veckor får en kommentar så användaren förstår vad som behöver justeras.</p>
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
