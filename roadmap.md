# Aktuellt arbete
- [x] Lås granskningskommentarer och radkommentarer i inskickade/godkända veckor; databasregression, läsvy i inskickad/godkänd vecka och redigering efter återsändning kontrollerade med tillfälligt testkonto.
- [x] Uppdatera introduktionsfilmen enligt bifogat manus: 2 minuter 11 sekunder, Vård och omsorg, vanliga projekt/investering och VAB uttalat som ord. POB visas men nämns inte i det nya talarmanuset.
- [x] Ersätt filmen, textningen och omslagsbilden på Manual och i välkomstvisningen; uppspelning och svensk textning kontrollerade på dator och mobil med tillfällig testanvändare, engångsvisning kontrollerad och 242 tester godkända.
- [x] Producera introduktionsfilm enligt godkänt manus, med svensk berättarröst och textning.
- [x] Lägg filmen på manualsidan och visa den för nya användare, med sparat engångskvitto.
- [x] Kontrollera filmen, första inloggningen och återbesök på dator och mobil (tillfälligt nytt testkonto, uppspelning och svensk textning; 224 tester godkända).
- [x] Påminnelse om tidigare veckor som inte skickats in.
- [x] Godkänn flera inskickade veckor på en gång.
- [x] Frånvarosammanställning per år och orsak i Min rapport.
- [x] Timbudget per projekt med förbrukningsmätare (alla registrerade timmar räknas).
- [x] Projektledare per projekt med uppföljning i Projektrapport.
- [x] Kontroll i appen och kodgranskning av de fem funktionerna.

# Projektvyn
- [x] Kontrollera och ta bort testkontots administratörsroll.
- [x] Aktiva som standard, med fortsatt val av Alla och Avslutade.
- [x] Enhetliga typsnitt och fältstilar på projektvyn och i dialogen.
- [x] Tester och kontroll i webbläsaren.

# Portfölj och chefsmeny
- [x] Ny roll Projektportföljansvarig som administratören delar ut.
- [x] Portföljöversikt för administratör, linjechef och projektportföljansvarig, med filter och Excel-export.
- [x] Chefsmeny med Godkännanden och Justera tidrapport; Administration renodlas för administratörer.
- [x] Linjechefer justerar tidrapporter för de organisationer de godkänner för.
- [x] Tester, kodgranskning och kontroll i appen.
- [x] Projektportföljen omfattar alla vanliga projekt, även nya utan projekttyp; objekt/CI är undantagna.
- [x] Projektportföljen visar aktivitetstyp och kan filtreras på aktivitetstyp; sökning och Excel-export tar med samma uppgift.

# Användarimport
- [x] Excel/CSV-mall, förhandsgranskning och radvis validering.
- [x] Administratörsskyddad import med unika startlösenord och krav på byte.
- [x] Resultatfil, säkra dubbletter och felhantering.
- [x] Tester, granskning och kontroll i appen (kontoskapande simulerat; inga riktiga konton importerade).

# Revisionslogg och vikarier
- [x] Databas: vikarieuppdrag, utökad godkännanderätt och oföränderlig revisionslogg.
- [x] Sidan Vikarier under Chef, och vikarieinformation i Godkännanden.
- [x] Sidan Revisionslogg under Administration med filter.
- [x] Tester, kodgranskning och kontroll i appen (administratörsnamn vid skapad eller importerad användare är inte provat med ett riktigt konto).

# Objektregister
- [x] Koppla objekt/CI till projekt och visa kopplingen i tidregistreringens projektinformation.
- [x] Register över objekt och CI-poster, bara för administratörer, med revisionslogg.
- [x] Sidan Objekt och CI: sökning, sortering, skapa, redigera, aktivera/inaktivera.
- [x] Import från Excel/CSV med mall och förhandsgranskning.
- [x] Tester, kodgranskning och kontroll i appen.

# Chefer underhåller projekt
- [x] Linjechefer får skapa, ändra och ta bort projekt som inte är gemensamma; gemensamma är låsta till administratörer.
- [x] Projekt i chefsmenyn, gemensamma projekt synliga men låsta i listan.
- [x] Tester, kodgranskning och kontroll i appen.

# Aktiviteter per användargrupp
- [x] Gruppval på aktiviteter och skydd för nya tidsregistreringar och mallar.
- [x] Samma tillåtna aktivitetsval i tidregistrering och chefsjustering, med läsbar historik.
- [x] Tester och kontroll i appen för medarbetare och linjechef; chefsjusteringens användarval verifierat i servicetest, inte i webbläsaren.

# Organisationshierarki och organisationsval
- [x] Överordnad organisation i databasen, med chefers räckvidd nedåt i hierarkin.
- [x] Organisationssidan visar trädet och låter administratören välja överordnad organisation.
- [x] Ny SSO-användare måste välja organisation vid första inloggning (engångsval, skyddat i databasen).
- [x] Tester, kodgranskning och kontroll i appen (det egna organisationsvalet är provat med simulerat SSO-konto, inte med en riktig Microsoft-inloggning).

# Mina anställda
- [x] Val under Chef med anställda, senaste inloggning och senaste tidregistrering (godkännare når sidan från Godkännanden).
- [x] Teamtillhörighet i dator- och mobilvy samt i sökningen.
- [x] Tester, kodgranskning och kontroll i appen.
- [x] Tester och kontroll i appen för teamuppgiften.

# Teamtillhörighet
- [x] Administratörer kan skapa, ändra och ta bort team.
- [x] Team väljs per användare; linjechefer kan aldrig ha ett team och befintlig koppling tas bort när rollen tilldelas.
- [x] Obligatorisk organisationskoppling för nya team och valbar ansvarig linjechef för organisationer; äldre team utan organisation måste välja en vid nästa sparning.
- [x] Rensa chefens organisationskoppling när linjechefsrollen tas bort och visa ändringarna i revisionsloggen.
- [x] Tester, kodgranskning och kontroll i appen.
- [x] Tidigare version: tester, kodgranskning och kontroll i appen.

# Användarsökning
- [x] Sök på namn, e-post, team, organisation och roll i användarlistan.
- [x] Tester och kontroll i appen på dator och mobil.

# Aktivitetstyper för projekt
- [x] Eget register med fyrsiffrigt nummer och beskrivning, administratörsskyddat underhåll.
- [x] Val av aktivitetstyp på nya och befintliga projekt, utan ändrade projekttilldelningar.
- [x] 272 tester godkända och kodgranskning utan allvarliga fynd. Skapa, ändra, söka, projektval och skyddad borttagning provade med tillfälliga poster; dator och mobil kontrollerade. Provposterna borttagna. Övergripande lint har äldre fel utanför ändringen; ändrade filer har inga lintfel.

- [x] Aktivitetstyp obligatorisk vid skapande och uppdatering, även direkt sparande. 278 tester godkända; formulär, direkta skrivningar och borttagning kontrollerade med tillfällig testanvändare. Äldre projekt måste kategoriseras innan inaktivering; dialogen förklarar detta. Provposterna borttagna.

- [x] Dold aktivitetstyp: administratörsval vid underhåll, filtrering för chefer och serverkontroll vid skapande/byte. Riktiga rollprov med tillfällig användare godkända; befintliga kategorier bevaras. Provposter och testroll borttagna; kodgranskning utan allvarliga fynd.
- [x] Aktivitetstyp styr om projektet ingår i Projektportfölj; standard är ja, och portföljens projekt och kostnader följer samma val. Provat på dator och mobil med tillfälliga poster som tagits bort.

# Manualer
- [x] Användar- och administratörsmanualen genomgångna mot systemet; varje avsnitt öppnat i appen med tillfällig testanvändare. Filmen oförändrad.
- [ ] Väntar på besked: rapportmenyns Per kund/Per projekt/Per användare.

# Tjänstetyp och aktivitetstyp
- [x] Administratörsstyrd kopplingstabell under Konfigurationsdata.
- [x] Använd kopplingen vid objektval på projekt, med fortsatt skydd för dolda typer.
- [x] Tester, kodgranskning och kontroll i appen. Kopplingens effekt provad med simulerad koppling; inga riktiga kopplingar eller projekt ändrades.

- [ ] Koppla båda anpassade tjänsterna till 1918 och verifiera de fyra tjänstetypskopplingarna.

# Tid på objekt och CI
- [x] Alla aktiva objekt och CI valbara i tidregistreringen, styrda från registret.
- [x] Aktiviteter giltiga för objekt under Konfigurationsdata, med skydd i databasen.
- [x] Objektnummer och objektkoppling borttagna från vanliga projekt.
- [x] Tester och kontroll i appen på dator och mobil; databasreglerna provade med återställda provskrivningar.
- [ ] Väntar på administratören: välj vilka aktiviteter som ska gälla för objekt (tills dess gäller alla allmänna).

# Etapp 1: rätt siffror
- [x] Debiteringsexport, rapporter och Godkännanden läser alla tidrader, även över hämtningsgränsen.
- [x] Frånvaro räknas inte längre dubbelt vid inskick.
- [x] Medarbetare får ta bort egna timmar i utkast och återsända veckor; misslyckad borttagning visas tydligt.
- [x] Debiteringsexporten tar med alla godkända projekttimmar, märkta debiterbara eller inte.
- [x] Kontroll i appen med tillfällig testanvändare; provposterna borttagna.

# Timpriser
- [x] Kategori på användare (anställd som standard, eller konsult), sökbar i användarlistan.
- [x] Timpris för anställda och konsulter under Konfigurationsdata, bara för administratörer.
- [x] Tester och kontroll i appen.
- [x] Daterade timpriser, och belopp i debiteringsexport, projektrapport och projektportfölj (övertid med faktor).
- [x] Kostnad synlig för projektledare på egna projekt och för chefer och portföljansvariga i portföljen.

# Månadsrapport för godkännanden
- [x] Ny roll Ekonomi som administratören delar ut under Användare.
- [x] Rapport över personer vars månad ännu inte är helt godkänd; chefer ser sin organisationsdel och ekonomi ser alla.
- [x] Tester, databasbehörigheter och kontroll i appen på dator och mobil. Även personer utan registrerad tid ingår.

# Manual och film per roll
- [ ] Omarbeta uppföljningsfilmen för ledning och personal: ny värdeorienterad titel, gemensamma förbättringar och stöd i stället för individkontroll. Reviderat manus klart; ny produktion och ersättning i manualerna väntar på godkännande av manus och kostnad.
- [x] Egna manualer för chef, ekonomi, projektportfölj och administratör, bara synliga för rollen.
- [x] Användarmanualen uppdaterad.
- [ ] Rollfilmer: användaren valde att inte göra dem nu. Manus finns i .lovable/reviews/rollfilmer-manus.md; lägg färdiga filmer i manualFilms.
- [x] Film om uppföljning av linjeverksamhet och projekt: 2 minuter 27 sekunder, svensk berättarröst och textning. Finns i manualerna för administratör, chef, ekonomi och projektportfölj; uppspelning och textning provade med testanvändare på dator och mobil. Inte i välkomstvisningen. Bilder från samtliga scener granskade; uttal och tonfall återstår att provlyssna före publicering.

# Debiteringsexport med flikar
- [x] Projektets attribut (aktivitetsnummer m.m.), Summering, Helt godkända och Ej helt godkända i Excel-filen.

# Utgående e-post
- [x] Val mellan Lovables e-post och egen SMTP-server under Konfigurationsdata, med testmejl.
- [ ] Väntar på användaren: e-postdomän för Lovables e-post. När den finns: koppla in utskicket i _shared/app-email.ts och sätt LOVABLE_EMAIL_READY.
- [x] E-postnotifieringar: påminnelse varje vardag om passerade veckor med timmar som inte skickats in, samt besked när en vecka skickas tillbaka. Utskick följer valet under E-postserver.
