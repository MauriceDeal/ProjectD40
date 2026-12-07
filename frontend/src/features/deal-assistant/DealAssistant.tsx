import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Bot, Building2, ExternalLink, Globe, Mail, RotateCcw, Send, Sparkles, UserRound } from 'lucide-react'
import { askDealAssistant } from '../../services/dealAssistantService'
import type { AssistantReply } from '../../services/mockAssistantService'
import { routeHref } from '../../app/router'
import type { Partner360Profile } from '../../types/partner'

interface ChatMessage extends AssistantReply {
  id: string
  role: 'assistant' | 'user'
}

type BackendStatus = { provider: string; configured: boolean } | 'offline' | 'loading'

interface DealAssistantProps {
  partners: Partner360Profile[]
  isLoading: boolean
  /** Vooraf ingevulde vraag, bijv. vanaf een partnerpagina. */
  initialQuestion?: string
}

const storageKey = 'deal-collega:chat'

/** Zet platte tekst om in alinea's, kopjes en opsommingen, zonder HTML te interpreteren. */
function StructuredText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={`list-${blocks.length}`}>{list.map((item, index) => <li key={index}>{item}</li>)}</ul>)
    list = []
  }
  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim().replace(/^#+\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1')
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

function welcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    text: 'Hoi, ik ben Deal Collega. Stel me elke vraag over of rond Deal: over partners, contracten, de regio of Deal zelf.\n\nIk kies per vraag de beste bron: wat collega’s in Partner 360 hebben ingevoerd, openbare informatie online, en straks ook SharePoint, Outlook en Teams van Deal via Copilot. Ik vermeld altijd waar het antwoord vandaan komt.',
    sources: [],
    origin: 'profile',
    responseKind: 'context-answer',
    provenance: 'Deal Collega',
  }
}

function loadMessages(): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]') as ChatMessage[]
    return Array.isArray(saved) && saved.length ? saved : [welcomeMessage()]
  } catch {
    return [welcomeMessage()]
  }
}

export function DealAssistant({ partners, isLoading, initialQuestion }: DealAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages)
  const [question, setQuestion] = useState(initialQuestion ?? '')
  const [isThinking, setIsThinking] = useState(false)
  const [searchOnline, setSearchOnline] = useState(false)
  const [backend, setBackend] = useState<BackendStatus>('loading')
  const requestId = useRef(messages.length)
  const feedRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const examplePartner = partners[0]?.name ?? 'een partner'
  const suggestions = [
    { text: 'Welke contracten lopen binnenkort af?', source: 'Partner 360' },
    { text: 'Hoeveel partners hebben we per type?', source: 'Partner 360' },
    { text: `Welke acties staan open bij ${examplePartner}?`, source: 'Partner 360' },
    { text: `Wie is ${examplePartner}?`, source: 'Web' },
    { text: 'Wat is er recent in het nieuws over de Drechtsteden?', source: 'Web' },
    { text: 'Welke mails heb ik deze week over partnerevenementen gehad?', source: 'Outlook' },
  ]

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
    const controller = new AbortController()
    fetch('/api/research/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ provider: string; configured: boolean }> : Promise.reject(new Error('offline')))
      .then(setBackend)
      .catch(() => { if (!controller.signal.aborted) setBackend('offline') })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-60))) } catch { /* opslag vol of uit: gesprek blijft alleen in beeld */ }
    const feed = feedRef.current
    if (feed) feed.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' })
  }, [messages, isThinking])

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`
  }, [question])

  async function sendQuestion(questionText = question) {
    const text = questionText.trim()
    if (!text || isThinking || isLoading) return

    const currentRequestId = ++requestId.current
    setQuestion('')
    setMessages((current) => [...current, { id: `${currentRequestId}-user`, role: 'user', text, sources: [], responseKind: 'context-answer', provenance: 'Gebruikersinvoer' }])
    setIsThinking(true)

    try {
      const reply = await askDealAssistant({ question: text, partners, searchOnline })
      if (requestId.current === currentRequestId) setMessages((current) => [...current, { id: `${currentRequestId}-assistant`, role: 'assistant', ...reply }])
    } catch {
      if (requestId.current === currentRequestId) {
        setMessages((current) => [...current, { id: `${currentRequestId}-error`, role: 'assistant', text: 'Ik kan op dit moment geen antwoord samenstellen. Probeer het zo nog eens.', sources: [], responseKind: 'instruction-only', provenance: 'Antwoord niet beschikbaar' }])
      }
    } finally {
      if (requestId.current === currentRequestId) {
        setIsThinking(false)
        window.requestAnimationFrame(() => inputRef.current?.focus())
      }
    }
  }

  function newConversation() {
    requestId.current += 1
    setIsThinking(false)
    setMessages([welcomeMessage()])
    inputRef.current?.focus()
  }

  function handleComposerKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void sendQuestion()
    }
  }

  const provider = backend === 'loading' || backend === 'offline' ? 'none' : backend.provider
  const sourceStates = [
    { label: 'Partner 360', icon: Building2, state: 'Actief', live: true, title: 'Wat collega’s in deze app hebben ingevoerd (lokaal, demodata)' },
    { label: 'Web', icon: Globe, state: provider === 'claude' || provider === 'copilot' ? 'Actief' : backend === 'offline' ? 'Backend uit' : 'Nog niet ingesteld', live: provider === 'claude' || provider === 'copilot', title: 'Openbare informatie online' },
    { label: 'SharePoint · Outlook · Teams', icon: Mail, state: provider === 'copilot' ? 'Via Copilot' : 'Via Copilot, nog niet gekoppeld', live: provider === 'copilot', title: 'Microsoft 365 van Deal, met de rechten van de ingelogde medewerker' },
  ]

  return <section className="assistant-panel" aria-labelledby="assistant-title">
    <header className="assistant-header">
      <div className="assistant-brand"><span className="assistant-brand-icon"><Sparkles size={17} aria-hidden /></span><div><h1 id="assistant-title" tabIndex={-1}>Deal Collega</h1><p>Je digitale collega voor alle vragen over en rond Deal</p></div></div>
      <button className="button button-secondary compact-button" type="button" onClick={newConversation} disabled={messages.length <= 1 && !isThinking}><RotateCcw size={14} aria-hidden />Nieuw gesprek</button>
    </header>
    <ul className="assistant-sources" aria-label="Bronnen van Deal Collega">
      {sourceStates.map((source) => { const Icon = source.icon; return <li key={source.label} className={source.live ? 'is-live' : ''} title={source.title}><Icon size={13} aria-hidden /><strong>{source.label}</strong><span>{source.state}</span></li> })}
    </ul>
    <div className="assistant-feed" ref={feedRef} aria-live="polite" aria-label="Gesprek met Deal Collega">
      {messages.map((message) => <article className={`chat-message message-${message.role}`} key={message.id}>
        <span className={`chat-avatar chat-avatar-${message.role}`} aria-hidden>{message.role === 'assistant' ? <Sparkles size={14} /> : <UserRound size={14} />}</span>
        <div className="chat-message-content">
          <div className="chat-speaker">{message.role === 'assistant' ? 'Deal Collega' : 'Jij'}</div>
          {message.role === 'assistant' && message.id !== 'welcome' && <div className="chat-badges">
            {message.origin === 'web' && <span className="badge badge-info"><Globe size={12} aria-hidden />{message.originLabel ?? 'Openbare bronnen (web)'}</span>}
            {message.origin === 'web-unavailable' && <span className="badge badge-neutral"><Globe size={12} aria-hidden />Online / Microsoft 365</span>}
            {message.origin === 'profile' && <span className="badge badge-success"><Building2 size={12} aria-hidden />Partner 360</span>}
            {message.aboutPartner && <a className="badge badge-neutral chat-partner-link" href={routeHref({ name: 'partner', id: message.aboutPartner.id })}>Over: {message.aboutPartner.name}</a>}
          </div>}
          <div className={`chat-bubble${message.origin === 'web' ? ' chat-bubble-web' : ''}`}>{message.role === 'assistant' ? <StructuredText text={message.text} /> : <p>{message.text}</p>}</div>
          {message.role === 'assistant' && message.webSources && message.webSources.length > 0 && <div className="chat-web-sources">
            <span className="chat-web-sources-title">Bronnen</span>
            <ol>{message.webSources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer nofollow" title={source.url}><span>{source.title}</span><small>{hostname(source.url)}</small><ExternalLink size={12} aria-hidden /></a></li>)}</ol>
          </div>}
          {message.role === 'assistant' && message.id !== 'welcome' && <div className="chat-meta">{message.sources.length > 0 && <span className="chat-source"><Bot size={12} aria-hidden />{message.sources.join(' · ')}</span>}<span className="chat-provenance">{message.provenance}</span></div>}
        </div>
      </article>)}
      {messages.length === 1 && <div className="suggestion-area"><div className="suggestion-heading">Probeer bijvoorbeeld</div><div className="suggestion-list">{suggestions.map((suggestion) => <button type="button" className={`suggestion-chip${suggestion.source === 'Partner 360' ? '' : ' suggestion-chip-web'}`} key={suggestion.text} onClick={() => void sendQuestion(suggestion.text)} disabled={isThinking || isLoading}>{suggestion.source === 'Web' ? <Globe size={12} aria-hidden /> : suggestion.source === 'Outlook' ? <Mail size={12} aria-hidden /> : <Building2 size={12} aria-hidden />}{suggestion.text}</button>)}</div></div>}
      {isThinking && <div className="chat-message message-assistant"><span className="chat-avatar chat-avatar-assistant" aria-hidden><Sparkles size={14} /></span><div className="chat-message-content"><div className="chat-speaker">Deal Collega</div><div className="chat-bubble"><span className="thinking-indicator" role="status">Zoekt het beste antwoord <i /><i /><i /></span></div></div></div>}
    </div>
    <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); void sendQuestion() }}>
      <label className={`online-toggle${searchOnline ? ' is-on' : ''}`} title="Sla Partner 360 over en zoek direct online en in Microsoft 365. Alleen je vraag (en eventueel een partnernaam) gaat mee.">
        <input type="checkbox" checked={searchOnline} onChange={(event) => setSearchOnline(event.target.checked)} disabled={isThinking} />
        <Globe size={13} aria-hidden />Zoek online en in Microsoft 365
      </label>
      <div className="assistant-composer-row">
        <textarea ref={inputRef} rows={1} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder={isLoading ? 'Partners worden geladen…' : 'Stel een vraag over of rond Deal…'} aria-label="Stel een vraag aan Deal Collega" disabled={isThinking} />
        <button type="submit" aria-label="Vraag versturen" title="Versturen (Enter)" disabled={!question.trim() || isThinking || isLoading}><Send size={16} /></button>
      </div>
    </form>
    <footer className="assistant-disclaimer">Antwoorden kunnen onjuist zijn: controleer voor gebruik. Interne dossiergegevens blijven in Partner 360; naar online bronnen gaat alleen je vraag. Enter = versturen · Shift+Enter = nieuwe regel.</footer>
  </section>
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
