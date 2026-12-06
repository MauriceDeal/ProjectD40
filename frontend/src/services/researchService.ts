import type { AssistantReply, WebSource } from './mockAssistantService'

/**
 * Online partneronderzoek via de backend (POST /api/research).
 * Privacyregel: alleen partnernaam, regio en vraag gaan mee. Interne notities, contactpersonen,
 * contractwaarden en documenten blijven lokaal en worden hier nooit meegestuurd.
 */
export interface ResearchRequest {
  partnerName: string
  region?: string
  question: string
}

interface ResearchResponse {
  status: 'ok' | 'not-configured' | 'refused' | 'error'
  provider: string
  answer: string
  sources: WebSource[]
}

const providerLabels: Record<string, string> = {
  claude: 'Claude met webzoeken',
  copilot: 'Microsoft Copilot',
  none: 'Geen onderzoeksbron ingesteld',
}

/** Vragen die over de buitenwereld gaan in plaats van over het eigen dossier. */
const onlineQuestionPattern = /\b(wie (is|zijn)|wat doe[nt]|wat voor (bedrijf|organisatie)|wat is .*(voor|bedrijf|organisatie)|nieuws|in het nieuws|website|online|internet|zoek .*op|opzoeken|achtergrond|openbare|bekend over|linkedin|kvk|branche|sector|omvang|medewerkers|vestiging)/i

export function isOnlineQuestion(question: string): boolean {
  return onlineQuestionPattern.test(question)
}

export async function researchPartnerOnline(request: ResearchRequest, signal?: AbortSignal): Promise<AssistantReply> {
  let response: Response
  try {
    response = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partnerName: request.partnerName,
        region: request.region && !/^(onbekend|niet .*)$/i.test(request.region) ? request.region : undefined,
        question: request.question,
      }),
      signal,
    })
  } catch {
    return unavailable('De backend voor online zoeken is niet bereikbaar. Start de backend (zie backend/README.md) of vraag naar gegevens uit het dossier.')
  }

  if (!response.ok) {
    return unavailable(response.status === 400
      ? 'De vraag kon niet online worden opgezocht. Maak de vraag korter en probeer het opnieuw.'
      : 'De backend voor online zoeken is niet bereikbaar. Start de backend (zie backend/README.md) of vraag naar gegevens uit het dossier.')
  }

  let result: ResearchResponse
  try {
    result = await response.json() as ResearchResponse
  } catch {
    return unavailable('De backend gaf geen geldig antwoord. Draait de Deal Collega-backend op poort 5070?')
  }

  const providerLabel = providerLabels[result.provider] ?? result.provider
  if (result.status !== 'ok') {
    return unavailable(result.answer, result.status === 'not-configured' ? 'Online zoeken nog niet ingesteld' : 'Online zoeken mislukt')
  }

  const webSources = (result.sources ?? []).filter((source) => /^https?:\/\//i.test(source.url))
  return {
    text: result.answer,
    sources: [],
    webSources,
    origin: 'web',
    responseKind: 'context-answer',
    provenance: `Openbare bronnen (web) · ${providerLabel} · controleer voor gebruik`,
  }
}

function unavailable(text: string, provenance = 'Online zoeken niet beschikbaar'): AssistantReply {
  return { text, sources: [], origin: 'web-unavailable', responseKind: 'instruction-only', provenance }
}
