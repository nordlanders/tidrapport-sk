
# Tidrapporteringsapp – med UI och look-and-feel från "Tjänstekalkyl"

Vi bygger samma tidrapporteringsapp som tidigare planerats, men adopterar designsystemet, layouten och UI-mönstren från ditt befintliga projekt **Tjänstekalkyl** så att appen känns som en del av samma produktfamilj.

## Visuell stil som återanvänds från Tjänstekalkyl

**Designsystem (tokens i `index.css` + `tailwind.config.ts`):**
- Ljus bakgrund `220 20% 97%`, mörkblå primary `222 60% 25%`, ljusblå accent `199 89% 48%`
- Semantiska tokens: `success`, `warning`, `info`, `destructive`
- Mörk sidopanel (mörkblå `222 47% 11%` med ljusblå accent)
- Skuggor: `--shadow-sm/md/lg/card`, gradienter för primary/accent/surface
- Typografi: **Inter** för UI, **JetBrains Mono** för siffror/belopp
- Komponentklasser: `card-elevated`, `stat-card`, `input-field`, `btn-gradient`, `table-header`, `fade-in`, `slide-in`

**Layout (`DashboardLayout`):**
- Sticky topp-header med container, logo i färgad ruta + produktnamn ("Tidrapport")
- Desktop-nav: huvudsidor som knappar + dropdowns för "Rapporter" och "Administration"
- Aktiv knapp: `bg-primary/10 text-primary`
- Höger i headern: e-post + adminbadge, kugghjulsmeny (byt lösenord), logga ut
- Mobil: hamburgermeny med samma sektioner
- Footer från Tjänstekalkyl-mönstret

**Sidmönster (från `HomePage.tsx`):**
- Sidrubrik (`text-3xl font-bold`) + beskrivning till vänster, info-chip till höger
- Innehåll i `Card` med `CardHeader` (titel med ikon + beskrivning) och `CardContent`
- Dialog-mönster för create/edit med `Label` + `Input`/`Textarea` + `DialogFooter` (Avbryt / Spara)
- Listrader som `border rounded-lg p-4` med titel, metadata och åtgärdsknappar (`Pencil`, `Trash2`)
- Svenska texter och datumformat (`date-fns` + `sv` locale)
- `fade-in` på sidinnehåll, `Loader2` spinner under laddning

## Funktioner (oförändrat från godkänd plan)

- **Roller:** anställd, chef/admin (separat `user_roles`-tabell, första registrerade blir admin)
- **Tidregistrering:** manuell inmatning (datum, start, slut, projekt, kund, beskrivning) + veckovy
- **Projekt & kunder:** admin CRUD, kund kopplad till projekt, projektmedlemmar
- **Godkännandeflöde:** Utkast → Inskickad → Godkänd / Återskickad, kommentarer
- **Rapporter & export:** filter (datum, användare, projekt, kund), stapeldiagram, **CSV och PDF**

## Sidor (med Tjänstekalkyl-stil)

1. **Auth** – inloggning/registrering (samma centrerade kort-stil)
2. **Hem** – välkomsthälsning, KPI `stat-card`s (timmar denna vecka, väntande godkännanden), senaste poster
3. **Tidregistrering** – veckovy-tabell + dialog för ny/redigerad post
4. **Mina rapporter** – kort med inskickade/godkända perioder
5. **Godkännanden** (chef) – inkorgs-lista med åtgärdsknappar
6. **Projekt** (chef) – CRUD-tabell + dialog
7. **Kunder** (chef) – CRUD-tabell + dialog
8. **Användare** (chef) – lista + rollhantering
9. **Rapporter & export** (chef) – filter, diagram (recharts med chart-tokens), export-knappar

## Navigation

- Huvudnav: Hem, Tidregistrering, Mina rapporter
- Dropdown "Rapporter": Översikt, Per projekt, Per kund, Per användare, Export
- Dropdown "Administration" (endast chef): Projekt, Kunder, Användare, Godkännanden

## Backend (Lovable Cloud)

Tabeller: `profiles`, `user_roles` (enum `app_role`), `customers`, `projects`, `project_members`, `time_entries`, `timesheets`, `timesheet_comments`. RLS via `has_role()` security definer. Triggers för auto-skapa profil och tilldela första användaren admin.

## Tekniska noter

- Kopierar `index.css` och `tailwind.config.ts` tokens från Tjänstekalkyl (men byter ut sidofältsfärger om vi inte behöver mörk sidebar)
- Bygger en egen `DashboardLayout` baserad på samma struktur men med tidrapport-navigation
- Återanvänder shadcn-komponenter som redan finns i detta projekt
- Lägger till `Inter` och `JetBrains Mono` via Google Fonts-import i `index.css`
