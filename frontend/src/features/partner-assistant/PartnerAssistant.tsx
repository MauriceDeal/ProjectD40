import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Bot, ExternalLink, FileText, FlaskConical, Globe, Send, Sparkles, UserRound, X } from 'lucide-react'
import { askDealCollega } from '../../services/assistantService'
import { isOnlineQuestion } from '../../services/researchService'
import type { AssistantReply } from '../../services/mockAssistantService'
import type { Partner360Profile } from '../../types/partner'
import { StatusPill } from '../../components/ui/Badge'

interface ChatMessage extends AssistantReply {
  id: string
  role: 'assistant' | 'user'
}

const suggestions = [
  'Wat is de huidige stand van zaken?',
  'Wat is er recent besproken?',
  'Welke acties staan nog open?',
  'Wat is een logische volgende stap?',
  'Hoe kan ik mij voorbereiden op het volgende gesprek?',
  'Welke informatie ontbreekt nog over deze partner?',
]

interface PartnerAssistantProps {
  partner: Partner360Profile
  isOpen: boolean
  onClose: () => void
}

/** Zet platte mocktekst om in alinea's en opsommingen, zonder HTML te interpreteren. */
function StructuredText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={`list-${blocks.length}`}>{list.map((item, index) => <li key={index}>{item}</li>)}</ul>)
    list = []
  }
  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line) { flush(); return }
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/)
    if (bullet) { list.push(bullet[1]); return }
    flush()
    if (/^[^.!?]{2,60}:$/.test(line)) blocks.push(<h5 key={`h-${blocks.length}`}>{line.slice(0, -1)}</h5>)
    else blocks.push(<p key={`p-${blocks.length}`}>{line}</p>)
  })
  flush()
  return <>{blocks}</>
}

export function PartnerAssistant({ partner, isOpen, onClose }: PartnerAssistantProps) {
  const knowledge = {
    openActions: partner.openActions.filter((action) => action.status !== 'Afgerond'),
    documents: partner.documents,
    internalNotes: partner.internalNotes,
  }
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage(partner)])
  const [question, setQuestion] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [thinkingOnline, setThinkingOnline] = useState(false)
  const [searchOnline, setSearchOnline] = useState(false)
  const requestId = useRef(0)
  const onlineSuggestions = [`Wie is ${partner.name}?`, `Wat is er recent in het nieuws over ${partner.name}?`]
  const feedEnd = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isOpen) inputRef.current?.focus()
  }, [isOpen])

  useEffect(() => {
    feedEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, isThinking])

  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`
  }, [question])

  async function sendQuestion(questionText = question) {
    const text = questionText.trim()
    if (!text || isThinking) return

    const currentRequestId = ++requestId.current
    setQuestion('')
    setMessages((current) => [...current, { id: `${currentRequestId}-user`, role: 'user', text, sources: [], responseKind: 'context-answer', provenance: 'Gebruikersinvoer' }])
    setIsThinking(true)
    setThinkingOnline(searchOnline || isOnlineQuestion(text))

    try {
      const reply = await askDealCollega({ partnerId: partner.id, question: text, searchOnline })
      if (requestId.current === currentRequestId) {
        setMessages((current) => [...current, { id: `${currentRequestId}-assistant`, role: 'assistant', ...reply }])
      }
    } catch {
      if (requestId.current === currentRequestId) {
        setMessages((current) => [...current, {
          id: `${currentRequestId}-error`,
          role: 'assistant',
          text: 'Ik kan op dit moment geen antwoord samenstellen. Probeer het zo nog eens.',
          sources: [],
          responseKind: 'instruction-only',
          provenance: 'Antwoord niet beschikbaar',
        }])
      }
    } finally {
      if (requestId.current === currentRequestId) {
        setIsThinking(false)
        window.requestAnimationFrame(() => inputRef.current?.focus())
      }
    }
  }

  function handleComposerKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void sendQuestion()
    }
  }

  return <aside className="assistant-drawer" hidden={!isOpen} role="dialog" aria-modal="false" aria-labelledby="assistant-title">
    <header className="assistant-header">
      <div className="assistant-brand"><span className="assistant-brand-icon"><Sparkles size={17} aria-hidden /></span><div><h2 id="assistant-title">Deal Collega</h2><p><span className="badge badge-warning"><FlaskConical size={12} aria-hidden />Dossier: mock</span><span className="badge badge-info"><Globe size={12} aria-hidden />Web: openbare bronnen</span></p></div></div>
      <button className="assistant-close" type="button" aria-label="Deal Collega sluiten" onClick={onClose}><X size={18} /></button>
    </header>
    <div className="assistant-context">
      <div className="assistant-context-chip"><span className="assistant-context-label">Context</span><strong title={partner.name}>{partner.name}</strong><StatusPill status={partner.status} /></div>
      <details className="assistant-source-details"><summary><FileText size={13} aria-hidden />{knowledge.openActions.length} {knowledge.openActions.length === 1 ? 'actie' : 'acties'} · {knowledge.documents.length} {knowledge.documents.length === 1 ? 'document' : 'documenten'} · {knowledge.internalNotes.length} {knowledge.internalNotes.length === 1 ? 'notitie' : 'notities'}</summary><div className="assistant-source-list"><strong>Open acties</strong>{knowledge.openActions.length ? knowledge.openActions.map((action) => <p key={action.id}>{action.title}</p>) : <p>Geen open acties</p>}<strong>Documenten</strong>{knowledge.documents.length ? knowledge.documents.map((document) => <p key={document.id}>{document.name}</p>) : <p>Geen documenten vastgelegd</p>}<strong>Interne notities</strong>{knowledge.internalNotes.length ? knowledge.internalNotes.map((note) => <p key={note.id}>{note.text}</p>) : <p>Geen interne notities vastgelegd</p>}</div></details>
    </div>
    <div className="assistant-feed" aria-live="polite" aria-label="Gesprek met Deal Collega">
      {messages.map((message) => <article className={`chat-message message-${message.role}`} key={message.id}>
        <span className={`chat-avatar chat-avatar-${message.role}`} aria-hidden>{message.role === 'assistant' ? <Sparkles size={14} /> : <UserRound size={14} />}</span>
        <div className="chat-message-content">
          <div className="chat-speaker">{message.role === 'assistant' ? 'Deal Collega' : 'Jij'}</div>
          {message.role === 'assistant' && message.origin === 'web' && <span className="badge badge-info chat-origin"><Globe size={12} aria-hidden />{message.originLabel ?? 'Openbare bronnen (web)'}</span>}
          {message.role === 'assistant' && message.origin === 'web-unavailable' && <span className="badge badge-neutral chat-origin"><Globe size={12} aria-hidden />Online zoeken</span>}
          <div className={`chat-bubble${message.origin === 'web' ? ' chat-bubble-web' : ''}`}>{message.role === 'assistant' ? <StructuredText text={message.text} /> : <p>{message.text}</p>}</div>
          {message.role === 'assistant' && message.webSources && message.webSources.length > 0 && <div className="chat-web-sources">
            <span className="chat-web-sources-title">Bronnen</span>
            <ol>{message.webSources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer nofollow" title={source.url}><span>{source.title}</span><small>{hostname(source.url)}</small><ExternalLink size={12} aria-hidden /></a></li>)}</ol>
          </div>}
          {message.role === 'assistant' && <div className="chat-meta">{message.sources.length > 0 && <span className="chat-source"><Bot size={12} aria-hidden />{message.sources.join(' · ')}</span>}<span className="chat-provenance">{message.provenance}</span></div>}
        </div>
      </article>)}
      {messages.length === 1 && <div className="suggestion-area"><div className="suggestion-heading">Probeer bijvoorbeeld</div><div className="suggestion-list">{onlineSuggestions.map((suggestion) => <button type="button" className="suggestion-chip suggestion-chip-web" key={suggestion} onClick={() => void sendQuestion(suggestion)} disabled={isThinking}><Globe size={12} aria-hidden />{suggestion}</button>)}{suggestions.map((suggestion) => <button type="button" className="suggestion-chip" key={suggestion} onClick={() => void sendQuestion(suggestion)} disabled={isThinking}>{suggestion}</button>)}</div></div>}
      {isThinking && <div className="chat-message message-assistant"><span className="chat-avatar chat-avatar-assistant" aria-hidden><Sparkles size={14} /></span><div className="chat-message-content"><div className="chat-speaker">Deal Collega</div><div className="chat-bubble"><span className="thinking-indicator" role="status">{thinkingOnline ? 'Zoekt online in openbare bronnen' : 'Denkt mee'} <i /><i /><i /></span></div></div></div>}
      <div ref={feedEnd} />
    </div>
    <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); void sendQuestion() }}>
      <label className={`online-toggle${searchOnline ? ' is-on' : ''}`} title="Alleen de partnernaam, regio en je vraag gaan naar de online zoekbron">
        <input type="checkbox" checked={searchOnline} onChange={(event) => setSearchOnline(event.target.checked)} disabled={isThinking} />
        <Globe size={13} aria-hidden />Zoek ook online
      </label>
      <div className="assistant-composer-row">
        <textarea ref={inputRef} rows={1} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder={searchOnline ? `Zoek online over ${partner.name}…` : `Vraag iets over ${partner.name}…`} aria-label="Stel een vraag aan Deal Collega" disabled={isThinking} />
        <button type="submit" aria-label="Vraag versturen" title="Versturen (Enter)" disabled={!question.trim() || isThinking}><Send size={16} /></button>
      </div>
    </form>
    <footer className="assistant-disclaimer">Dossiervragen: mockgegevens uit dit profiel. Webvragen (“wie is…”, nieuws, website) en “Zoek ook online”: openbare bronnen via de backend; alleen naam, regio en vraag gaan mee. Enter = versturen · Shift+Enter = nieuwe regel.</footer>
  </aside>
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function welcomeMessage(partner: Partner360Profile): ChatMessage {
  return {
    id: `welcome-${partner.id}`,
    role: 'assistant',
    text: `Hoi, ik ben Deal Collega. Ik denk met je mee over ${partner.name}, op basis van het dossier in Partner 360. Vraag je “wie is…”, naar nieuws of de website, dan zoek ik online in openbare bronnen en noem ik de bronnen. Waar wil je op inzoomen?`,
    sources: ['Geselecteerd partnerprofiel'],
    responseKind: 'context-answer',
    provenance: 'Geselecteerd Partner 360 mock/demo-profiel',
  }
}
