# Integratie-roadmap — Deal Collega #40 / Partner 360

## Uitgangspunt

| Nu | Later |
| --- | --- |
| Visuele app (React/Vite) met demodata | Vertrouwelijke partnerdatabase binnen Microsoft 365 van Deal |
| Invoer alleen lokaal in de browser | Microsoft Copilot op die database |
| Mockassistent | Koppeling TRIBE CRM |
| Lege adapters in `frontend/src/integrations/` | Koppeling SharePoint van Deal en Microsoft 365 |

Claude Code werkt uitsluitend aan de visuele laag en met demodata. Echte partnergegevens worden
nooit in deze repository, in prompts of in screenshots gebruikt.

## Online partneronderzoek (gebouwd)

De assistent beantwoordt webvragen (“wie is Buro Ruw?”, nieuws, website) via `POST /api/research` in de
backend, met bronvermelding en het label **Openbare bronnen (web)** in de chat. De bron is vervangbaar:
nu `none`; **gekozen route: `copilot`** (Microsoft 365 Copilot Chat API, wacht op IT Deal, zie `docs/copilot-aanvraag-it.md`). `claude` blijft beschikbaar als alternatief.
Alleen partnernaam, regio en vraag gaan mee; het dossier blijft intern. Zie `backend/README.md`.

## Volgorde

1. **Databasekeuze en inrichting (IT Deal)**
   - Kies de opslag binnen Microsoft 365: Dataverse (aanbevolen bij Copilot Studio) of een SharePoint-lijst.
   - Neem het datamodel over uit `frontend/src/types/` (Partner, PartnerContact, ContactActivity,
     PartnerAction, PartnerNote, PartnerDocument). Velden en namen 1-op-1 houden.
   - Gevoeligheidslabels, toegangsrechten en eventueel een DPIA met FG/CISO.
2. **Copilot op de database**
   - Copilot Studio-agent die vragen beantwoordt over partners, binnen de tenant van Deal.
   - Daarna `integrations/copilot/copilotAdapter.ts` implementeren en `dealCollegaAi` op `live` zetten.
3. **Inloggen in de app**
   - Entra ID-login (MSAL). De app leest met de rechten van de ingelogde medewerker.
4. **TRIBE CRM**
   - Synchronisatie TRIBE CRM → partnerdatabase, of directe adapter via een backend (geen API-sleutels in de browser).
   - `integrations/tribe-crm/tribeCrmAdapter.ts` implementeren, `crm` op `live`.
5. **SharePoint van Deal en Microsoft 365**
   - Documenten en context via Microsoft Graph.
   - `sharepoint` en `microsoft365` op `live`.

## Definition of done per koppeling

- Adapter implementeert het bestaande contract uit `contracts.ts` zonder de UI te wijzigen.
- Akkoord van IT en privacy vastgelegd.
- Foutmeldingen in de UI blijven begrijpelijk als de bron niet bereikbaar is.
- Demo-badges verdwijnen alleen voor bronnen die echt live zijn.
