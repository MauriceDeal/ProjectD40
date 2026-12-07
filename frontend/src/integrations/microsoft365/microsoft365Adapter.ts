import type { Microsoft365InformationSource } from '../contracts'
import { unconfiguredLiveSource } from '../unconfiguredLiveSource'

/**
 * Microsoft 365 — adapter (nog niet gebouwd).
 *
 * Doel: toegestane context uit Outlook, Agenda en Teams per partner, via Microsoft Graph
 * met de rechten van de ingelogde medewerker. Er wordt nu géén verbinding gemaakt.
 */
export const microsoft365Adapter: Microsoft365InformationSource = {
  getInformation: async () => unconfiguredLiveSource('microsoft365'),
}
