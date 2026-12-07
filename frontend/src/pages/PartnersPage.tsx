import type { RefObject } from 'react'
import { AlertTriangle, ChevronRight, Download, FileUp, Info, Plus, Search, SearchX, UserRound, X } from 'lucide-react'
import { routeHref } from '../app/router'
import { avatarIndex, formatDate, initials } from '../components/partners/partnerDisplay'
import { ContractBadge, StatusPill } from '../components/ui/Badge'
import type { Partner360Profile } from '../types/partner'
import { partnerFilters, type PartnerFilter } from './partnerFilters'


interface PartnersPageProps {
  partners: Partner360Profile[]
  visiblePartners: Partner360Profile[]
  isLoading: boolean
  loadError: boolean
  query: string
  onQueryChange: (query: string) => void
  activeFilter: PartnerFilter
  onFilterChange: (filter: PartnerFilter) => void
  onClearFilters: () => void
  searchRef: RefObject<HTMLInputElement | null>
  onAddPartner: () => void
  onImport: () => void
  onExport: () => void
}

export function PartnersPage({ partners, visiblePartners, isLoading, loadError, query, onQueryChange, activeFilter, onFilterChange, onClearFilters, searchRef, onAddPartner, onImport, onExport }: PartnersPageProps) {
  const hasActiveFilters = query.trim() !== '' || activeFilter !== 'Alle partners'
  const counts = new Map<string, number>()
  partners.forEach((partner) => counts.set(partner.category, (counts.get(partner.category) ?? 0) + 1))

  return <>
    <section className="page-heading">
      <div>
        <p className="eyebrow">Partnerrelaties <span aria-hidden>•</span> Drechtsteden</p>
        <h1 tabIndex={-1}>Partners</h1>
        <p className="heading-copy">Zoek een partner en open het Partner 360-profiel.</p>
      </div>
      <div className="heading-actions">
        <button className="button button-secondary" type="button" onClick={onExport} disabled={!visiblePartners.length}><Download size={16} aria-hidden /><span>Exporteren</span></button>
        <button className="button button-secondary" type="button" onClick={onImport}><FileUp size={16} aria-hidden /><span>Importeren</span></button>
        <button className="button button-primary" type="button" onClick={onAddPartner}><Plus size={17} aria-hidden /><span>Partner toevoegen</span></button>
      </div>
    </section>

    <details className="import-help page-help">
      <summary><Info size={15} aria-hidden />Hoe werkt importeren?</summary>
      <p>Importeer CSV of Excel (.xlsx, eerste tabblad). De kolom <strong>Partner</strong> is verplicht; Sector, Regio, Status, Contactpersoon, E-mail, Telefoon, Eigenaar, Jaarwaarde, Contract einddatum en Samenvatting zijn optioneel. Bestaande partnernamen worden overgeslagen en nooit overschreven.</p>
    </details>

    <section className="directory-section" aria-labelledby="directory-title">
      <div className="directory-toolbar">
        <div className="toolbar-title"><h2 id="directory-title">Partner 360</h2><span className="record-count tabular" aria-live="polite">{visiblePartners.length} van {partners.length}</span></div>
        <div className="toolbar-controls">
          <label className="search-box"><Search size={16} aria-hidden /><input ref={searchRef} type="search" placeholder="Zoek op partner, contact of eigenaar" value={query} onChange={(event) => onQueryChange(event.target.value)} aria-label="Zoek partner, contact of eigenaar" /><kbd aria-hidden>Ctrl K</kbd></label>
          {hasActiveFilters && <button className="button button-ghost" type="button" onClick={onClearFilters}><X size={15} aria-hidden />Wissen</button>}
        </div>
      </div>
      <div className="filter-tabs" role="group" aria-label="Filter partners op type">
        {partnerFilters.map((filter) => {
          const count = filter === 'Alle partners' ? partners.length : counts.get(filter) ?? 0
          return <button className={activeFilter === filter ? 'filter-tab is-active' : 'filter-tab'} type="button" aria-pressed={activeFilter === filter} key={filter} onClick={() => onFilterChange(filter)}>{filter}<span className="tab-count tabular">{count}</span></button>
        })}
      </div>
      <div className="partner-list partner-list-page" aria-label="Partners" aria-busy={isLoading}>
        {isLoading ? Array.from({ length: 6 }, (_, index) => <div className="partner-row partner-row-skeleton" key={index} aria-hidden><span className="skeleton skeleton-avatar" /><span className="partner-row-copy"><span className="skeleton skeleton-line" /><span className="skeleton skeleton-line short" /></span></div>)
          : loadError ? <div className="empty-state"><span className="empty-icon empty-icon-danger"><AlertTriangle size={22} aria-hidden /></span><strong>Partners niet beschikbaar</strong><span>De partnergegevens konden niet worden geladen. Ververs de pagina of controleer de lokale opslag.</span></div>
          : visiblePartners.length ? visiblePartners.map((partner) => <a className="partner-row" href={routeHref({ name: 'partner', id: partner.id })} key={partner.id}>
              <span className={`partner-avatar avatar-${avatarIndex(partner.name)}`} aria-hidden>{initials(partner.name)}</span>
              <span className="partner-row-copy">
                <strong title={partner.name}>{partner.name}</strong>
                <small>{partner.category}<i aria-hidden>·</i>{partner.contractEndDate ? `t/m ${formatDate(partner.contractEndDate)}` : 'Geen einddatum'}</small>
                <small className="partner-row-owner"><UserRound size={11} aria-hidden />{partner.owner}</small>
              </span>
              <span className="partner-row-badges"><StatusPill status={partner.status} /><ContractBadge contractEndDate={partner.contractEndDate} /></span>
              <ChevronRight className="row-chevron" size={16} aria-hidden />
            </a>)
          : <div className="empty-state"><span className="empty-icon"><SearchX size={22} aria-hidden /></span><strong>Geen partners gevonden</strong><span>{query.trim() ? <>Niets gevonden voor “{query.trim()}”{activeFilter !== 'Alle partners' && <> binnen {activeFilter}</>}.</> : <>Er zijn nog geen partners van het type {activeFilter}.</>}</span>{hasActiveFilters && <button className="button button-secondary" type="button" onClick={onClearFilters}>Zoekopdracht en filters wissen</button>}</div>}
      </div>
      {!loadError && !isLoading && <div className="partner-list-footer"><button className="add-inline" type="button" onClick={onAddPartner}><span aria-hidden><Plus size={15} /></span>Partner toevoegen</button></div>}
    </section>
  </>
}
