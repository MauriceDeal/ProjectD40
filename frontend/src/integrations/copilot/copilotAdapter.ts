import type { DealCollegaAiSource } from '../contracts'
import { unconfiguredLiveSource } from '../unconfiguredLiveSource'

/**
 * Microsoft Copilot — adapter (nog niet gebouwd).
 *
 * Doel: de mockassistent vervangen door Copilot (bijv. een Copilot Studio-agent) die werkt op de
 * vertrouwelijke partnerdatabase binnen de Microsoft 365-omgeving van Deal (Dataverse of SharePoint-lijst;
 * keuze ligt bij IT). Vertrouwelijke gegevens verlaten die omgeving niet. Er wordt nu géén verbinding gemaakt.
 */
export const copilotAdapter: DealCollegaAiSource = {
  answer: async () => unconfiguredLiveSource('dealCollegaAi'),
}
