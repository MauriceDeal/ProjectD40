import { answerFromMockProfile, type AssistantReply } from './mockAssistantService'
import { getDealCollegaContext } from './partnerContextService'
import { isOnlineQuestion, researchPartnerOnline } from './researchService'
import { getDataSourceMode } from '../config/dataSources'
import { unconfiguredLiveSource } from '../integrations/unconfiguredLiveSource'
import { contractState, formatDate } from '../components/partners/partnerDisplay'
import type { Partner360Profile } from '../types/partner'

/**
 * Deal Collega: één chatbot voor alle vragen over of rond Deal.
 *
 * Per vraag kiest de assistent de beste bron:
 * 1. Partner 360 (wat medewerkers hebben ingevoerd): vragen over het hele partnerbestand of over het
 *    dossier van een genoemde partner. Blijft lokaal.
 * 2. Backend (/api/research): al het andere. Nu web via Claude; met Copilot ook SharePoint, Outlook
 *    en Teams van Deal. Alleen de vraag (en eventueel partnernaam/regio) gaat mee.
 */
export interface DealAssistantRequest {
  question: string
  partners: Partner360Profile[]
  /** Altijd via de online/Microsoft 365-bron, ook als Partner 360 een antwoord heeft. */
  searchOnline?: boolean
  signal?: AbortSignal
}

const partner360Provenance = 'Partner 360 · ingevoerd door medewerkers'
const microsoft365Pattern = /\b(mail|mails|e-mail|outlook|inbox|agenda|afspraak|afspraken|vergadering|sharepoint|teams|onedrive|document(en)? van deal|intranet|beleid|procedure)\b/i

export async function askDealAssistant({ question, partners, searchOnline = false, signal }: DealAssistantRequest): Promise<AssistantReply> {
  if (getDataSourceMode('dealCollegaAi') === 'live') return unconfiguredLiveSource('dealCollegaAi')

  const partner = findMentionedPartner(question, partners)

  if (!searchOnline) {
    if (!partner) {
      const overview = answerFromPartnerBase(question, partners)
      if (overview) return overview
    } else if (!isOnlineQuestion(question) && !microsoft365Pattern.test(question)) {
      const context = await getDealCollegaContext(partner.id)
      const reply = await answerFromMockProfile(context, question)
      return { ...reply, origin: 'profile', provenance: `${partner360Provenance} · dossier`, aboutPartner: { id: partner.id, name: partner.name } }
    }
  }

  const reply = await researchPartnerOnline({ partnerName: partner?.name, region: partner?.region, question }, signal)
  const withPartner = partner ? { ...reply, aboutPartner: { id: partner.id, name: partner.name } } : reply
  if (reply.origin !== 'web-unavailable') return withPartner

  // Nog geen online/Microsoft 365-bron: eerlijk zeggen wat er wel kan.
  const needs = microsoft365Pattern.test(question)
    ? 'Voor vragen over mail, agenda, SharePoint of Teams heb ik de Microsoft 365-koppeling via Copilot nodig. Die richt IT Deal in.'
    : 'Voor deze vraag moet ik online of in Microsoft 365 van Deal kunnen zoeken. Die koppeling (Copilot) is nog niet actief.'
  return {
    ...withPartner,
    text: `${needs}${reply.provenance === 'Online zoeken nog niet ingesteld' ? '' : `\n\n${reply.text}`}\n\nWat ik nu wel kan:\n- Vragen over het partnerbestand, zoals “Welke contracten lopen binnenkort af?”\n- Vragen over een partner, zoals “Welke acties staan open bij ${partners[0]?.name ?? 'een partner'}?”`,
  }
}

/** Vindt de partner die in de vraag genoemd wordt (langste naam wint). */
export function findMentionedPartner(question: string, partners: Partner360Profile[]): Partner360Profile | undefined {
  const normalizedQuestion = ` ${normalizeName(question)} `
  let best: { partner: Partner360Profile; length: number } | undefined
  for (const partner of partners) {
    const name = normalizeName(partner.name)
    if (name.length < 4) continue
    if (normalizedQuestion.includes(` ${name} `) && (!best || name.length > best.length)) best = { partner, length: name.length }
  }
  return best?.partner
}

function normalizeName(value: string) {
  return value
    .toLocaleLowerCase('nl-NL')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\b(b\.?\s?v\.?|n\.?\s?v\.?|v\.?\s?o\.?\s?f\.?)(?=\s|$)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const categoryWords: Record<string, string> = {
  netwerk: 'Netwerk Partner',
  premium: 'Premium Partner',
  exclusive: 'Exclusive Partner',
  groei: 'Groei Partner',
  logo: 'Logo Partner',
}

/** Vragen over het hele partnerbestand, beantwoord uit Partner 360. */
function answerFromPartnerBase(question: string, partners: Partner360Profile[]): AssistantReply | undefined {
  const q = question.toLocaleLowerCase('nl-NL')
  if (!partners.length) return undefined
  const reply = (text: string, sources: string[]): AssistantReply => ({ text, sources, origin: 'profile', responseKind: 'context-answer', provenance: partner360Provenance })

  if (/zonder (contract)?\s?einddatum|geen (contract)?\s?einddatum/.test(q)) {
    const missing = partners.filter((partner) => !partner.contractEndDate)
    return reply(`${missing.length} partners hebben geen contracteinddatum.${missing.length ? `\n${missing.slice(0, 10).map((partner) => `- ${partner.name}`).join('\n')}${missing.length > 10 ? `\n- en nog ${missing.length - 10} andere` : ''}` : ''}`, ['Partner 360 · contractdatums'])
  }

  if (/contract/.test(q) && /(af ?lop|lopen .*af|loopt .*af|\baf\b|verlop|verleng|eindig|aandacht)/.test(q)) {
    const attention = partners
      .filter((partner) => ['warning', 'danger'].includes(contractState(partner.contractEndDate).tone))
      .sort((a, b) => (a.contractEndDate ?? '').localeCompare(b.contractEndDate ?? ''))
    if (!attention.length) return reply('Er zijn geen contracten die verlopen zijn of binnen 90 dagen aflopen.', ['Partner 360 · contractdatums'])
    const lines = attention.slice(0, 12).map((partner) => `- ${partner.name}: ${contractState(partner.contractEndDate).label.toLocaleLowerCase('nl-NL')} (${formatDate(partner.contractEndDate)})`)
    return reply(`Contracten die aandacht vragen (${attention.length}):\n${lines.join('\n')}${attention.length > 12 ? `\n- en nog ${attention.length - 12} andere` : ''}`, ['Partner 360 · contractdatums'])
  }

  const categoryKey = Object.keys(categoryWords).find((key) => q.includes(key))
  if (/hoeveel/.test(q) && /partner/.test(q)) {
    if (categoryKey) {
      const count = partners.filter((partner) => partner.category === categoryWords[categoryKey]).length
      return reply(`Er zijn ${count} ${categoryWords[categoryKey]}s van de ${partners.length} partners in Partner 360.`, ['Partner 360 · partnertypes'])
    }
    const counts = new Map<string, number>()
    partners.forEach((partner) => counts.set(partner.category, (counts.get(partner.category) ?? 0) + 1))
    const lines = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([category, count]) => `- ${category}: ${count}`)
    return reply(`Partner 360 bevat ${partners.length} partners:\n${lines.join('\n')}`, ['Partner 360 · partnertypes'])
  }

  if (categoryKey && /welke|lijst|overzicht|noem/.test(q)) {
    const matches = partners.filter((partner) => partner.category === categoryWords[categoryKey])
    return reply(`${categoryWords[categoryKey]}s (${matches.length}):\n${matches.slice(0, 20).map((partner) => `- ${partner.name}`).join('\n')}${matches.length > 20 ? `\n- en nog ${matches.length - 20} andere` : ''}`, ['Partner 360 · partnertypes'])
  }

  return undefined
}
