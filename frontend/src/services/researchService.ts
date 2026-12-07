import type { AssistantReply, WebSource } from './mockAssistantService'

/**
 * Online partneronderzoek via de backend (POST /api/research).
 * Privacyregel: alleen partnernaam, regio en vraag gaan mee. Interne notities, contactpersonen,
 * contractwaarden en documenten blijven lokaal en worden hier nooit meegestuurd.
 */
export interface ResearchRequest {
  /** Optioneel: alleen als de vraag over één partner gaat. */
  partnerName?: string
  region?: string
  question: string
  /** Entra-token van de ingelogde medewerker; nodig voor Copilot (wordt ingevuld zodra Entra-login er is). */
  accessToken?: string
}

interface ResearchResponse {
  status: 'ok' | 'not-configured' | 'sign-in-required' | 'refused' | 'error'
  provider: string
  answer: string
  sources: WebSource[]
}

const providerLabels: Record<string, string> = {
  claude: 'Claude met webzoeken',
  copilot: 'Microsoft 365 Copilot',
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
      headers: {
        'Content-Type': 'application/json',
        ...(request.accessToken ? { Authorization: `Bearer ${request.accessToken}` } : {}),
      },
      body: JSON.stringify({
        partnerName: request.partnerName || undefined,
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
    const label = result.status === 'not-configured'
      ? 'Online zoeken nog niet ingesteld'
      : result.status === 'sign-in-required' ? 'Inloggen met Deal-account nodig' : 'Online zoeken mislukt'
    return unavailable(result.answer, label)
  }

  const webSources = (result.sources ?? []).filter((source) => /^https?:\/\//i.test(source.url))
  return {
    text: result.answer,
    sources: [],
    webSources,
    origin: 'web',
    // Copilot kan naast het web ook Microsoft 365-bronnen van Deal gebruiken; dat maken we zichtbaar.
    originLabel: result.provider === 'copilot' ? 'Copilot · web en Deal-bronnen' : 'Openbare bronnen (web)',
    responseKind: 'context-answer',
    provenance: `${providerLabel} · controleer voor gebruik`,
  }
}

function unavailable(text: string, provenance = 'Online zoeken niet beschikbaar'): AssistantReply {
  return { text, sources: [], origin: 'web-unavailable', responseKind: 'instruction-only', provenance }
}
