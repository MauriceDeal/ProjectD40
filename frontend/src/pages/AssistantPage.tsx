import { DealAssistant } from '../features/deal-assistant/DealAssistant'
import type { Partner360Profile } from '../types/partner'

interface AssistantPageProps {
  partners: Partner360Profile[]
  isLoading: boolean
  /** Vooraf ingevulde vraag uit de link (#/assistent?vraag=…). */
  question?: string
}

/** Deal Collega als losse chatbot: één gesprek voor alle vragen, niet per partner. */
export function AssistantPage({ partners, isLoading, question }: AssistantPageProps) {
  return <div className="assistant-page">
    <DealAssistant key={question ?? ''} partners={partners} isLoading={isLoading} initialQuestion={question} />
  </div>
}
