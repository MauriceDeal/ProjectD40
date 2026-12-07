# Aanvraag IT Deal — Microsoft 365 Copilot voor Deal Collega #40

Deal Collega #40 is de **digitale collega** van Deal: één chatbot voor alle vragen over of rond Deal.
Hij antwoordt op basis van wat medewerkers in Partner 360 invoeren, en via **Microsoft 365 Copilot** op basis
van SharePoint, Outlook, Teams en openbare webbronnen. Voorbeelden: “Wie is Buro Ruw?”, “Wat staat er op
SharePoint over het partnerprogramma?”, “Welke mails had ik deze week over evenementen?”. De code staat klaar
(`backend/DealCollega.Api/Research/CopilotResearchProvider.cs`). Om hem aan te zetten is het volgende
van IT Deal nodig.

## Hoe het werkt

```
Medewerker logt in met Deal-account (Entra ID)
  → frontend stuurt vraag + token naar de Deal Collega-backend
  → backend wisselt het token in (on-behalf-of) voor Microsoft Graph
  → Microsoft 365 Copilot Chat API (webzoeken aan) → antwoord + bronnen
```

- De Copilot Chat API werkt **alleen namens een ingelogde medewerker** (delegated). App-only is niet
  mogelijk. Elke gebruiker heeft daarom een eigen Copilot-licentie nodig.
- Alles blijft binnen de Microsoft 365-tenant van Deal.
- Naar Copilot gaan alleen de **vraag** en, als de vraag over een partner gaat, de **partnernaam en regio**. Het lokale dossier gaat niet mee; Copilot zoekt zelf in Microsoft 365 met de rechten van de medewerker.

## Benodigd van IT Deal

| # | Wat | Toelichting |
| --- | --- | --- |
| 1 | **Microsoft 365 Copilot-licentie** voor de medewerkers die de tool gebruiken | Zonder licentie werkt de API niet |
| 2 | **App-registratie in Entra ID** (single tenant) | Voor de backend en de frontend-login; geef de *Tenant ID* en *Client ID* door |
| 3 | **Client secret of certificaat** voor de backend | Opslaan in de kluis van Deal of in `dotnet user-secrets`; nooit per e-mail of in Git |
| 4 | **Gedelegeerde Graph-rechten** met admin consent | `Sites.Read.All`, `Mail.Read`, `People.Read.All`, `OnlineMeetingTranscript.Read.All`, `Chat.Read`, `ChannelMessage.Read.All`, `ExternalItem.Read.All` (Microsoft vereist deze set) |
| 5 | **Een API-scope** op de app-registratie (bijv. `api://<client-id>/access_as_user`) | Hiermee haalt de frontend een token op voor de backend |
| 6 | **Akkoord van privacy (FG) en informatiebeveiliging (CISO)** | Zie aandachtspunten |

## Aandachtspunten voor privacy en beveiliging

- **Bèta:** de Copilot Chat API staat op Microsoft Graph `/beta`. Microsoft ondersteunt bèta niet voor
  productie en kan de API nog wijzigen. Advies: eerst een pilot met een kleine groep.
- **Brede rechten:** Microsoft vereist leesrechten op mail, Teams-chats en SharePoint. Copilot kan in
  een antwoord dus ook interne Microsoft 365-informatie van de medewerker meenemen. De app labelt
  Copilot-antwoorden daarom als **“Copilot · web en Deal-bronnen”** en niet als puur openbaar.
- **Controle:** antwoorden kunnen onjuist zijn. De app toont de bronnen en vraagt de medewerker om te
  controleren voor gebruik.
- Beschikbaar in de Global-cloud van Microsoft. Gebruikslimieten zijn niet gepubliceerd.

## Instellen zodra IT de gegevens levert

```powershell
cd backend/DealCollega.Api
dotnet user-secrets set "Copilot:TenantId" "<tenant-id>"
dotnet user-secrets set "Copilot:ClientId" "<client-id>"
dotnet user-secrets set "Copilot:ClientSecret" "<secret>"
dotnet user-secrets set "Research:Provider" "copilot"
```

Daarna volgt nog de **Entra-login in de frontend** (MSAL). Het token gaat dan als `accessToken` mee in
`frontend/src/services/researchService.ts`. Zonder login meldt de app: “Log in met je Deal-account”.

Bron: Microsoft Learn — *Microsoft 365 Copilot Chat API* (overview, create conversation, chat), geraadpleegd december 2026.
