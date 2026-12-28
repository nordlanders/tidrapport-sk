// Manual texts are served only to signed-in users (the admin manual only to administrators),
// so they must stay out of the browser bundle. Inline markup: <b>bold</b> and <i>emphasis</i>.
export interface ManualBlock { type: 'p' | 'ol' | 'ul'; text?: string; icon?: string; items?: string[] }
export interface ManualItem { id: string; title: string; icon?: string; blocks: ManualBlock[] }
export interface ManualCard { title: string; icon?: string; description?: string; items?: ManualItem[]; blocks?: ManualBlock[] }

export const MANUALS: Record<'user' | 'admin', ManualCard[]> = {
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
              "text": "Logga in med <b>Logga in med Microsoft</b> (ditt arbetskonto) eller med e-postadress och lösenord på inloggningssidan. Lösenord behöver vara minst 12 tecken."
            },
            {
              "type": "p",
              "text": "Loggar du in med Microsoft för första gången får du välja vilken organisation du tillhör och klicka på <b>Skicka och fortsätt</b>. En administratör bekräftar valet innan organisationens projekt och din godkännare kopplas till ditt konto."
            },
            {
              "type": "p",
              "text": "Om du loggar in med e-post och lösenord för första gången (eller efter att en administratör återställt lösenordet) behöver du välja ett nytt lösenord."
            },
            {
              "type": "p",
              "text": "Du loggas ut automatiskt efter 30 minuters inaktivitet, eller efter 8 timmar.",
              "icon": "LogOut"
            }
          ]
        },
        {
          "id": "register",
          "title": "Registrera tid på en vecka",
          "blocks": [
            {
              "type": "p",
              "text": "Gå till <b>Tidregistrering</b>. Veckotabellen visar en rad per projekt/aktivitet med en kolumn per veckodag."
            },
            {
              "type": "ol",
              "items": [
                "Klicka på <b>Lägg till rad</b> för att skapa en ny rad.",
                "Välj <b>projekt</b> och eventuell <b>aktivitet</b>.",
                "Välj <b>tidstyp</b> (t.ex. normaltid eller övertid) om det behövs.",
                "Fyll i antal timmar för respektive dag. Decimaler skrivs med komma."
              ]
            },
            {
              "type": "p",
              "text": "Veckans totala timmar visas i kortets rubrik och jämförs mot förväntad arbetstid. Är summan lägre markeras den i gult. På debiterade projekt med <b>POB-nummer</b> går det bara att välja debiterbara tidstyper."
            },
            {
              "type": "p",
              "text": "På mobilen visas en dag i taget som standard så det är lättare att fylla i timmar. Du kan när som helst växla till hela veckotabellen."
            }
          ]
        },
        {
          "id": "absence",
          "title": "Rapportera frånvaro",
          "blocks": [
            {
              "type": "p",
              "text": "Välj projektet <b>Frånvaro</b> på en rad. Välj sedan orsak (t.ex. semester, sjuk, VAB, föräldraledig) och fyll i timmar för aktuella dagar."
            },
            {
              "type": "p",
              "text": "När frånvaro är vald behövs ingen tidstyp. Under <b>Rapporter</b> ser du en sammanställning av årets frånvaro per orsak."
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
              "text": "Ändringar sparas när du klickar på <b>Spara</b>. Knappen blir markerad så fort du har osparade ändringar."
            },
            {
              "type": "p",
              "text": "Om du försöker byta vecka eller lämna sidan med osparade ändringar varnas du så du inte tappar arbete."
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
              "text": "Längst till höger på varje rad finns en pratbubbla. Klicka på den för att lägga till en kommentar som sparas på raden för den aktuella veckan – t.ex. en notering till granskaren eller en påminnelse till dig själv."
            },
            {
              "type": "p",
              "text": "När en kommentar finns lyser pratbubblan ljusgult så att du tydligt ser vilka rader som har en notering."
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
              "text": "Använd handtaget längst till vänster för att dra ett helt projekt uppåt eller nedåt. Aktivitetsraderna följer med projektet. Ordningen sparas per vecka och används även som standard på kommande veckor som du inte sorterat manuellt."
            },
            {
              "type": "p",
              "text": "Sorteringen bestäms i tre steg:"
            },
            {
              "type": "ol",
              "items": [
                "<b>Gruppering (alltid först):</b> projektrader visas före frånvarorader, och ofullständiga rader (utan valt projekt eller frånvaroorsak) hamnar alltid sist.",
                "<b>Din egen ordning:</b> inom varje grupp gäller den ordning du satt med drag och släpp. Ordningen är knuten till radens innehåll (projekt, aktivitet, tidstyp eller frånvaroorsak), så den ligger kvar även efter att veckan sparats och laddats om.",
                "<b>Automatisk ordning:</b> rader du inte dragit sorteras alfabetiskt på projekt-/frånvaronamn, därefter aktivitet och slutligen tidstyp."
              ]
            },
            {
              "type": "p",
              "text": "Nya rader läggs sist i sin grupp tills du själv drar dem på plats."
            }
          ]
        },
        {
          "id": "copy",
          "title": "Återanvänd sparade rader",
          "icon": "Copy",
          "blocks": [
            {
              "type": "p",
              "text": "När du har sparat följer dina rader med automatiskt till kommande veckor, utan timmar. Projekt, aktiviteter och tidstyper återanvänds – du fyller själv i timmar för innevarande vecka."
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
              "text": "När veckan är klar klickar du på <b>Skicka in vecka</b>. Statusen ändras till <i>Inskickad</i> och en godkännare granskar."
            },
            {
              "type": "p",
              "text": "Spara alltid eventuella ändringar innan du skickar in – annars är knappen blockerad. Tidigare veckor som ännu inte skickats in visas som en påminnelse överst på sidan."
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
              "text": "Om en godkännare återsänder en vecka visas en gul varningsruta överst på sidan med snabblänkar till veckorna som behöver åtgärdas. I veckan visas också granskarens kommentar."
            },
            {
              "type": "p",
              "text": "Korrigera tiderna, spara och skicka in veckan på nytt."
            }
          ]
        },
        {
          "id": "status",
          "title": "Vad betyder statusarna?",
          "blocks": [
            {
              "type": "p",
              "text": "<b>Utkast</b> – du arbetar fortfarande med veckan."
            },
            {
              "type": "p",
              "text": "<b>Inskickad</b> – väntar på godkännande."
            },
            {
              "type": "p",
              "text": "<b>Godkänd</b> – tiden är klar och låst för redigering."
            },
            {
              "type": "p",
              "text": "<b>Återsänd</b> – granskaren vill att du justerar något innan godkännande."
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
              "text": "Under <b>Rapporter</b> kan du se din egen registrerade tid i vecko- och dagvy och filtrera på datumintervall."
            },
            {
              "type": "p",
              "text": "Du kan även exportera data till Excel.",
              "icon": "FileSpreadsheet"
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
              "text": "Du kan när som helst byta lösenord via användarmenyn uppe till höger (välj <i>Byt lösenord</i>). Loggar du in med Microsoft hanterar du ditt lösenord via ditt Microsoft-konto."
            },
            {
              "type": "p",
              "text": "Har du glömt ditt lösenord behöver en administratör återställa det åt dig."
            }
          ]
        }
      ]
    },
    {
      "title": "För chefer, godkännare och projektledare",
      "icon": "Users",
      "description": "Funktioner som visas utifrån din roll i systemet.",
      "items": [
        {
          "id": "manager-approvals",
          "title": "Godkänna veckor",
          "icon": "FileCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Öppna <b>Chef → Godkännanden</b> (eller <b>Godkännanden</b> i huvudmenyn om du är godkännare eller vikarie). En gul siffra visar direkt hur många inskickade veckor som väntar."
            },
            {
              "type": "p",
              "text": "Du kan godkänna en vecka i taget, markera flera och <b>godkänna flera veckor samtidigt</b>, eller <b>återsända</b> en vecka med kommentar."
            },
            {
              "type": "p",
              "text": "Linjechefer godkänner för sin egen organisation – inklusive underliggande organisationer i hierarkin – samt eventuella extra tilldelade organisationer. Godkännare ser enbart sina tilldelade organisationer. Ingen kan godkänna sin egen tid."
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
              "text": "Linjechefer kan under <b>Chef → Justera tidrapport</b> lägga till, ändra eller ta bort tidposter för medarbetare i sitt eget ansvarsområde – även om veckan är godkänd."
            },
            {
              "type": "p",
              "text": "Du kan aldrig justera din egen tidrapport, och inte heller tidrapporter för organisationer där du bara är vikarie."
            }
          ]
        },
        {
          "id": "manager-employees",
          "title": "Mina anställda",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Mina anställda</b> ser du medarbetare i dina organisationer med deras <b>team</b>, <b>senaste inloggning</b> och <b>senaste tidregistrering</b>. Använd sökfältet för att filtrera på namn, e-post eller team."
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
              "text": "Under <b>Chef → Vikarier</b> kan du utse en tidsbegränsad vikarie när du är frånvarande. Vikarien får tillfälligt din godkännanderätt under den valda perioden."
            },
            {
              "type": "p",
              "text": "En vikarie kan aldrig godkänna sin egen tid, aldrig vidaredelegera uppdraget och inte justera andras tidrapporter."
            }
          ]
        },
        {
          "id": "manager-projects",
          "title": "Projekt och projektledare",
          "icon": "FolderKanban",
          "blocks": [
            {
              "type": "p",
              "text": "Linjechefer kan under <b>Chef → Projekt</b> skapa och underhålla alla projekttyper utom <b>Gemensamt</b>, som bara administratörer får ändra. Medlemmar, organisationer och projektledare kan en linjechef bara ändra på projekt som hen själv har skapat eller är projektledare för – på övriga projekt gör en administratör tilldelningarna."
            },
            {
              "type": "p",
              "text": "Om du är utsedd som <b>projektledare</b> på ett projekt kan du följa upp all rapporterad tid på det projektet i rapporterna (endast läsrätt)."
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
              "text": "Under <b>Rapporter → Projektportfölj</b> ser administratörer, linjechefer och projektportföljansvariga en samlad överblick över utvecklingsprojekt, timmar och budgetuppföljning."
            },
            {
              "type": "p",
              "text": "Vyn visar bara utvecklingsprojekt och bara totalsummor per projekt – inga enskilda tidrader eller frånvarouppgifter."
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
          "text": "• Helgdagar och klämdagar markeras automatiskt i veckovyn."
        },
        {
          "type": "p",
          "text": "• Dra rader i handtaget för att ordna dem i den följd som passar dig bäst."
        },
        {
          "type": "p",
          "text": "• Spara ofta – då slipper du tappa ändringar om du blir avbruten."
        },
        {
          "type": "p",
          "text": "• En ljusgul pratbubbla i raden betyder att det finns en kommentar för veckan."
        }
      ]
    }
  ],
  "admin": [
    {
      "title": "Administrationssidor",
      "description": "Vad varje sida används till.",
      "items": [
        {
          "id": "approvals",
          "title": "Godkännanden",
          "icon": "FileCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Här ser du veckor som anställda skickat in. Antalet väntande veckor visas och uppdateras direkt som en gul siffra på menyn <i>Chef</i>."
            },
            {
              "type": "ul",
              "items": [
                "<b>Godkänn</b> – låser perioden för användaren. Du kan även markera flera veckor och godkänna dem samtidigt.",
                "<b>Återsänd</b> – skickar tillbaka veckan med en kommentar så användaren kan rätta till. Kommentaren visas både i listan över återsända veckor och på själva veckan."
              ]
            },
            {
              "type": "p",
              "text": "Linjechefer godkänner sin egen organisation inklusive underliggande organisationer samt extra tilldelade organisationer. Godkännare ser enbart sina tilldelade organisationer, och tidsbegränsade vikarier får tillfälligt den ersatta chefens godkännanderätt."
            }
          ]
        },
        {
          "id": "adjust",
          "title": "Justera tidrapport",
          "icon": "Wrench",
          "blocks": [
            {
              "type": "p",
              "text": "Administratörer (och linjechefer inom sitt eget ansvarsområde) kan gå in och lägga till, ändra eller ta bort tidposter på en användares vecka – även om den är godkänd."
            },
            {
              "type": "p",
              "text": "Ingen kan justera sin egen tidrapport, och vikarier saknar justeringsrätt. Alla justeringar loggas under <i>Historik</i> så det går att spåra vad som ändrats och av vem."
            }
          ]
        },
        {
          "id": "employees",
          "title": "Mina anställda",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Mina anställda</b> ser administratörer och linjechefer sina medarbetare tillsammans med <b>teamtillhörighet</b>, <b>senaste inloggning</b> och <b>senaste tidregistrering</b>."
            }
          ]
        },
        {
          "id": "deputies",
          "title": "Vikarier",
          "icon": "UserCheck",
          "blocks": [
            {
              "type": "p",
              "text": "Under <b>Chef → Vikarier</b> registreras tidsbegränsade vikarier för linjechefer. Under perioden får vikarien godkännanderätt för chefens eget område, utan rätt att godkänna sin egen tid, vidaredelegera eller justera tidrapporter."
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
              "text": "Granskningslogg över ändringar på tidposter: vem som skapade, ändrade eller tog bort en rad och när. Filtrera på datumintervall och användare."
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
              "text": "Skapa, redigera eller inaktivera projekt. Som standard visas aktiva projekt. Skapandedatum och projektskapare sätts automatiskt och kan inte ändras."
            },
            {
              "type": "ul",
              "items": [
                "<b>Projekttyp:</b> typen <i>Gemensamt</i> får bara administratörer skapa och underhålla; övriga typer kan även linjechefer hantera. Projekt av typen <i>Chef</i> kan linjechefer alltid rapportera tid på; andra måste läggas till som medlemmar eller via sin organisation. Typen <i>System, tjänst eller objekt</i> kräver ett sjusiffrigt objektnummer och kan inte ha OPEX eller CAPEX.",
                "<b>Kostnads- och debiteringsnummer:</b> OPEX- och CAPEX-nummer utesluter varandra. Ett projekt med <b>POB-nummer</b> (minst 7 siffror) är debiterat och tillåter bara debiterbara tidstyper. Alla nummer är sökbara.",
                "<b>Åtkomst:</b> välj vilka organisationer som får rapportera tid på projektet (gemensamma projekt och direkt inlagda medlemmar kan alltid rapportera, och linjechefer på projekt av typen Chef).",
                "<b>Budget och projektledare:</b> ange timbudget (varning vid 80 % av alla registrerade timmar) och utse en eller flera projektledare med läsrätt i rapporterna.",
                "<b>Avslutsdatum:</b> ett framtida avslutsdatum håller projektet aktivt till och med datumet och stänger det sedan automatiskt vid midnatt."
              ]
            },
            {
              "type": "p",
              "text": "Inaktivera ett projekt istället för att ta bort det om det redan finns inrapporterad tid på det."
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
              "text": "Hantera organisationsträdet med <b>överordnad organisation</b> och <b>ansvarig chef</b> (en linjechef). Nivåerna visualiseras när du väljer organisation för användare, team och projekt."
            },
            {
              "type": "p",
              "text": "Linjechefer når automatiskt underliggande organisationer i hierarkin vid godkännande och justering. Godkännare ser enbart exakt de organisationer som lagts till på deras konto."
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
              "text": "Skapa, ändra och ta bort team. Varje team kopplas till en organisation."
            },
            {
              "type": "p",
              "text": "Medarbetares teamtillhörighet sätts under <b>Användare</b> och visas bland annat i <i>Mina anställda</i>. Linjechefer tillhör aldrig ett team – om en medarbetare får rollen linjechef tas en eventuell teamkoppling bort automatiskt."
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
              "text": "Underhåll registret över objekt och CI-poster. Sjusiffriga objektnummer härifrån används på projekt av typen <i>System, tjänst eller objekt</i>."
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
              "text": "Hantera kundregistret. Kunder kopplas till projekt och används i rapporter och fakturaunderlag."
            }
          ]
        },
        {
          "id": "activities",
          "title": "Aktiviteter",
          "icon": "ListChecks",
          "blocks": [
            {
              "type": "p",
              "text": "Aktiviteter är generiska och tillgängliga för alla projekt och användare som standard."
            },
            {
              "type": "p",
              "text": "I aktivitetsdialogen kan du både välja <b>användargrupp</b> (alla, endast medarbetare eller endast chefer) och aktivera <b>Lås till specifika projekt</b> så att aktiviteten bara visas där den hör hemma."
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
              "text": "Hantera frånvaroorsaker (t.ex. semester, sjuk, VAB, föräldraledig). Dessa visas i tidregistreringen när användaren väljer projektet <i>Frånvaro</i>."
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
              "text": "Konfigurera vilka tidstyper som finns (normaltid, enkel övertid, kvalificerad övertid m.fl.) samt om de är debiterbara."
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
              "text": "Markera klämdagar för året. Dessa markeras i veckovyn som arbetsfria dagar tillsammans med svenska helgdagar."
            }
          ]
        },
        {
          "id": "users",
          "title": "Användare",
          "icon": "Users",
          "blocks": [
            {
              "type": "p",
              "text": "Lista över alla användare, deras organisation, team och roller. Använd sökfältet för att söka på <b>namn</b>, <b>e-post</b>, <b>team</b>, <b>organisation</b>, <b>roll</b> eller <i>väntar</i> (för väntande organisationsval)."
            },
            {
              "type": "ul",
              "items": [
                "Tilldela eller ta bort rollerna <b>Admin</b>, <b>Linjechef</b>, <b>Godkännare</b> och <b>Projektportföljansvarig</b>.",
                "Välj användarens <b>organisation</b> och <b>team</b> (teamvalet är låst för linjechefer).",
                "<b>Bekräfta organisation</b> för nya Microsoft SSO-användare som markerats med <i>Väntar på bekräftelse</i>.",
                "<b>Importera användare</b> via Excel/CSV med nedladdningsbar mall, förhandsgranskning och automatiska startlösenord som måste bytas vid första inloggningen.",
                "Återställa lösenord för e-postkonton (användaren tvingas välja nytt vid nästa inloggning)."
              ]
            },
            {
              "type": "p",
              "text": "Nya konton får alltid enbart rollen medarbetare. Administratörs- och chefsroller delas alltid ut manuellt av en administratör."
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
              "text": "Skapa och ladda ned faktureringsunderlag för godkänd debiterbar tid under vald period. Tidigare skapade exporter sparas med sitt ursprungliga innehåll."
            }
          ]
        },
        {
          "id": "portfolio",
          "title": "Projektportfölj",
          "icon": "Briefcase",
          "blocks": [
            {
              "type": "p",
              "text": "Öppnas under <b>Rapporter → Projektportfölj</b> av administratörer, linjechefer och projektportföljansvariga. Visar enbart utvecklingsprojekt med totalsummor och budgetläge – aldrig enskilda tidrader eller frånvaro."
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
              "text": "Oföränderlig logg över administrativa ändringar i systemet (t.ex. roller, användare, organisationer, team och projekt) med vem som gjorde ändringen och när. Endast läsbar för administratörer."
            }
          ]
        },
        {
          "id": "reports",
          "title": "Rapporter & export",
          "icon": "BarChart3",
          "blocks": [
            {
              "type": "p",
              "text": "Under <i>Rapporter</i> finns vyer för <b>Översikt</b>, <b>Per kund</b>, <b>Per projekt</b>, <b>Per användare</b> och <b>Export</b>."
            },
            {
              "type": "p",
              "text": "Filtrera på datumintervall, användare, projekt eller kund."
            },
            {
              "type": "p",
              "text": "Exportera vecko- och dagrapporter samt aktivitet per användare till Excel, eller skapa en sammanfattning som PDF.",
              "icon": "FileSpreadsheet"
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
          "text": "• Endast administratörer ser administrationsmenyn och de fullständiga rapporterna."
        },
        {
          "type": "p",
          "text": "• Godkännare har bara åtkomst till sidan <i>Godkännanden</i>, inte resten av administrationen."
        },
        {
          "type": "p",
          "text": "• Linjechefer godkänner tidrapporter för sin egen organisation (inklusive underliggande organisationer) och för de organisationer som lagts till under <i>Användare</i>. En linjechef kan inte godkänna sin egen tid."
        },
        {
          "type": "p",
          "text": "• Linjechefer kan under menyn <i>Chef</i> även justera tidrapporter för medarbetare i de organisationer de själva ansvarar för, aldrig sin egen eller i rollen som vikarie."
        },
        {
          "type": "p",
          "text": "• Nya Microsoft SSO-användare väljer själva organisation vid första inloggningen, men valet ger ingen åtkomst förrän en administratör har bekräftat det under <i>Användare</i>."
        },
        {
          "type": "p",
          "text": "• Nya konton blir alltid vanliga medarbetare; ingen blir administratör automatiskt."
        },
        {
          "type": "p",
          "text": "• <i>Projektportfölj</i> visas för administratörer, linjechefer och användare med rollen projektportföljansvarig, som delas ut under <i>Användare</i>. Där visas bara utvecklingsprojekt, och bara summor per projekt, inga enskilda tidrader."
        },
        {
          "type": "p",
          "text": "• Återställning av lösenord görs via <i>Användare</i> – användaren tvingas välja ett nytt vid nästa inloggning."
        },
        {
          "type": "p",
          "text": "• Återsända veckor får en kommentar så användaren förstår vad som behöver justeras."
        },
        {
          "type": "p",
          "text": "• Justeringar på en användares vecka loggas i <i>Historik</i>, och administrativa ändringar loggas i <i>Revisionslogg</i>."
        }
      ]
    }
  ]
};
