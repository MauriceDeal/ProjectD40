# Deal Collega API (backend)

.NET 10 minimal API. Draait op `http://localhost:5070`; de frontend (Vite) stuurt `/api` hierheen door.

| Endpoint | Doel |
| --- | --- |
| `GET /api/health` | Status |
| `GET /api/partners` | Demodata |
| `GET /api/research/status` | Welke online onderzoeksbron actief is |
| `POST /api/research` | Online partneronderzoek: `{ "partnerName", "region"?, "question" }` → antwoord + bronnen |

## Online partneronderzoek (`/api/research`)

De assistent stuurt webvragen (“wie is…”, nieuws, website, of de schakelaar **Zoek ook online**) naar dit
endpoint. De bron is vervangbaar via `Research:Provider` in `appsettings.json`:

| Provider | Wat | Status |
| --- | --- | --- |
| `none` (standaard) | Geeft netjes “online zoeken nog niet ingesteld” terug | Actief |
| `claude` | Claude (`claude-opus-5-5`) met de webzoektool; antwoord met bronvermelding | Gebouwd, sleutel nodig |
| `copilot` | Microsoft Copilot binnen Microsoft 365 van Deal | Plaatshouder |

### Privacyregels

- Alleen **partnernaam, regio en vraag** verlaten de backend. Interne notities, contactpersonen,
  contractwaarden en documenten gaan nooit naar een externe AI.
- Controleer het **AI-beleid van Deal** voordat je een externe sleutel activeert.
- Sleutels staan **nooit** in Git, `appsettings.json` of de frontend.

### Claude aanzetten (lokaal)

Vereist de .NET 10 SDK (`winget install Microsoft.DotNet.SDK.10`).

```powershell
cd backend/DealCollega.Api
ant auth login                      # of: dotnet user-secrets set "Anthropic:ApiKey" "<sleutel>"
dotnet user-secrets set "Research:Provider" "claude"
dotnet run
```

`ant auth login` (browser-login op een Claude Console-account) is de voorkeur; dan is geen sleutel nodig.
Alternatief: `ANTHROPIC_API_KEY` als omgevingsvariabele of `Anthropic:ApiKey` in user-secrets.
Instellingen: `Research:ClaudeModel` (standaard `claude-opus-5-5`) en `Research:MaxSearches` (standaard 5).

### Overstappen naar Copilot

1. Implementeer `Research/UnconfiguredResearchProvider.cs` → `CopilotResearchProvider.ResearchAsync`
   (bijv. via Copilot Studio / Microsoft Graph binnen de tenant van Deal, met Entra ID).
2. Zet `Research:Provider` op `copilot`. De frontend hoeft niet te veranderen: het contract
   (`status`, `provider`, `answer`, `sources[]`) blijft gelijk.
