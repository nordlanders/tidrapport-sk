// Manual texts are served only to signed-in users, and each role manual only to that role (see
// _shared/manual-access.ts), so they must stay out of the browser bundle.
// Inline markup: <b>bold</b> and <i>emphasis</i>.
import type { ManualKind } from '../_shared/manual-access.ts';

export interface ManualBlock { type: 'p' | 'ol' | 'ul'; text?: string; icon?: string; items?: string[] }
export interface ManualItem { id: string; title: string; icon?: string; blocks: ManualBlock[] }
export interface ManualCard { title: string; icon?: string; description?: string; items?: ManualItem[]; blocks?: ManualBlock[] }

export const MANUALS: Record<ManualKind, ManualCard[]> = {
  "user": [
    {
      "title": "Kom igång",
      "icon": "Clock",
      "description": "De vanligaste sakerna du behöver veta.",
      "items": [
        {
          "id": "login",
          "title": "Logga in och ut",
          "blocks": [
            {
              "type": "p",
              "text": "Logga in med <b>Logga in med Microsoft</b> (ditt arbetskonto) eller med e-postadress och lösenord. Konton skapas av en administratör eller vid din första Microsoft-inloggning."
            },
            {
              "type": "p",
              "text": "Loggar du in med Microsoft för första gången får du välja vilken organisation du tillhör och klicka på <b>Skicka och fortsätt</b>. Valet görs en gång. En administratör bekräftar det innan organisationens projekt och din godkännare kopplas till ditt konto."
            },
            {
              "type": "p",
              "text": "Loggar du in med e-post och lösenord för första gången, eller efter att en administratör satt ett nytt lösenord, måste du välja ett eget lösenord innan du kan fortsätta."
            },
            {
              "type": "p",
              "text": "Du loggas ut efter 4 timmars inaktivitet och senast 8 timmar efter inloggningen. Markerar du <b>Kom ihåg mig</b> när du loggar in gäller inte de tidsgränserna. Använd inte det valet på en dator som du delar med andra."
            }
          ],
          "icon": "LogOut"
        },
        {
          "id": "register",
          "title": "Registrera tid på en vecka",
          "blocks": [
            {
              "type": "p",
              "text": "Gå till <b>Tidregistrering</b>. Veckotabellen visar raderna grupperade per projekt, med en kolumn per veckodag. Du kan fälla ihop och öppna projekten."
            },
            {
              "type": "ol",
              "items": [
                "Klicka på <b>Lägg till rad</b> för att skapa en ny rad.",
                "Välj <b>projekt</b>, eller ett <b>objekt eller CI</b> längre ner i samma lista. Skriv i sökfältet överst i listan för att söka på namn, kund, projektnummer, POB-nummer, objektnummer och CI-nummer. Alla aktiva objekt och CI-poster går alltid att rapportera tid på.",
                "Välj <b>aktivitet</b>. Den är obligatorisk för projekttid. På objekt och CI visas bara de aktiviteter som är giltiga för objekt.",
                "Välj <b>tidstyp</b> om projektet kräver det. En överstruken sedel visar att tidstypen inte är debiterbar.",
                "Fyll i antal timmar per dag, med komma för decimaler. Du kan registrera högst 16 timmar per dag.",
                "Klicka på <b>Spara</b>."
              ]
            },
            {
              "type": "p",
              "text": "Projektnummer visas i olika färger. Nummer för investeringar har förklaringen <b>investering</b>. På projekt med <b>POB-nummer</b> går det bara att välja debiterbara tidstyper."
            },
            {
              "type": "p",
              "text": "Veckans arbetade timmar jämförs med förväntad arbetstid, minskad med din registrerade frånvaro. Frånvaron räknas alltså inte som arbetad tid, utan visas för sig. En vanlig arbetsdag räknas som 8 timmar, dagen före en helgdag som 5 och helgdagar och klämdagar som 0. Är den arbetade tiden lägre visas den i gult."
            },
            {
              "type": "p",
              "text": "Du kan bara välja projekt som är öppna för alla, som din organisation har tillgång till eller där du är medlem. Linjechefer kan dessutom välja projekt som är avsedda för chefer. Saknar du ett projekt kontaktar du din chef eller en administratör."
            },
            {
              "type": "p",
              "text": "På mobilen visas en dag i taget. Växla mellan <b>Dag</b> och <b>Vecka</b> högst upp. Skicka in veckan från <b>Vecka</b>."
            }
          ]
        },
        {
          "id": "absence",
          "title": "Rapportera frånvaro",
          "blocks": [
            {
              "type": "p",
              "text": "Lägg till en rad och välj <b>Frånvaro</b> i projektlistan. Välj sedan orsak, till exempel semester, sjukdom, VAB eller föräldraledig, och fyll i timmar för aktuella dagar."
            },
            {
              "type": "p",
              "text": "När frånvaro är vald behövs varken aktivitet eller tidstyp. Under <b>Rapporter → Översikt</b> ser du årets frånvaro per orsak, i timmar och dagar."
            }
          ]
        },
        {
          "id": "navigate",
          "title": "Navigera mellan veckor",
          "icon": "CalendarDays",
          "blocks": [
            {
              "type": "p",
              "text": "Använd pilarna för att gå en vecka bakåt eller framåt. Klick på veckoknappen öppnar en kalender där du kan hoppa till en specifik vecka. Knappen <b>Idag</b> tar dig snabbt tillbaka till innevarande vecka."
            },
            {
              "type": "p",
              "text": "Svenska helgdagar och konfigurerade klämdagar markeras automatiskt i tabellen."
            }
          ]
        },
        {
          "id": "save",
          "title": "Spara ändringar",
          "icon": "Save",
          "blocks": [
            {
              "type": "p",
              "text": "Ändringar sparas när du klickar på <b>Spara</b>. Knappen blir markerad så fort du har osparade ändringar. På mobilen finns <b>Spara ändringar</b> även längst ned i dagsvyn."
            },
            {
              "type": "p",
              "text": "Försöker du lämna sidan med osparade ändringar får du en varning. Spara också innan du byter vecka."
            },
            {
              "type": "p",
              "text": "Du kan ändra timmar tills de är godkända, och ta bort dem i utkast och återsända veckor. I en inskickad vecka kan timmar ändras men inte tas bort – be den som godkänner att skicka tillbaka veckan. Nya timmar som du lägger till i en redan inskickad vecka måste skickas in på nytt."
            }
          ]
        },
        {
          "id": "comments",
          "title": "Kommentar per rad",
          "icon": "MessageCircle",
          "blocks": [
            {
              "type": "p",
              "text": "Klicka på pratbubblan på en rad för att läsa eller skriva en egen anteckning för den aktuella veckan. Raden måste ha ett valt projekt eller en vald frånvaroorsak. Du kan lägga till, ändra och ta bort anteckningar i utkast och återsända veckor. I inskickade och godkända veckor är alla radkommentarer låsta och kan bara läsas. Be granskaren skicka tillbaka veckan om något behöver rättas."
            },
            {
              "type": "p",
              "text": "När en anteckning finns lyser pratbubblan ljusgult."
            }
          ]
        },
        {
          "id": "reorder",
          "title": "Ordna om projekt",
          "icon": "GripVertical",
          "blocks": [
            {
              "type": "p",
              "text": "Dra i handtaget till vänster om projektnamnet i veckotabellen för att flytta hela projektet uppåt eller nedåt. Alla projektets aktiviteter följer med."
            },
            {
              "type": "ul",
              "items": [
                "Projekt visas alltid före frånvaro, och ofullständiga rader hamnar sist.",
                "Projekt som du inte har flyttat visas i bokstavsordning efter dem du har ordnat.",
                "Aktiviteter inom ett projekt och frånvaroorsaker visas alltid i bokstavsordning."
              ]
            },
            {
              "type": "p",
              "text": "Ordningen sparas per vecka i den webbläsare du använder och blir även standard för veckor du inte har ordnat själv."
            }
          ]
        },
        {
          "id": "copy",
          "title": "Återanvänd och ta bort rader",
          "icon": "Copy",
          "blocks": [
            {
              "type": "p",
              "text": "När du har sparat följer dina rader med till andra veckor, utan timmar. En administratör kan också ha valt projekt och frånvaroorsaker som visas som standardrader för alla."
            },
            {
              "type": "p",
              "text": "Ta bort en rad genom att först sätta timmarna till 0 och sedan klicka på papperskorgen och <b>Spara</b>. Du kan ångra borttagningen tills du har sparat. Raden följer då inte heller med till kommande veckor, om den inte är en standardrad."
            }
          ]
        },
        {
          "id": "submit",
          "title": "Skicka in för godkännande",
          "icon": "Send",
          "blocks": [
            {
              "type": "p",
              "text": "När veckan är klar och sparad klickar du på <b>Skicka in vecka</b> under veckotabellen. Statusen ändras till <i>Inskickad</i> och den som godkänner din tid kan granska den."
            },
            {
              "type": "ul",
              "items": [
                "Osparade ändringar måste sparas först.",
                "All projekttid måste ha en aktivitet.",
                "Minst 75 % av veckans förväntade arbetstid måste vara registrerad som arbetad tid. Registrerad frånvaro är redan avdragen, så en hel vecka med frånvaro går att skicka in. Ligger du mellan 75 och 100 % får du en fråga om du ändå vill skicka in."
              ]
            },
            {
              "type": "p",
              "text": "Tidigare veckor med timmar som inte har skickats in visas som en påminnelse överst på sidan, med en knapp till varje vecka. När e-postservern är uppsatt skickas också en påminnelse varje vardag för varje passerad vecka som fortfarande har timmar som ligger som utkast eller är återsänd."
            }
          ]
        },
        {
          "id": "returned",
          "title": "Återsända veckor",
          "icon": "Undo2",
          "blocks": [
            {
              "type": "p",
              "text": "När en vecka har skickats tillbaka visas en gul ruta överst på sidan med en knapp till veckan. Om e-postservern är uppsatt får du också ett e-postmeddelande med vecka och eventuell kommentar. Har granskaren skrivit en kommentar visas den när du öppnar veckan."
            },
            {
              "type": "p",
              "text": "Korrigera tiderna, spara och skicka in veckan på nytt. Du kan också ta bort timmar genom att ändra dem till 0."
            }
          ]
        },
        {
          "id": "status",
          "title": "Vad betyder statusarna?",
          "blocks": [
            {
              "type": "p",
              "text": "<b>Utkast</b> – timmarna är sparade men inte inskickade."
            },
            {
              "type": "p",
              "text": "<b>Inskickad</b> – väntar på godkännande. Du kan fortfarande ändra timmarna, men inte ta bort dem."
            },
            {
              "type": "p",
              "text": "<b>Godkänd</b> – timmarna är låsta. Behöver något ändras kontaktar du din chef eller en administratör."
            },
            {
              "type": "p",
              "text": "<b>Återsänd</b> – granskaren vill att du justerar något och skickar in veckan igen."
            }
          ]
        },
        {
          "id": "reports",
          "title": "Egna rapporter",
          "icon": "BarChart3",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Rapporter</b> finns <b>Min rapport</b> med din egen tid och <b>Projektrapport</b> för ett valt projekt. I projektrapporten ser du bara den tid du har rätt att se."
            },
            {
              "type": "ul",
              "items": [
                "Välj mellan <b>Översikt</b>, <b>Veckotabell</b>, <b>Dagtabell</b> och <b>Export</b>. Projektrapporten har även <b>Per aktivitet & användare</b>.",
                "Filtrera på period och status, och välj om frånvaro ska visas i Min rapport.",
                "Från början visas bara <b>Godkända</b> timmar för innevarande månad. Välj <b>Alla statusar</b> för att även se timmar som inte är godkända."
              ]
            },
            {
              "type": "p",
              "text": "Under <b>Export</b> laddar du ner urvalet till Excel eller PDF.",
              "icon": "FileSpreadsheet"
            },
            {
              "type": "p",
              "text": "Har du en särskild roll visas fler val under <b>Rapporter</b>. De beskrivs i manualen för din roll."
            }
          ]
        },
        {
          "id": "project-manager",
          "title": "Om du är projektledare",
          "icon": "FolderKanban",
          "blocks": [
            {
              "type": "p",
              "text": "Är du utsedd till projektledare för ett projekt ser du all tid på projektet under <b>Rapporter → Projektrapport</b>, även vem som har rapporterat den."
            },
            {
              "type": "ul",
              "items": [
                "<b>Timbudget:</b> alla registrerade timmar räknas. Du får en varning vid 80 % och när budgeten överskrids.",
                "<b>Kostnad:</b> timmar gånger timpris och tidstypens faktor, för den period och status du har valt."
              ]
            },
            {
              "type": "p",
              "text": "Du kan inte ändra eller godkänna andras tid som projektledare."
            }
          ]
        },
        {
          "id": "password",
          "title": "Byt eller glöm lösenord",
          "icon": "KeyRound",
          "blocks": [
            {
              "type": "p",
              "text": "Loggar du in med e-post och lösenord byter du lösenord i användarmenyn uppe till höger, under <b>Byt lösenord</b>. Lösenordet ska ha 12–72 tecken och innehålla versal, gemen, siffra och specialtecken."
            },
            {
              "type": "p",
              "text": "Loggar du bara in med Microsoft visas inte valet, eftersom lösenordet hanteras i ditt Microsoft-konto."
            },
            {
              "type": "p",
              "text": "Har du glömt lösenordet till ditt e-postkonto behöver en administratör sätta ett nytt åt dig."
            }
          ]
        },
        {
          "id": "theme",
          "title": "Ljust eller mörkt tema",
          "blocks": [
            {
              "type": "p",
              "text": "Välj <b>Tema</b> i användarmenyn uppe till höger och sedan <b>Ljust</b>, <b>Mörkt</b> eller <b>System</b>, som följer datorns inställning."
            }
          ]
        }
      ]
    },
    {
      "title": "Tips",
      "blocks": [
        {
          "type": "p",
          "text": "• Spara ofta, så slipper du tappa ändringar om du blir avbruten."
        },
        {
          "type": "p",
          "text": "• Håll muspekaren över ett projekt- eller aktivitetsnamn med prickad understrykning för att läsa beskrivningen."
        },
        {
          "type": "p",
          "text": "• Fäll ihop projekt som du inte använder just nu. Appen kommer ihåg valet."
        },
        {
          "type": "p",
          "text": "• Saknas timmar i din rapport? Kontrollera statusfiltret, som från början bara visar godkända timmar."
        },
        {
          "type": "p",
          "text": "• Har du en särskild roll, till exempel chef eller ekonomi, finns en egen manual för rollen högst upp på sidan."
        }
      ]
    }
  ],
  "manager": [
    {
      "title": "Månaden i korthet",
      "icon": "CalendarDays",
      "description": "Så arbetar du som chef, godkännare eller vikarie.",
      "blocks": [
        {
          "type": "ol",
          "items": [
            "Granska inskickade veckor under <b>Godkännanden</b>, gärna varje vecka.",
            "Skicka tillbaka det som inte stämmer, med en kommentar.",
            "Se efter i <b>Mina anställda</b> vem som inte har registrerat tid på länge.",
            "Stäm av månaden under <b>Rapporter → Månadsuppföljning</b>. När listan är tom är allt godkänt."
          ]
        },
        {
          "type": "p",
          "text": "Linjechefer har tillgång till allt i den här manualen. Godkännare kan granska veckor, se <b>Mina anställda</b> och lägga upp vikarier. Vikarier kan bara granska veckor."
        }
      ]
    },
    {
      "title": "Granska och rätta tid",
      "icon": "FileCheck",
      "items": [
        {
          "id": "manager-approvals",
          "title": "Godkänna veckor",
          "icon": "FileCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Öppna <b>Chef → Godkännanden</b>, eller <b>Godkännanden</b> i huvudmenyn om du är godkännare eller vikarie. En gul siffra visar hur många inskickade veckor som väntar."
            },
            {
              "type": "ul",
              "items": [
                "<b>Godkänn vecka</b> låser timmarna för medarbetaren.",
                "<b>Skicka tillbaka</b> återsänder veckan. Skriv gärna en kommentar om vad som behöver rättas. Granskningskommentarens text kan inte ändras i efterhand, inte heller av administratörer.",
                "Markera flera veckor och välj <b>Godkänn valda</b> för att godkänna dem samtidigt. Sökfältet hjälper dig att hitta en medarbetare.",
                "Under fliken <b>Godkända</b> kan du välja <b>Återkalla godkännande</b>, så att veckan väntar på granskning igen, eller skicka tillbaka den."
              ]
            },
            {
              "type": "p",
              "text": "Linjechefer kan också rätta timmar direkt i listan, inom sitt eget ansvarsområde. Godkännare och vikarier kan bara granska."
            },
            {
              "type": "p",
              "text": "Linjechefer godkänner för sin egen organisation och extra tilldelade organisationer, inklusive allt som ligger under dem. Godkännare ser bara de organisationer de har tilldelats. Linjechefer, godkännare och vikarier kan aldrig godkänna sin egen tid."
            }
          ]
        },
        {
          "id": "manager-adjust",
          "title": "Justera tidrapport",
          "icon": "Wrench",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Justera tidrapport</b> kan linjechefer lägga till, ändra och ta bort tid för medarbetare i sitt eget ansvarsområde."
            },
            {
              "type": "ul",
              "items": [
                "Är timmarna godkända väljer du först <b>Lås upp godkända</b>. De blir då utkast.",
                "<b>Skicka tillbaka till användaren</b> återsänder inskickad tid.",
                "Tid som du lägger till eller låser upp blir utkast. Medarbetaren behöver skicka in veckan igen innan den kan godkännas."
              ]
            },
            {
              "type": "p",
              "text": "Du kan inte justera din egen tid här, och inte heller tid för organisationer där du bara är vikarie."
            }
          ]
        }
      ]
    },
    {
      "title": "Medarbetare och vikarier",
      "icon": "Users",
      "items": [
        {
          "id": "manager-employees",
          "title": "Mina anställda",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Mina anställda</b> ser du medarbetarna i dina organisationer med <b>team</b>, <b>senaste inloggning</b> och <b>senaste tidregistrering</b>. Sök på namn, e-post, organisation eller team."
            },
            {
              "type": "p",
              "text": "Godkännare öppnar sidan med knappen <b>Mina anställda</b> på Godkännanden."
            }
          ]
        },
        {
          "id": "manager-deputies",
          "title": "Vikarier för chefer",
          "icon": "UserCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Linjechefer öppnar <b>Chef → Vikarier</b>. Godkännare klickar på <b>Hantera vikarier</b> på sidan Godkännanden."
            },
            {
              "type": "p",
              "text": "Välj vem som ska vara vikarie samt från- och tilldatum. Under perioden får vikarien granska och godkänna samma veckor som du, och du behåller din egen rätt. Du kan pausa, aktivera och ta bort uppdraget."
            },
            {
              "type": "p",
              "text": "En vikarie kan aldrig godkänna sin egen tid, lämna uppdraget vidare eller ändra andras timmar."
            }
          ]
        }
      ]
    },
    {
      "title": "Projekt och uppföljning",
      "icon": "FolderKanban",
      "description": "För linjechefer.",
      "items": [
        {
          "id": "manager-projects",
          "title": "Projekt",
          "icon": "FolderKanban",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Projekt</b> kan linjechefer skapa, ändra, inaktivera och ta bort projekt. Äldre projekt av typen <b>Gemensamt</b> underhålls bara av administratörer."
            },
            {
              "type": "ul",
              "items": [
                "<b>Aktivitetstyp</b> är obligatorisk när du skapar eller ändrar ett projekt. Dolda aktivitetstyper kan bara väljas av administratörer. Administratören väljer i aktivitetstypregistret om projekt med typen ska ingå i Projektportfölj.",
                "<b>Medlemmar</b>, <b>organisationer</b> och <b>projektledare</b> kan du bara ändra på projekt som du själv har skapat eller är projektledare för. På övriga projekt gör en administratör det.",
                "Projekt som har tidrapporter kan inte tas bort. Du får i stället frågan om du vill inaktivera projektet."
              ]
            }
          ]
        },
        {
          "id": "manager-monthly-approval",
          "title": "Månadsuppföljning",
          "icon": "CalendarDays",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Rapporter → Månadsuppföljning</b> ser du personer i dina organisationer vars månad ännu inte är helt godkänd. Du själv visas inte."
            },
            {
              "type": "p",
              "text": "Välj månad och organisation, eller sök på namn eller e-post. Även den som inte har registrerat någon tid visas. En vecka är godkänd först när alla dess tidrader är godkända. En vecka över ett månadsskifte räknas i sin helhet, och framtida veckor räknas inte."
            }
          ]
        },
        {
          "id": "manager-portfolio",
          "title": "Projektportfölj",
          "icon": "Briefcase",
          "blocks": [
            {
              "type": "p",
              "text": "Du kan också öppna <b>Rapporter → Projektportfölj</b>. Den beskrivs i manualen <b>Projektportfölj</b> högst upp på sidan."
            }
          ]
        }
      ]
    }
  ],
  "economy": [
    {
      "title": "Stäm av månaden",
      "icon": "Banknote",
      "description": "Rollen Ekonomi ser vilka tidrapporter som saknas i samtliga organisationer.",
      "blocks": [
        {
          "type": "ol",
          "items": [
            "Öppna <b>Rapporter → Månadsuppföljning</b>.",
            "Välj månad. Innevarande månad visas från början.",
            "Se vilka veckor som väntar och kontakta den ansvariga chefen, eller medarbetaren om veckan inte är inskickad.",
            "Månaden är klar när sidan visar <i>Inga ej godkända rapporter</i>. Kontrollera innevarande månad igen när den är slut, eftersom framtida veckor inte räknas."
          ]
        }
      ]
    },
    {
      "title": "Månadsuppföljning",
      "icon": "FileCheck",
      "items": [
        {
          "id": "economy-filter",
          "title": "Hitta rätt personer",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Välj <b>organisation</b>, eller sök på namn eller e-post under <b>Sök person</b>. Listan visar bara personer med minst en vecka som inte är helt godkänd. Siffrorna överst följer ditt urval."
            },
            {
              "type": "p",
              "text": "Även personer som inte har registrerat någon tid alls visas."
            }
          ]
        },
        {
          "id": "economy-figures",
          "title": "Siffrorna överst",
          "icon": "BarChart3",
          "blocks": [
            {
              "type": "ul",
              "items": [
                "<b>Personer i urvalet</b> har minst en vecka kvar.",
                "<b>Väntar på godkännande</b> är veckor som chefen behöver granska.",
                "<b>Ej inskickade veckor</b> är utkast och veckor utan tid. Där är det medarbetaren som behöver göra något.",
                "<b>Återsända veckor</b> behöver rättas och skickas in igen."
              ]
            }
          ]
        },
        {
          "id": "economy-status",
          "title": "Veckornas status",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "ul",
              "items": [
                "<b>Inskickad</b> – väntar på godkännande.",
                "<b>Utkast</b> – sparad men inte inskickad.",
                "<b>Återsänd</b> – medarbetaren behöver rätta veckan.",
                "<b>Ingen tid</b> – inget är registrerat under veckan.",
                "<b>Blandade statusar</b> – en del av veckan är till exempel godkänd och en del inskickad."
              ]
            }
          ]
        },
        {
          "id": "economy-weeks",
          "title": "Veckor över ett månadsskifte",
          "icon": "CalendarDays",
          "blocks": [
            {
              "type": "p",
              "text": "En vecka räknas som godkänd först när alla dess tidrader är godkända. Går den över ett månadsskifte räknas hela veckan i båda månaderna. Framtida veckor räknas inte."
            }
          ]
        }
      ]
    },
    {
      "title": "Vad rollen inte omfattar",
      "icon": "KeyRound",
      "blocks": [
        {
          "type": "p",
          "text": "Du kan läsa uppföljningen men inte ändra eller godkänna andras tid. Det gör cheferna."
        },
        {
          "type": "p",
          "text": "<b>Debiteringsexport</b> och <b>Timpriser</b> kan bara öppnas av administratörer. Be en administratör skapa månadens fil när allt är godkänt."
        }
      ]
    }
  ],
  "portfolio": [
    {
      "title": "Följ upp projekten",
      "icon": "Briefcase",
      "description": "Timbudget, nedlagd tid och kostnad för projekten.",
      "blocks": [
        {
          "type": "ol",
          "items": [
            "Öppna <b>Rapporter → Projektportfölj</b>. Aktiva projekt visas från början.",
            "Använd filtret <b>Aktivitetstyp</b> för att välja vilka projekt som ska visas. Kolumnen visar aktivitetstypens nummer och beskrivning, och sökningen hittar även den.",
            "Välj <b>Nära taket</b> eller <b>Budget överskriden</b> under <b>Budgetstatus</b> för att hitta projekten som behöver följas upp.",
            "Kontakta projektledaren, som ser tiden i detalj i Projektrapporten.",
            "Välj <b>Exportera till Excel</b> för att ta med urvalet till ett möte."
          ]
        }
      ]
    },
    {
      "title": "Så läser du portföljen",
      "icon": "BarChart3",
      "items": [
        {
          "id": "portfolio-figures",
          "title": "Siffrorna överst",
          "icon": "BarChart3",
          "blocks": [
            {
              "type": "p",
              "text": "Siffrorna följer dina filter: antal projekt, total timbudget, nedlagd tid med kostnad och antal projekt som har överskridit budgeten."
            }
          ]
        },
        {
          "id": "portfolio-budget",
          "title": "Timbudget och förbrukning",
          "icon": "Clock",
          "blocks": [
            {
              "type": "p",
              "text": "All registrerad tid sedan projektstart räknas, även tid som inte är godkänd. Kolumnen <b>Denna månad</b> visar månadens del."
            },
            {
              "type": "ul",
              "items": [
                "<b>Inom budget</b> – under 80 % av timbudgeten.",
                "<b>Nära taket</b> – från 80 %.",
                "<b>Budget överskriden</b> – mer tid än budgeten.",
                "<b>Saknar timbudget</b> – ingen budget är angiven på projektet."
              ]
            }
          ]
        },
        {
          "id": "portfolio-cost",
          "title": "Kostnad",
          "icon": "Banknote",
          "blocks": [
            {
              "type": "p",
              "text": "Kostnaden är timmar gånger timpris och tidstypens faktor. Priset beror på om personen är anställd eller konsult. Timmar utan timpris räknas inte in, men antalet visas."
            }
          ]
        },
        {
          "id": "portfolio-filter",
          "title": "Sök och filtrera",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Sök på projektnamn, kund, nummer eller projektledare, och filtrera på status, kostnadstyp, budgetstatus och projektledare."
            }
          ]
        },
        {
          "id": "portfolio-export",
          "title": "Exportera till Excel",
          "icon": "FileSpreadsheet",
          "blocks": [
            {
              "type": "p",
              "text": "Filen innehåller de projekt som visas med dina filter."
            }
          ]
        }
      ]
    },
    {
      "title": "Bra att veta",
      "blocks": [
        {
          "type": "p",
          "text": "• Portföljen visar bara summor per projekt, aldrig enskilda personers tid eller frånvaro."
        },
        {
          "type": "p",
          "text": "• Bara projekt av typen Utvecklingsprojekt ingår. Projekttyp kan inte längre väljas, så nya projekt kommer inte med."
        },
        {
          "type": "p",
          "text": "• Saknar ett projekt timbudget eller projektledare? En administratör eller linjechef lägger in det på projektet."
        }
      ]
    }
  ],
  "admin": [
    {
      "title": "Vanliga uppgifter",
      "icon": "Clock",
      "description": "Det du oftast gör som administratör.",
      "blocks": [
        {
          "type": "ul",
          "items": [
            "<b>Ny medarbetare:</b> bekräfta organisationen eller skapa kontot under <b>Administration → Användare</b>, och välj roll, team och kategori.",
            "<b>Nytt projekt:</b> skapa det under <b>Administration → Projekt</b> med aktivitetstyp, och välj vilka som får rapportera tid.",
            "<b>Månadsslut:</b> se i <b>Rapporter → Månadsuppföljning</b> att allt är godkänt och skapa sedan filen under <b>Administration → Debiteringsexport</b>.",
            "<b>Nytt timpris:</b> lägg till ett pris med nytt startdatum under <b>Konfigurationsdata → Timpriser</b>."
          ]
        }
      ]
    },
    {
      "title": "Administration",
      "icon": "Users",
      "description": "Användare, projekt, debitering och loggar.",
      "items": [
        {
          "id": "users",
          "title": "Användare",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Lista över alla användare med organisation, team, roller och senaste inloggning. Sök på <b>namn</b>, <b>e-post</b>, <b>team</b>, <b>organisation</b>, <b>roll</b> eller <b>kategori</b>, eller skriv <i>väntar</i> för att hitta organisationsval som ska bekräftas."
            },
            {
              "type": "ul",
              "items": [
                "<b>Skapa användare</b> med ett temporärt lösenord som måste bytas vid första inloggningen.",
                "<b>Importera användare</b> från Excel eller CSV, högst 100 åt gången. Ladda ner mallen, kontrollera raderna och bekräfta. Ladda också ner resultatfilen med startlösenorden innan du stänger – de går inte att hämta igen. Inga mejl skickas, och befintliga användare ändras aldrig.",
                "Ge eller ta bort rollerna <b>Admin</b>, <b>Linjechef</b>, <b>Godkännare</b>, <b>Projektportföljansvarig</b> och <b>Ekonomi</b>. En användare kan ha flera roller och får då manualerna för alla sina roller.",
                "Välj <b>organisation</b> och <b>team</b>. Linjechefer kan inte ha ett team.",
                "Välj <b>kategori</b>: anställd eller konsult. Alla är anställda tills du väljer något annat. Kategorin avgör vilket timpris som gäller.",
                "Välj <b>Godkänner för organisationer</b> för linjechefer och godkännare. En linjechefs egen organisation ingår alltid.",
                "<b>Bekräfta organisation</b> för nya Microsoft-användare med texten <i>Väntar på bekräftelse</i>.",
                "<b>Sätt lösenord</b> för konton som bara använder e-postinloggning. Det går inte för den som loggar in eller har loggat in med SSO, till exempel Microsoft."
              ]
            },
            {
              "type": "p",
              "text": "Nya konton är medarbetare tills en administratör ger dem en annan roll. Vid import kan även rollerna Linjechef och Godkännare anges i filen, men aldrig Admin."
            }
          ]
        },
        {
          "id": "billing-export",
          "title": "Debiteringsexport",
          "icon": "FileSpreadsheet",
          "blocks": [
            {
              "type": "p",
              "text": "Välj år och månad och skapa en Excel-fil med fyra flikar. Alla filer sparas i listan och kan laddas ner igen eller tas bort. En sparad fil ändras inte om timmar justeras senare. Äldre filer är i CSV-format."
            },
            {
              "type": "ul",
              "items": [
                "<b>Debiteringsunderlag:</b> godkända projekttimmar per projekt, aktivitet och tidstyp, med aktivitetsnummer och projektets övriga uppgifter. Kolumnen <b>Debiterbar</b> visar vad som ska debiteras. Timmar utan timpris får inget belopp.",
                "<b>Summering:</b> all inrapporterad tid per projekt, uppdelad på godkänd, inskickad, återsänd och utkast. Frånvaro har en egen rad.",
                "<b>Helt godkända:</b> användare som har rapporterat in alla veckor och fått dem godkända.",
                "<b>Ej helt godkända:</b> användare med veckor kvar, vilka veckor det gäller och deras status."
              ]
            },
            {
              "type": "p",
              "text": "Alla projekt kommer med, även de som saknar kund eller projektnummer. En vecka är godkänd först när alla dess tidrader är godkända. En vecka över ett månadsskifte räknas i sin helhet, och framtida veckor räknas inte."
            }
          ]
        },
        {
          "id": "history",
          "title": "Historik",
          "icon": "History",
          "blocks": [
            {
              "type": "p",
              "text": "Visar ändringar av tidposter: vem som skapade, ändrade eller tog bort en post och när. Filtrera på användare och händelse. De 500 senaste händelserna i urvalet visas."
            }
          ]
        },
        {
          "id": "projects",
          "title": "Projekt",
          "icon": "FolderKanban",
          "blocks": [
            {
              "type": "p",
              "text": "Skapa, ändra, inaktivera eller ta bort projekt. Aktiva projekt visas från början. Sök på namn, kund, nummer eller skapare, och filtrera på projekttyp, status och organisation."
            },
            {
              "type": "ul",
              "items": [
                "<b>Aktivitetstyp</b> är obligatorisk. Äldre projekt som saknar aktivitetstyp måste få en innan de kan ändras eller inaktiveras. Dolda aktivitetstyper kan bara väljas av administratörer. I aktivitetstypregistret väljer du om projekt med typen ska ingå i Projektportfölj.",
                "<b>Projekttyp</b> väljs inte längre på projekt. Projekt som redan har en typ behåller den och dess regler: <i>Gemensamt</i> underhålls bara av administratörer och <i>Chef</i> kan alltid väljas av linjechefer. Nya projekt får ingen projekttyp.",
                "<b>Objekt och CI</b> läggs inte upp som projekt. De underhålls under <b>Konfigurationsdata → Objekt och CI</b> och visas inte i projektlistan. Projekt har därför inget objektnummer.",
                "<b>OPEX eller CAPEX:</b> fem siffror, OPEX börjar på 1 och CAPEX på 9. Ett projekt kan bara ha ett av dem. I tidregistreringen visas båda som projektnummer, och CAPEX med förklaringen investering.",
                "<b>POB-nummer:</b> minst sju siffror, för projekt som ska debiteras. Då kan bara debiterbara tidstyper väljas.",
                "<b>Åtkomst:</b> öppna projektet för alla användare, eller välj organisationer och medlemmar som får rapportera tid.",
                "<b>Aktiviteter och tidstyp:</b> <i>Endast egna aktiviteter</i> visar bara aktiviteter som är kopplade till projektet. Stänger du av <i>Kräv val av tidstyp</i> sparas all tid som normaltid.",
                "<b>Visa som standardrad för alla</b> lägger projektet som en rad i tidregistreringen varje vecka.",
                "<b>Timbudget och projektledare:</b> alla registrerade timmar räknas, med varning vid 80 % och när budgeten överskrids. Projektledare kan läsa all tid på projektet.",
                "<b>Avslutsdatum:</b> med ett framtida datum är projektet aktivt fram till datumet och avslutas automatiskt när det infaller."
              ]
            },
            {
              "type": "p",
              "text": "Linjechefer kan underhålla alla projekt utom av typen Gemensamt, men medlemmar, organisationer och projektledare bara på projekt de har skapat eller leder. Skapandedatum och skapare sätts automatiskt."
            },
            {
              "type": "p",
              "text": "Ett projekt med tidrapporter kan inte tas bort. Systemet erbjuder då att inaktivera det."
            }
          ]
        },
        {
          "id": "audit-log",
          "title": "Revisionslogg",
          "icon": "ScrollText",
          "blocks": [
            {
              "type": "p",
              "text": "Visar vem som har ändrat användare, roller, vikarier, projekt och konfigurationsdata, med tidigare och nytt värde. Filtrera på datum och typ, och sök på person eller objekt. Loggen kan inte ändras eller rensas och är bara synlig för administratörer."
            },
            {
              "type": "p",
              "text": "Ändringar av registrerad tid visas i stället under <i>Historik</i>."
            }
          ]
        }
      ]
    },
    {
      "title": "Konfigurationsdata",
      "icon": "ListChecks",
      "description": "Register som styr vilka val som finns i systemet. Menyn visas bara för administratörer.",
      "items": [
        {
          "id": "activities",
          "title": "Aktiviteter",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Aktiviteter väljs i tidregistreringen och beskriver vad man har arbetat med. De gäller alla projekt och alla användare om du inte begränsar dem."
            },
            {
              "type": "ul",
              "items": [
                "<b>Användargrupp:</b> alla, medarbetare eller chefer. Med chefer menas linjechefer. Administratörer kan välja alla aktiviteter.",
                "<b>Lås till specifika projekt:</b> aktiviteten visas bara på de projekt du väljer.",
                "<b>Aktiv:</b> stäng av aktiviteter som inte längre ska kunna väljas. Tidigare registreringar finns kvar."
              ]
            }
          ]
        },
        {
          "id": "activity-types",
          "title": "Aktivitetstyper",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Aktivitetstyper kategoriserar projekt, till exempel <i>1160 – Overhead kostnader</i>. De är inte samma sak som aktiviteterna i tidregistreringen."
            },
            {
              "type": "ul",
              "items": [
                "Ange ett unikt nummer med fyra siffror och en beskrivning. Inledande nollor behålls.",
                "Markera <b>Dold</b> om bara administratörer ska kunna välja aktivitetstypen på projekt. Projekt som redan har den påverkas inte.",
                "Markera <b>Visa i Projektportfölj</b> om projekt med aktivitetstypen ska ingå i portföljen. Valet påverkar inte tidrapportering eller projektåtkomst. Äldre projekt utan aktivitetstyp ingår som tidigare.",
                "En aktivitetstyp som används på ett projekt kan inte tas bort."
              ]
            }
          ]
        },
        {
          "id": "service-type-mappings",
          "title": "Tjänstetypskopplingar",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Välj vilken aktivitetstyp varje <b>tjänstetyp</b> ska ha. Alla objekt och CI-poster med tjänstetypen får aktivitetstypen, och den visas när man håller muspekaren över objektet i tidregistreringen."
            },
            {
              "type": "p",
              "text": "Utan koppling saknar objekten aktivitetstyp, men det går ändå att rapportera tid på dem."
            }
          ]
        },
        {
          "id": "absence",
          "title": "Frånvaro",
          "icon": "CalendarOff",
          "blocks": [
            {
              "type": "p",
              "text": "Hantera frånvaroorsaker, till exempel semester, sjukdom, VAB och föräldraledig. De visas när användaren väljer <i>Frånvaro</i> i tidregistreringen."
            },
            {
              "type": "p",
              "text": "Med <b>Visa som standardrad för alla</b> läggs orsaken som en rad i tidregistreringen varje vecka."
            }
          ]
        },
        {
          "id": "customers",
          "title": "Kunder",
          "icon": "Building2",
          "blocks": [
            {
              "type": "p",
              "text": "Hantera kunder med kontaktuppgifter och anteckningar. Kunden väljs på projektet och visas i tidregistrering, rapporter och debiteringsexport."
            }
          ]
        },
        {
          "id": "bridge-days",
          "title": "Klämdagar",
          "icon": "CalendarX",
          "blocks": [
            {
              "type": "p",
              "text": "Lägg till klämdagar med datum och namn. De visas som lediga dagar i tidregistreringen, med 0 förväntade timmar. Svenska helgdagar finns redan och behöver inte läggas till."
            }
          ]
        },
        {
          "id": "admin-help",
          "title": "Manual (admin)",
          "icon": "ScrollText",
          "blocks": [
            {
              "type": "p",
              "text": "Öppnar den här manualen. Den kan bara läsas av administratörer. Du når även manualerna för användare, chefer, ekonomi och projektportfölj högst upp på sidan."
            }
          ]
        },
        {
          "id": "objects",
          "title": "Objekt och CI",
          "icon": "Server",
          "blocks": [
            {
              "type": "p",
              "text": "Underhåll registret över objekt och CI-poster. Systemnamn är obligatoriskt, liksom minst ett av CI-nummer och objektnummer. Objektnumret har sju siffror. Tjänstetyperna Anpassad drift och Anpassad förvaltning kräver en kund."
            },
            {
              "type": "ul",
              "items": [
                "Sök och sortera i listan, och lägg till eller ändra poster.",
                "Importera från Excel eller CSV med hjälp av mallen. Befintliga objekt ändras aldrig av importen.",
                "Objekt tas inte bort, utan inaktiveras. Då går det inte att välja dem för ny tid, men tidigare tid finns kvar."
              ]
            },
            {
              "type": "p",
              "text": "Alla aktiva poster kan väljas i tidregistreringen av alla användare, utan att något projekt behöver skapas. Namn, nummer, kund och status hämtas härifrån. Aktivitetstypen hämtas från <b>Tjänstetypskopplingar</b>."
            }
          ]
        },
        {
          "id": "object-activities",
          "title": "Aktiviteter giltiga för objekt",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Välj vilka aktiviteter som ska kunna användas när någon rapporterar tid på ett objekt eller en CI-post. Valet gäller alla objekt och CI-poster, och aktivitetens användargrupp gäller fortfarande. Är ingen aktivitet vald går det att använda alla aktiviteter som inte är låsta till specifika projekt."
            }
          ]
        },
        {
          "id": "organizations",
          "title": "Organisationer",
          "icon": "Building2",
          "blocks": [
            {
              "type": "p",
              "text": "Hantera organisationsträdet. Varje organisation kan ha en <b>överordnad organisation</b> och en <b>ansvarig chef</b>, som måste ha rollen linjechef."
            },
            {
              "type": "p",
              "text": "Linjechefer når alla organisationer under sin egen. Uppgiften om ansvarig chef är information och ändrar inga behörigheter – de styrs av rollen och organisationen under <i>Användare</i>."
            },
            {
              "type": "p",
              "text": "Tar du bort en organisation mister dess användare kopplingen, och underliggande organisationer flyttas till högsta nivån. Flytta eller ta bort kopplade team först."
            }
          ]
        },
        {
          "id": "teams",
          "title": "Team",
          "icon": "UsersRound",
          "blocks": [
            {
              "type": "p",
              "text": "Skapa, ändra och ta bort team. Varje team tillhör en organisation."
            },
            {
              "type": "p",
              "text": "Vilka som ingår väljer du under <i>Administration → Användare</i>. Linjechefer tillhör aldrig ett team, så när någon får den rollen tas teamet bort automatiskt. Team påverkar inga behörigheter."
            }
          ]
        },
        {
          "id": "time-types",
          "title": "Tidstyper",
          "icon": "Timer",
          "blocks": [
            {
              "type": "p",
              "text": "Hantera tidstyper som normaltid och övertid. Ange namn, faktor, sorteringsordning och om tiden är <b>debiterbar</b>."
            },
            {
              "type": "p",
              "text": "Debiterbara tidstyper är de enda som kan väljas på projekt med POB-nummer. I debiteringsexporten är de märkta med Ja i kolumnen <b>Debiterbar</b>. Bara aktiva tidstyper visas i tidregistreringen."
            }
          ]
        },
        {
          "id": "email-settings",
          "title": "E-postserver",
          "icon": "Mail",
          "blocks": [
            {
              "type": "p",
              "text": "Välj om appens mejl ska skickas med <b>Lovables e-post</b> eller en <b>egen mailserver</b>. Lovables e-post är standard och kräver en egen e-postdomän. Egen mailserver passar när ni kör en egen installation."
            },
            {
              "type": "p",
              "text": "För en egen mailserver anger du avsändare, server, kryptering och port. Kräver servern inloggning anger du även användarnamn och lösenord. Lösenordet sparas krypterat och kan inte visas igen. Byter du server, port eller användarnamn måste du ange det på nytt. Port 25 går inte att nå när appen körs hos Lovable. Använd port 465 eller 587 där."
            },
            {
              "type": "p",
              "text": "Spara och välj sedan <b>Skicka testmejl</b>. Mejlet går till din egen e-postadress. När e-postservern är uppsatt skickar appen varje vardag påminnelser om passerade veckor med timmar som inte skickats in, och besked när en granskare skickar tillbaka en vecka. Mejl om inloggning och kontobekräftelse skickas av inloggningstjänsten och påverkas inte av valet."
            }
          ]
        },
        {
          "id": "hourly-rates",
          "title": "Timpriser",
          "icon": "Banknote",
          "blocks": [
            {
              "type": "p",
              "text": "Ange timpris i kronor för <b>anställda</b> och <b>konsulter</b>. Vilken kategori en person tillhör väljer du under <b>Användare</b>. Bara administratörer ser prislistan."
            },
            {
              "type": "p",
              "text": "Varje pris gäller från ett datum tills ett nyare pris tar över. Lägg därför till ett nytt pris vid en prisändring. Ändrar du ett befintligt pris räknas även tidigare timmar om. Det gör de också om du byter kategori på en person."
            },
            {
              "type": "p",
              "text": "Beloppet är timmar gånger timpris gånger tidstypens faktor. Det visas i <b>debiteringsexporten</b>, <b>projektrapporten</b> och <b>projektportföljen</b>. Sparade debiteringsfiler ändras aldrig."
            }
          ]
        }
      ]
    },
    {
      "title": "Chefs- och rapportfunktioner",
      "icon": "FileCheck",
      "description": "Du har även tillgång till chefernas, ekonomins och portföljens funktioner. Här står det som skiljer sig för administratörer.",
      "items": [
        {
          "id": "admin-approvals",
          "title": "Godkännanden",
          "icon": "FileCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Du ser alla medarbetares veckor och kan rätta timmar direkt i listan."
            },
            {
              "type": "p",
              "text": "Även din egen vecka visas, och systemet hindrar inte att du godkänner den. Låt någon annan godkänna din tid."
            }
          ]
        },
        {
          "id": "admin-adjust",
          "title": "Justera tidrapport",
          "icon": "Wrench",
          "blocks": [
            {
              "type": "p",
              "text": "Du kan lägga till, ändra och ta bort tid för alla användare. Godkänd tid låser du först upp med <b>Lås upp godkända</b>."
            },
            {
              "type": "p",
              "text": "Tid som läggs till eller låses upp blir utkast och måste skickas in av användaren. Ny tid får normaltid; tidstypen kan inte väljas här. Alla ändringar visas under <i>Administration → Historik</i>."
            }
          ]
        },
        {
          "id": "admin-deputies",
          "title": "Mina anställda och vikarier",
          "icon": "UserCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Du ser alla användare i <b>Mina anställda</b> och kan lägga upp, pausa och ta bort vikarier för alla linjechefer och godkännare."
            }
          ]
        },
        {
          "id": "admin-reports",
          "title": "Rapporter",
          "icon": "BarChart3",
          "blocks": [
            {
              "type": "p",
              "text": "I <b>Min rapport</b> kan du välja vilken användare som visas. I <b>Projektrapport</b> ser du all tid, timbudget och kostnad för alla projekt."
            },
            {
              "type": "p",
              "text": "<b>Månadsuppföljning</b> och <b>Projektportfölj</b> visar samtliga organisationer och vanliga projekt."
            }
          ]
        }
      ]
    },
    {
      "title": "Bra att veta",
      "blocks": [
        {
          "type": "p",
          "text": "• Menyerna <i>Administration</i> och <i>Konfigurationsdata</i> visas bara för administratörer. Linjechefer hittar <i>Projekt</i> under <i>Chef</i>."
        },
        {
          "type": "p",
          "text": "• Godkännare når <i>Godkännanden</i> i huvudmenyn och därifrån <i>Mina anställda</i> och <i>Hantera vikarier</i>. Vikarier når bara <i>Godkännanden</i>."
        },
        {
          "type": "p",
          "text": "• Nya Microsoft-användare väljer själva organisation vid första inloggningen, men valet ger ingen åtkomst förrän du har bekräftat det under <i>Användare</i>."
        },
        {
          "type": "p",
          "text": "• Introduktionsfilmen visas en gång för nya användare och finns sedan kvar under <i>Manual</i>."
        },
        {
          "type": "p",
          "text": "• Skapa aktivitetstyper innan ni lägger upp projekt. Utan aktivitetstyp kan projekt inte sparas."
        },
        {
          "type": "p",
          "text": "• Varje roll har en egen manual. Den visas bara för den som har rollen."
        }
      ]
    }
  ]
};
