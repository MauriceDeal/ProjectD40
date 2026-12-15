# Deal Collega API (backend)

.NET 10 minimal API. Draait op `http://localhost:5070`; de frontend (Vite) stuurt `/api` hierheen door.

| Endpoint | Doel |
| --- | --- |
| `GET /api/health` | Status |
| `GET /api/partners` | Demodata |
| `GET /api/research/status` | Welke online onderzoeksbron actief is |
| `POST /api/research` | Vragen aan Deal Collega buiten het lokale dossier: `{ "question", "partnerName"?, "region"? }` → antwoord + bronnen |

## Online partneronderzoek (`/api/research`)

Deal Collega is één chatbot voor alle vragen over of rond Deal. Vragen over het partnerbestand of het dossier van een genoemde partner beantwoordt de frontend uit Partner 360; al het andere (web, en met Copilot ook SharePoint, Outlook en Teams) gaat naar dit
endpoint. De bron is vervangbaar via `Research:Provider` in `appsettings.json`:

| Provider | Wat | Status |
| --- | --- | --- |
| `none` (standaard) | Geeft netjes “online zoeken nog niet ingesteld” terug | Actief |
| `claude` | Claude (`claude-opus-5-5`) met de webzoektool; antwoord met bronvermelding | Gebouwd, sleutel nodig |
| `copilot` | Microsoft 365 Copilot Chat API (Graph `/beta`) namens de ingelogde medewerker | **Gekozen route.** Gebouwd, wacht op IT Deal |

### Privacyregels

- Alleen **partnernaam, regio en vraag** verlaten de backend. Interne notities, contactpersonen,
  contractwaarden en documenten gaan nooit naar een externe AI.
- Controleer het **AI-beleid van Deal** voordat je een externe sleutel activeert.
- Sleutels staan **nooit** in Git, `appsettings.json` of de frontend.

### Claude aanzetten (lokaal)

Vereist de .NET 10 SDK. Zonder beheerdersrechten: Microsofts `dotnet-install.ps1 -Channel 10.0 -InstallDir "$env:LOCALAPPDATA\Microsoft\dotnet"`.

```powershell
cd backend/DealCollega.Api
ant auth login                      # of: dotnet user-secrets set "Anthropic:ApiKey" "<sleutel>"
dotnet user-secrets set "Research:Provider" "claude"
dotnet run
```

`ant auth login` (browser-login op een Claude Console-account) is de voorkeur; dan is geen sleutel nodig.
Alternatief: `ANTHROPIC_API_KEY` als omgevingsvariabele of `Anthropic:ApiKey` in user-secrets.
Instellingen: `Research:ClaudeModel` (standaard `claude-opus-5-5`) en `Research:MaxSearches` (standaard 5).

### Copilot (gekozen route)

`Research/CopilotResearchProvider.cs` roept de Microsoft 365 Copilot Chat API aan
(`POST /beta/copilot/conversations` → `/chat`, webzoeken via `contextualResources.webContext.isWebEnabled`).
De API werkt alleen namens een ingelogde medewerker met Copilot-licentie. De backend wisselt het
Entra-token van de medewerker in via on-behalf-of (MSAL). Wat IT Deal moet leveren en hoe je het
instelt: [docs/copilot-aanvraag-it.md](../docs/copilot-aanvraag-it.md).

Meldingen zolang het niet compleet is:
- geen Tenant/Client/Secret: "koppeling nog niet ingericht";
- geen ingelogde medewerker: "Log in met je Deal-account".

Het contract (`status`, `provider`, `answer`, `sources[]`) is voor elke bron gelijk; de frontend hoeft niet te veranderen.