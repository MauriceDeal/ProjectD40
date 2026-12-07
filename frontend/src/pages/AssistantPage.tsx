import { useMemo, useState } from 'react'
import { ArrowLeft, Search, Sparkles } from 'lucide-react'
import { routeHref } from '../app/router'
import { avatarIndex, initials } from '../components/partners/partnerDisplay'
import { PartnerAssistant } from '../features/partner-assistant/PartnerAssistant'
import type { Partner360Profile } from '../types/partner'

interface AssistantPageProps {
  partners: Partner360Profile[]
  partnerId?: string
  isLoading: boolean
}

export function AssistantPage({ partners, partnerId, isLoading }: AssistantPageProps) {
  const [query, setQuery] = useState('')
  const partner = partners.find((item) => item.id === partnerId)
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('nl-NL')
    return term ? partners.filter((item) => item.name.toLocaleLowerCase('nl-NL').includes(term)) : partners
  }, [partners, query])

  return <div className={`assistant-page${partner ? ' has-partner' : ''}`}>
    <aside className="assistant-picker" aria-labelledby="picker-title">
      <div className="assistant-picker-heading">
        <h1 id="picker-title" tabIndex={-1}><Sparkles size={18} aria-hidden />Deal Collega</h1>
        <p>Kies een partner om over te sparren.</p>
        <label className="search-box"><Search size={16} aria-hidden /><input type="search" placeholder="Zoek partner" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Zoek partner om over te sparren" /></label>
      </div>
      <nav className="assistant-picker-list" aria-label="Partners">
        {isLoading ? <p className="home-panel-empty">Partners worden geladen…</p>
          : visible.length ? visible.map((item) => <a key={item.id} className={item.id === partner?.id ? 'picker-row is-selected' : 'picker-row'} href={routeHref({ name: 'assistant', id: item.id })} aria-current={item.id === partner?.id ? 'page' : undefined}>
            <span className={`partner-avatar avatar-${avatarIndex(item.name)}`} aria-hidden>{initials(item.name)}</span>
            <span className="partner-row-copy"><strong title={item.name}>{item.name}</strong><small>{item.category}</small></span>
          </a>)
          : <p className="home-panel-empty">Geen partner gevonden voor “{query.trim()}”.</p>}
      </nav>
    </aside>

    <div className="assistant-main">
      {partner ? <>
        <a className="back-link assistant-back" href={routeHref({ name: 'assistant' })}><ArrowLeft size={15} aria-hidden />Andere partner</a>
        <PartnerAssistant key={partner.id} partner={partner} profileHref={routeHref({ name: 'partner', id: partner.id })} />
      </> : <div className="detail-empty assistant-empty">
        <span className="empty-icon"><Sparkles size={22} aria-hidden /></span>
        <strong>{partnerId && !isLoading ? 'Partner niet gevonden' : 'Kies een partner'}</strong>
        <span>Deal Collega beantwoordt vragen over het dossier en zoekt online naar openbare informatie, zoals “Wie is deze partner?”.</span>
      </div>}
    </div>
  </div>
}
