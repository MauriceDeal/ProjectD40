import type { CrmActionSource, CrmActivitySource, CrmContactSource, CrmNoteSource, CrmPartnerSource } from '../contracts'
import { unconfiguredLiveSource } from '../unconfiguredLiveSource'

/**
 * TRIBE CRM — adapter (nog niet gebouwd).
 *
 * Doel: partners, contactpersonen, activiteiten, acties en notities uit TRIBE CRM lezen.
 * Dit bestand legt alleen het contract vast; er wordt géén verbinding gemaakt.
 * Echte implementatie pas na akkoord van IT/privacy. Geen secrets in de frontend:
 * authenticatie loopt later via een backend of de Microsoft 365-omgeving van Deal.
 */
export const tribeCrmAdapter: CrmPartnerSource & CrmContactSource & CrmActivitySource & CrmActionSource & CrmNoteSource = {
  getPartners: async () => unconfiguredLiveSource('crm'),
  getContacts: async () => unconfiguredLiveSource('crm'),
  getActivities: async () => unconfiguredLiveSource('crm'),
  getActions: async () => unconfiguredLiveSource('crm'),
  getNotes: async () => unconfiguredLiveSource('crm'),
}
