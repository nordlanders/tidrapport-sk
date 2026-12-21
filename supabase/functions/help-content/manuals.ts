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
              "text": "Logga in med din e-postadress och ditt lösenord på inloggningssidan. Lösenordet behöver vara minst 12 tecken."
            },
            {
              "type": "p",
              "text": "Första gången du loggar in (eller efter att admin återställt ditt lösenord) tvingas du välja ett nytt lösenord."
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
              "text": "Veckans totala timmar visas i kortets rubrik och jämförs mot förväntad arbetstid. Är summan lägre markeras den i gult."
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
              "text": "När frånvaro är vald behövs ingen tidstyp."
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
          "title": "Ordna om rader",
          "icon": "GripVertical",
          "blocks": [
            {
              "type": "p",
              "text": "Använd handtaget längst till vänster på varje rad för att dra raden uppåt eller nedåt. Ordningen sparas per vecka och används även som standard på kommande veckor som du inte sorterat manuellt."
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
          "title": "Kopiera förra veckan",
          "icon": "Copy",
          "blocks": [
            {
              "type": "p",
              "text": "Använd knappen <i>Kopiera förra veckan</i> för att snabbt återanvända projekt, aktiviteter och tidstyper från veckan innan. Inga timmar fylls i automatiskt – du fyller själv i dem för innevarande vecka."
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
              "text": "Spara alltid eventuella ändringar innan du skickar in – annars är knappen blockerad."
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
              "text": "Du kan när som helst byta lösenord via menyn uppe till höger (klicka på din e-postadress och välj <i>Byt lösenord</i>)."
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
              "text": "Här ser du veckor som anställda skickat in. Antalet väntande veckor visas också som en gul siffra på menyn <i>Chef</i>, där även <i>Justera tidrapport</i> finns."
            },
            {
              "type": "ul",
              "items": [
                "<b>Godkänn</b> – låser perioden för användaren.",
                "<b>Återsänd</b> – skickar tillbaka veckan med en kommentar så användaren kan rätta till. Kommentaren visas både i listan över återsända veckor och på själva veckan."
              ]
            },
            {
              "type": "p",
              "text": "Godkännare och linjechefer (utan adminrättigheter) ser samma sida i huvudmenyn."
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
              "text": "Som admin kan du gå in och justera en användares vecka direkt – även om den är godkänd. Välj användare och vecka, ändra timmar eller rader och spara."
            },
            {
              "type": "p",
              "text": "Alla justeringar loggas under <i>Historik</i> så det går att spåra vad som ändrats och av vem."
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
              "text": "Skapa, redigera eller ta bort projekt. Varje projekt kopplas till en kund och kan ha medlemmar."
            },
            {
              "type": "p",
              "text": "Inaktivera ett projekt istället för att ta bort det om det redan finns inrapporterad tid på det."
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
              "text": "Aktiviteter är generiska och tillgängliga för alla projekt som standard."
            },
            {
              "type": "p",
              "text": "Aktivera <b>Lås till specifika projekt</b> i dialogen för att begränsa en aktivitet till ett urval av projekt. Då visas den endast på de projekten i tidregistreringen."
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
              "text": "Lista över alla användare och deras roller. Här kan du:"
            },
            {
              "type": "ul",
              "items": [
                "Tilldela eller ta bort rollerna <b>admin</b> och <b>godkännare</b>.",
                "Återställa en användares lösenord (användaren tvingas välja nytt vid nästa inloggning).",
                "Se status på konton."
              ]
            },
            {
              "type": "p",
              "text": "Den första registrerade användaren blir automatiskt admin."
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
          "text": "• Linjechefer godkänner tidrapporter för sin egen organisation och för de organisationer som lagts till under <i>Användare</i>. En linjechef kan inte godkänna sin egen tid."
        },
        {
          "type": "p",
          "text": "• Linjechefer kan under menyn <i>Chef</i> även justera tidrapporter för medarbetare i de organisationer de godkänner för, aldrig sin egen."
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
          "text": "• Justeringar som admin gör på en användares vecka loggas i <i>Historik</i>."
        }
      ]
    }
  ]
};
