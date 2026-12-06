import { answerFromMockProfile, type AssistantReply } from './mockAssistantService'
import { getDealCollegaContext } from './partnerContextService'
import { isOnlineQuestion, researchPartnerOnline } from './researchService'
import { getDataSourceMode } from '../config/dataSources'
import { unconfiguredLiveSource } from '../integrations/unconfiguredLiveSource'

export interface AssistantRequest {
  partnerId: string
  question: string
  /** Altijd online zoeken, ook als de vraag niet op een webvraag lijkt. */
  searchOnline?: boolean
  signal?: AbortSignal
}

export async function askDealCollega({ partnerId, question, searchOnline = false, signal }: AssistantRequest): Promise<AssistantReply> {
  if (getDataSourceMode('dealCollegaAi') === 'live') return unconfiguredLiveSource('dealCollegaAi')
  const context = await getDealCollegaContext(partnerId)

  if (searchOnline || isOnlineQuestion(question)) {
    // Alleen naam, regio en vraag; het dossier zelf blijft lokaal.
    return researchPartnerOnline({ partnerName: context.partner.name, region: context.partner.region, question }, signal)
  }

  return { ...(await answerFromMockProfile(context, question)), origin: 'profile' }
}
