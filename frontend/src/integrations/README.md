# Integraties

Deze map bevat de **contracten** (`contracts.ts`) en **lege adapters** voor toekomstige koppelingen.
Geen enkele adapter maakt nu een verbinding: elke methode gooit een duidelijke fout via
`unconfiguredLiveSource()`. Alle bronnen staan in `src/config/dataSources.ts` op `mock`.

| Map | Bron | Contract | Status |
| --- | --- | --- | --- |
| `copilot/` | Microsoft Copilot op de vertrouwelijke database van Deal | `DealCollegaAiSource` | Nog niet gebouwd |
| `tribe-crm/` | TRIBE CRM | `CrmPartnerSource`, `CrmContactSource`, `CrmActivitySource`, `CrmActionSource`, `CrmNoteSource` | Nog niet gebouwd |
| `sharepoint/` | SharePoint van Deal | `SharePointDocumentSource` | Nog niet gebouwd |
| `microsoft365/` | Outlook, Agenda, Teams via Microsoft Graph | `Microsoft365InformationSource` | Nog niet gebouwd |

## Spelregels

- Geen echte persoons- of bedrijfsgegevens in de repository, seeddata of screenshots.
- Geen secrets, tenant-ID's of client-ID's in de code. Alleen lege placeholders in `.env.example`.
- Vertrouwelijke data blijft binnen de Microsoft 365-omgeving van Deal. De frontend leest later met de
  rechten van de ingelogde medewerker (Entra ID), nooit met een gedeelde sleutel.
- Een adapter wordt pas actief na akkoord van IT en privacy (FG/CISO) en nadat de bron in
  `dataSources.ts` bewust op `live` is gezet.

Zie `docs/integration-roadmap.md` voor de volgorde en de stappen.
