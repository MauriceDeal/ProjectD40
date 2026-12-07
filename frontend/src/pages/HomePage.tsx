import { ArrowRight, Building2, CalendarClock, CalendarX2, CheckCircle2, Crown, Database, HardDrive, Network, Plus, Search, Sparkles } from 'lucide-react'
import { routeHref } from '../app/router'
import { avatarIndex, contractState, formatDate, initials } from '../components/partners/partnerDisplay'
import { ContractBadge } from '../components/ui/Badge'
import type { Partner360Profile } from '../types/partner'

interface HomePageProps {
  partners: Partner360Profile[]
  isLoading: boolean
  onAddPartner: () => void
}

function percentage(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}% van totaal` : '—'
}

export function HomePage({ partners, isLoading, onAddPartner }: HomePageProps) {
  const count = (category: string) => partners.filter((partner) => partner.category === category).length
  const networkCount = count('Netwerk Partner')
  const premiumCount = count('Premium Partner')
  const missingContractCount = partners.filter((partner) => !partner.contractEndDate).length
  const attention = partners
    .filter((partner) => ['warning', 'danger'].includes(contractState(partner.contractEndDate).tone))
    .sort((a, b) => (a.contractEndDate ?? '').localeCompare(b.contractEndDate ?? ''))

  const metrics = [
    { label: 'Totaal partners', value: partners.length, note: 'in overzicht', icon: Building2, tone: 'brand' },
    { label: 'Netwerk Partners', value: networkCount, note: percentage(networkCount, partners.length), icon: Network, tone: 'teal' },
    { label: 'Premium Partners', value: premiumCount, note: percentage(premiumCount, partners.length), icon: Crown, tone: 'info' },
    { label: 'Contract loopt af', value: attention.length, note: 'verlopen of binnen 90 dagen', icon: CalendarClock, tone: attention.length ? 'warning' : 'neutral' },
    { label: 'Zonder contracteinddatum', value: missingContractCount, note: missingContractCount ? 'aanvullen aanbevolen' : 'alles ingevuld', icon: CalendarX2, tone: missingContractCount ? 'danger' : 'neutral' },
  ] as const

  return <>
    <section className="page-heading">
      <div>
        <p className="eyebrow">Partnerrelaties <span aria-hidden>•</span> Drechtsteden</p>
        <h1 tabIndex={-1}>Overzicht</h1>
        <p className="heading-copy">Een helder beeld van de samenwerkingen die vooruitgaan.</p>
      </div>
      <div className="heading-actions">
        <a className="button button-secondary" href={routeHref({ name: 'partners' })}><Search size={16} aria-hidden /><span>Partner zoeken</span></a>
        <button className="button button-primary" type="button" onClick={onAddPartner}><Plus size={17} aria-hidden /><span>Partner toevoegen</span></button>
      </div>
    </section>

    <section className="metrics" aria-label="Kerncijfers">
      {metrics.map((metric) => { const Icon = metric.icon; return <article className={`metric metric-${metric.tone}`} key={metric.label}>
        <div className="metric-top"><p>{metric.label}</p><span className="metric-icon"><Icon size={17} aria-hidden /></span></div>
        <strong className="tabular">{isLoading ? <span className="skeleton skeleton-number" aria-label="Laden" /> : metric.value}</strong>
        <span className="metric-note">{metric.note}</span>
      </article> })}
    </section>

    <div className="home-grid">
      <section className="home-panel" aria-labelledby="attention-title">
        <header className="home-panel-heading">
          <h2 id="attention-title"><CalendarClock size={17} aria-hidden />Contracten die aandacht vragen</h2>
          <a className="text-action" href={routeHref({ name: 'partners' })}>Alle partners<ArrowRight size={14} aria-hidden /></a>
        </header>
        {isLoading ? <p className="home-panel-empty">Partners worden geladen…</p>
          : attention.length ? <ul className="home-partner-list">
            {attention.slice(0, 6).map((partner) => <li key={partner.id}>
              <a className="home-partner-link" href={routeHref({ name: 'partner', id: partner.id })}>
                <span className={`partner-avatar avatar-${avatarIndex(partner.name)}`} aria-hidden>{initials(partner.name)}</span>
                <span className="partner-row-copy"><strong title={partner.name}>{partner.name}</strong><small>{partner.category}<i aria-hidden>·</i>t/m {formatDate(partner.contractEndDate)}</small></span>
                <ContractBadge contractEndDate={partner.contractEndDate} />
              </a>
            </li>)}
          </ul>
          : <p className="home-panel-empty"><CheckCircle2 size={16} aria-hidden />Geen contracten die binnen 90 dagen aflopen.</p>}
        {attention.length > 6 && <p className="home-panel-more">En nog {attention.length - 6} andere partners met een aflopend contract.</p>}
      </section>

      <section className="home-panel" aria-labelledby="quick-title">
        <header className="home-panel-heading"><h2 id="quick-title">Snel naar</h2></header>
        <nav className="quick-links" aria-label="Snel naar">
          <a className="quick-link" href={routeHref({ name: 'partners' })}><span className="quick-link-icon"><Building2 size={18} aria-hidden /></span><span><strong>Partners</strong><small>Zoeken, filteren, importeren en exporteren</small></span><ArrowRight size={16} aria-hidden /></a>
          <a className="quick-link" href={routeHref({ name: 'assistant' })}><span className="quick-link-icon quick-link-icon-teal"><Sparkles size={18} aria-hidden /></span><span><strong>Deal Collega</strong><small>Sparren over een partner, ook online opzoeken</small></span><ArrowRight size={16} aria-hidden /></a>
          <a className="quick-link" href={routeHref({ name: 'sources' })}><span className="quick-link-icon quick-link-icon-neutral"><Database size={18} aria-hidden /></span><span><strong>Databronnen</strong><small>TRIBE CRM, SharePoint, Microsoft 365 en Copilot</small></span><ArrowRight size={16} aria-hidden /></a>
        </nav>
        <div className="banner banner-info home-banner"><HardDrive size={17} aria-hidden /><span><strong>Lokaal opgeslagen.</strong> Je wijzigingen blijven in deze browser en worden niet gedeeld.</span></div>
      </section>
    </div>
  </>
}
