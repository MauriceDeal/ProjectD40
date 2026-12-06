import type { SharePointDocumentSource } from '../contracts'
import { unconfiguredLiveSource } from '../unconfiguredLiveSource'

/**
 * SharePoint van Deal — adapter (nog niet gebouwd).
 *
 * Doel: partnerdocumenten uit de SharePoint-omgeving van Deal tonen, met de rechten
 * van de ingelogde medewerker (Microsoft Graph, Entra ID-login). Er wordt nu géén verbinding gemaakt.
 */
export const sharePointAdapter: SharePointDocumentSource = {
  getDocuments: async () => unconfiguredLiveSource('sharepoint'),
}
