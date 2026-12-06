import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { AlertTriangle, ArrowUpRight, BarChart3, Building2, CalendarClock, CalendarX2, ChevronRight, CircleHelp, Crown, Database, Download, FileUp, HardDrive, Info, Network, Plus, Search, SearchX, Sparkles, Users, X } from 'lucide-react'
import { createPartner360Profile, getPartner360Profiles, registerPartner360Profile } from './services/partner360Service'
import { getSavedProfiles, saveProfile, saveProfiles } from './services/localProfileStorage'
import { readPartnerFile, type ImportedPartner } from './services/partnerImportService'
import { PartnerAssistant } from './features/partner-assistant/PartnerAssistant'
import { Partner360Workspace } from './features/partner360/Partner360Workspace'
import { dataSourceIds, dataSources, getApplicationDataDescription, getApplicationDataLabel } from './config/dataSources'
import { ContractBadge, StatusPill } from './components/ui/Badge'
import { ToastRegion } from './components/ui/Toast'
import { useToasts } from './components/ui/useToasts'
import { useEscapeKey } from './components/ui/useEscapeKey'
import { avatarIndex, contractState, formatDate, initials } from './components/partners/partnerDisplay'
import type { Partner, Partner360Profile } from './types/partner'
import type { PartnerContact } from './types/contact'
import './App.css'

const filters = ['Alle partners', 'Netwerk Partner', 'Premium Partner', 'Exclusive Partner', 'Groei Partner', 'Logo Partner'] as const
type PartnerFilter = (typeof filters)[number]

type Partner360Event = { action: 'open-assistant' }

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

function percentage(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}% van totaal` : '—'
}

function App() {
  const [partners, setPartners] = useState<Partner360Profile[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<PartnerFilter>('Alle partners')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [isAssistantOpen, setIsAssistantOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState('Zakelijke dienstverlening')
  const [newRegion, setNewRegion] = useState('Drechtsteden')
  const [newOwner, setNewOwner] = useState('Maurice van Alten')
  const [newSummary, setNewSummary] = useState('')
  const [newContactName, setNewContactName] = useState('')
  const [newContactEmail, setNewContactEmail] = useState('')
  const [newContactPhone, setNewContactPhone] = useState('')
  const [newContractEndDate, setNewContractEndDate] = useState('')
  const [newAnnualValue, setNewAnnualValue] = useState('')
  const [storageError, setStorageError] = useState('')
  const importInput = useRef<HTMLInputElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const { toasts, notify, dismiss } = useToasts()

  const visiblePartners = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('nl-NL')
    return partners.filter((partner) => {
      const contacts = partner.contacts.map((contact) => contact.name).join(' ')
      const matchesType = activeFilter === 'Alle partners' || partner.category === activeFilter
      const text = `${partner.name} ${partner.category} ${partner.owner} ${partner.contractEndDate ?? ''} ${contacts}`.toLocaleLowerCase('nl-NL')
      return matchesType && text.includes(term)
    })
  }, [activeFilter, partners, query])
  const filterCounts = useMemo(() => {
    const counts = new Map<string, number>()
    partners.forEach((partner) => counts.set(partner.category, (counts.get(partner.category) ?? 0) + 1))
    return counts
  }, [partners])
  const selectedPartner = visiblePartners.find((partner) => partner.id === selectedId) ?? visiblePartners[0]
  const networkCount = filterCounts.get('Netwerk Partner') ?? 0
  const premiumCount = filterCounts.get('Premium Partner') ?? 0
  const missingContractCount = partners.filter((partner) => !partner.contractEndDate).length
  const expiringCount = partners.filter((partner) => {
    const tone = contractState(partner.contractEndDate).tone
    return tone === 'warning' || tone === 'danger'
  }).length
  const hasActiveFilters = query.trim() !== '' || activeFilter !== 'Alle partners'
  const closeAddModal = useCallback(() => setIsAddOpen(false), [])
  useEscapeKey(isAddOpen, closeAddModal)

  useEffect(() => {
    getPartner360Profiles()
      .then(setPartners)
      .catch((error: unknown) => {
        setLoadError(true)
        setStorageError(error instanceof Error ? error.message : 'Partnergegevens konden niet worden geladen.')
      })
      .finally(() => setIsLoading(false))
  }, [])

  useEffect(() => {
    function scrollToPartnerOverview() {
      if (window.location.hash === '#partner-overview') {
        document.getElementById('partner-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    scrollToPartnerOverview()
    window.addEventListener('hashchange', scrollToPartnerOverview)
    return () => window.removeEventListener('hashchange', scrollToPartnerOverview)
  }, [])

  useEffect(() => {
    function handlePartner360Event(event: Event) {
      const detail = (event as CustomEvent<Partner360Event>).detail
      if (detail.action === 'open-assistant') setIsAssistantOpen(true)
    }

    window.addEventListener('deal-collega:partner360', handlePartner360Event)
    return () => window.removeEventListener('deal-collega:partner360', handlePartner360Event)
  }, [])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  function persistProfile(profile: Partner360Profile): boolean {
    try {
      saveProfile(profile)
      registerPartner360Profile(profile)
      setPartners((current) => current.map((item) => item.id === profile.id ? profile : item))
      setStorageError('')
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'De wijziging kon niet lokaal worden opgeslagen.'
      setStorageError(message)
      notify(message, 'danger')
      return false
    }
  }

  function updateProfile(profile: Partner360Profile, successMessage = 'Wijziging lokaal opgeslagen'): boolean {
    const saved = persistProfile(profile)
    if (saved) notify(successMessage)
    return saved
  }

  function selectPartner(id: string) {
    setSelectedId(id)
    if (window.matchMedia('(max-width: 900px)').matches) {
      window.requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  function clearFilters() {
    setQuery('')
    setActiveFilter('Alle partners')
    searchInput.current?.focus()
  }

  function exportPartners() {
    const rows = [['Partner', 'Partnertype', 'Contract einddatum'], ...visiblePartners.map((partner) => [partner.name, partner.category, partner.contractEndDate ? formatDate(partner.contractEndDate) : '',])]
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'deal-collega-partners.csv'
    link.click()
    URL.revokeObjectURL(url)
    notify(`${visiblePartners.length} ${visiblePartners.length === 1 ? 'partner' : 'partners'} geëxporteerd naar CSV`)
  }

  function addPartner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newName.trim()
    if (!name || !newCategory.trim()) return
    const today = todayIsoDate()
    const id = `local-${crypto.randomUUID()}`
    const partner: Partner = {
      id, name, category: newCategory.trim(), region: newRegion.trim() || 'Niet opgegeven', status: 'In gesprek',
      owner: newOwner.trim() || 'Nog niet toegewezen', annualValue: newAnnualValue.trim() || 'Nog te bepalen',
      contractEndDate: newContractEndDate || undefined, lastUpdated: today,
      summary: newSummary.trim() || 'Geen samenvatting toegevoegd.',
    }
    const contacts: PartnerContact[] = newContactName.trim() ? [{
      id: `${id}-contact`, partnerId: id, name: newContactName.trim(), role: 'Contactpersoon',
      email: newContactEmail.trim(), phone: newContactPhone.trim(), isPrimary: true,
    }] : []
    const profile = createPartner360Profile(partner, {
      contacts,
      activities: [{ id: `${id}-activity`, partnerId: id, contactId: contacts[0]?.id ?? '', date: today, title: 'Partner toegevoegd', description: 'Toegevoegd via het partnerformulier.' }],
      openActions: [],
      documents: [],
      internalNotes: [],
      microsoft365Information: [],
    })
    if (!persistProfile(profile)) return
    setPartners((current) => [profile, ...current])
    setSelectedId(profile.id)
    setActiveFilter('Alle partners')
    setQuery('')
    setNewName('')
    setNewCategory('Zakelijke dienstverlening')
    setNewRegion('Drechtsteden')
    setNewOwner('Maurice van Alten')
    setNewSummary('')
    setNewContactName('')
    setNewContactEmail('')
    setNewContactPhone('')
    setNewContractEndDate('')
    setNewAnnualValue('')
    setIsAddOpen(false)
    notify(`${name} is toegevoegd en lokaal opgeslagen`)
  }

  function createImportedProfile(item: ImportedPartner, today: string): Partner360Profile {
    const id = `import-${crypto.randomUUID()}`
    const contact = item.contactName ? {
      id: `${id}-contact`, partnerId: id, name: item.contactName, role: 'Contactpersoon',
      email: item.contactEmail, phone: item.contactPhone, isPrimary: true,
    } : undefined
    const partner: Partner = {
      id, name: item.name, category: item.category, region: item.region, status: item.status,
      owner: item.owner, annualValue: item.annualValue, contractEndDate: normalizeDate(item.contractEndDate),
      lastUpdated: today, summary: item.summary,
    }
    return createPartner360Profile(partner, {
      contacts: contact ? [contact] : [],
      activities: [],
      openActions: [],
      documents: [],
      internalNotes: [],
      microsoft365Information: [],
    })
  }

  async function importPartners(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = await readPartnerFile(file)
      const today = todayIsoDate()
      const knownNames = new Set(partners.map((profile) => profile.name.trim().toLocaleLowerCase('nl-NL')))
      const additions = imported.flatMap((item) => {
        const key = item.name.trim().toLocaleLowerCase('nl-NL')
        if (knownNames.has(key)) return []
        knownNames.add(key)
        return [createImportedProfile(item, today)]
      })
      const skipped = imported.length - additions.length
      if (!additions.length) {
        notify(`Geen nieuwe partners gevonden in ${file.name}; ${skipped} bestaande ${skipped === 1 ? 'naam is' : 'namen zijn'} overgeslagen.`, 'info')
        return
      }
      saveProfiles([...getSavedProfiles(), ...additions])
      additions.forEach(registerPartner360Profile)
      setPartners((current) => [...additions, ...current])
      setSelectedId(additions[0].id)
      setActiveFilter('Alle partners')
      setQuery('')
      notify(`${additions.length} ${additions.length === 1 ? 'partner' : 'partners'} geïmporteerd${skipped ? ` · ${skipped} bestaande ${skipped === 1 ? 'naam' : 'namen'} overgeslagen` : ''}`)
      setStorageError('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Het bestand kon niet worden geïmporteerd.'
      setStorageError(message)
      notify(message, 'danger')
    }
  }

  function normalizeDate(value: string): string | undefined {
    if (!value) return undefined
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
    const dayFirst = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)
    if (dayFirst) return `${dayFirst[3]}-${dayFirst[2].padStart(2, '0')}-${dayFirst[1].padStart(2, '0')}`
    return value
  }

  const metrics = [
    { label: 'Totaal partners', value: partners.length, note: 'in overzicht', icon: Building2, tone: 'brand' },
    { label: 'Netwerk Partners', value: networkCount, note: percentage(networkCount, partners.length), icon: Network, tone: 'teal' },
    { label: 'Premium Partners', value: premiumCount, note: percentage(premiumCount, partners.length), icon: Crown, tone: 'info' },
    { label: 'Contract loopt af', value: expiringCount, note: 'verlopen of binnen 90 dagen', icon: CalendarClock, tone: expiringCount ? 'warning' : 'neutral' },
    { label: 'Zonder contracteinddatum', value: missingContractCount, note: missingContractCount ? 'aanvullen aanbevolen' : 'alles ingevuld', icon: CalendarX2, tone: missingContractCount ? 'danger' : 'neutral' },
  ] as const

  return <div className="app-shell">
    <a className="skip-link" href="#partner-overview">Direct naar partneroverzicht</a>
    <aside className="side-rail" aria-label="Hoofdnavigatie">
      <a className="brand-mark" href="#partners" aria-label="Deal Collega 40"><span>DC</span><small>40</small></a>
      <nav className="rail-nav">
        <a className="rail-button is-current" href="#partner-overview" aria-current="page"><Building2 size={20} aria-hidden /><span>Partners</span></a>
        <button className="rail-button" type="button" onClick={() => document.getElementById('partner-contacts')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Users size={20} aria-hidden /><span>Relaties</span></button>
        <button className="rail-button" type="button" onClick={() => document.getElementById('partner-insights')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><BarChart3 size={20} aria-hidden /><span>Inzichten</span></button>
      </nav>
      <div className="rail-spacer" />
      <a className="rail-button" href="#data-sources"><CircleHelp size={20} aria-hidden /><span>Bronnen</span></a>
      <div className="user-mark" title="Maurice van Alten" aria-label="Ingelogd als Maurice van Alten">MV</div>
    </aside>
    <main className="workspace" id="partners">
      <header className="topbar">
        <div className="breadcrumb"><span>Deal Collega #40</span><ChevronRight size={14} aria-hidden /><strong>Partners</strong></div>
        <div className="topbar-actions">
          <span className="environment-tag" title={getApplicationDataDescription()}><i aria-hidden /> {getApplicationDataLabel()}</span>
          <button className="topbar-assistant" type="button" onClick={() => setIsAssistantOpen(true)} disabled={!selectedPartner}><Sparkles size={16} aria-hidden /><span>Deal Collega</span></button>
          <span className="topbar-avatar" title="Maurice van Alten" aria-hidden>MV</span>
        </div>
      </header>
      <div className="page-content">
        <section className="page-heading">
          <div>
            <p className="eyebrow">Partnerrelaties <span aria-hidden>•</span> Drechtsteden</p>
            <h1>Partneroverzicht</h1>
            <p className="heading-copy">Een helder beeld van de samenwerkingen die vooruitgaan.</p>
          </div>
          <div className="heading-actions">
            <button className="button button-secondary" type="button" onClick={exportPartners} disabled={!visiblePartners.length}><Download size={16} aria-hidden /><span>Exporteren</span></button>
            <button className="button button-secondary" type="button" onClick={() => importInput.current?.click()}><FileUp size={16} aria-hidden /><span>Importeren</span></button>
            <button className="button button-primary" type="button" onClick={() => setIsAddOpen(true)}><Plus size={17} aria-hidden /><span>Partner toevoegen</span></button>
            <input ref={importInput} className="visually-hidden" type="file" accept=".csv,.xlsx" onChange={importPartners} aria-label="Partnerbestand importeren" tabIndex={-1} />
          </div>
        </section>

        {storageError && <div className="banner banner-danger" role="alert"><AlertTriangle size={18} aria-hidden /><span>{storageError}</span><button className="banner-close" type="button" aria-label="Melding sluiten" onClick={() => setStorageError('')}><X size={15} /></button></div>}

        <section className="metrics" id="partner-insights" aria-label="Kerncijfers">
          {metrics.map((metric) => { const Icon = metric.icon; return <article className={`metric metric-${metric.tone}`} key={metric.label}>
            <div className="metric-top"><p>{metric.label}</p><span className="metric-icon"><Icon size={17} aria-hidden /></span></div>
            <strong className="tabular">{isLoading ? <span className="skeleton skeleton-number" aria-label="Laden" /> : metric.value}</strong>
            <span className="metric-note">{metric.note}</span>
          </article> })}
        </section>

        <div className="info-row">
          <div className="banner banner-info"><HardDrive size={17} aria-hidden /><span><strong>Lokaal opgeslagen.</strong> Je wijzigingen en bestanden blijven in deze browser en worden niet gedeeld. Bij het wissen van browsergegevens verdwijnen ze.</span></div>
          <details className="import-help">
            <summary><Info size={15} aria-hidden />Hoe werkt importeren?</summary>
            <p>Importeer CSV of Excel (.xlsx, eerste tabblad). De kolom <strong>Partner</strong> is verplicht; Sector, Regio, Status, Contactpersoon, E-mail, Telefoon, Eigenaar, Jaarwaarde, Contract einddatum en Samenvatting zijn optioneel. Bestaande partnernamen worden overgeslagen en nooit overschreven.</p>
          </details>
        </div>

        <section className="directory-section" id="partner-overview" aria-labelledby="directory-title">
          <div className="directory-toolbar">
            <div className="toolbar-title"><h2 id="directory-title">Partner 360</h2><span className="record-count tabular" aria-live="polite">{visiblePartners.length} van {partners.length}</span></div>
            <div className="toolbar-controls">
              <label className="search-box"><Search size={16} aria-hidden /><input ref={searchInput} type="search" placeholder="Zoek op partner, contact of eigenaar" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Zoek partner, contact of eigenaar" /><kbd aria-hidden>Ctrl K</kbd></label>
              {hasActiveFilters && <button className="button button-ghost" type="button" onClick={clearFilters}><X size={15} aria-hidden />Wissen</button>}
            </div>
          </div>
          <div className="filter-tabs" role="group" aria-label="Filter partners op type">
            {filters.map((filter) => {
              const count = filter === 'Alle partners' ? partners.length : filterCounts.get(filter) ?? 0
              return <button className={activeFilter === filter ? 'filter-tab is-active' : 'filter-tab'} type="button" aria-pressed={activeFilter === filter} key={filter} onClick={() => setActiveFilter(filter)}>{filter}<span className="tab-count tabular">{count}</span></button>
            })}
          </div>
          <div className="directory-grid">
            <div className="partner-list" aria-label="Partners" aria-busy={isLoading}>
              {isLoading ? Array.from({ length: 6 }, (_, index) => <div className="partner-row partner-row-skeleton" key={index} aria-hidden><span className="skeleton skeleton-avatar" /><span className="partner-row-copy"><span className="skeleton skeleton-line" /><span className="skeleton skeleton-line short" /></span></div>)
                : loadError ? <div className="empty-state"><span className="empty-icon empty-icon-danger"><AlertTriangle size={22} aria-hidden /></span><strong>Partners niet beschikbaar</strong><span>De partnergegevens konden niet worden geladen. Ververs de pagina of controleer de lokale opslag.</span></div>
                : visiblePartners.length ? visiblePartners.map((partner) => <button className={selectedPartner?.id === partner.id ? 'partner-row is-selected' : 'partner-row'} type="button" key={partner.id} onClick={() => selectPartner(partner.id)} aria-pressed={selectedPartner?.id === partner.id}>
                    <span className={`partner-avatar avatar-${avatarIndex(partner.name)}`} aria-hidden>{initials(partner.name)}</span>
                    <span className="partner-row-copy">
                      <strong title={partner.name}>{partner.name}</strong>
                      <small>{partner.category}<i aria-hidden>·</i>{partner.contractEndDate ? `t/m ${formatDate(partner.contractEndDate)}` : 'Geen einddatum'}</small>
                    </span>
                    <span className="partner-row-badges"><StatusPill status={partner.status} /><ContractBadge contractEndDate={partner.contractEndDate} /></span>
                    <ChevronRight className="row-chevron" size={16} aria-hidden />
                  </button>)
                : <div className="empty-state"><span className="empty-icon"><SearchX size={22} aria-hidden /></span><strong>Geen partners gevonden</strong><span>{query.trim() ? <>Niets gevonden voor “{query.trim()}”{activeFilter !== 'Alle partners' && <> binnen {activeFilter}</>}.</> : <>Er zijn nog geen partners van het type {activeFilter}.</>}</span>{hasActiveFilters && <button className="button button-secondary" type="button" onClick={clearFilters}>Zoekopdracht en filters wissen</button>}</div>}
              {!loadError && !isLoading && <button className="add-inline" type="button" onClick={() => setIsAddOpen(true)}><span aria-hidden><Plus size={15} /></span>Partner toevoegen</button>}
            </div>
            <div className="detail-pane" ref={detailRef}>
              {selectedPartner ? <Partner360Workspace
                key={selectedPartner.id}
                profile={selectedPartner}
                onChange={updateProfile}
                onOpenAssistant={() => window.dispatchEvent(new CustomEvent<Partner360Event>('deal-collega:partner360', { detail: { action: 'open-assistant' } }))}
              /> : <div className="detail-empty"><span className="empty-icon"><Building2 size={22} aria-hidden /></span><strong>Geen partner geselecteerd</strong><span>{isLoading ? 'Partners worden geladen…' : 'Kies links een partner om het Partner 360-profiel te bekijken.'}</span></div>}
            </div>
          </div>
        </section>

        <section className="source-panel" id="data-sources" aria-labelledby="sources-title">
          <div className="source-panel-heading"><span className="metric-icon"><Database size={17} aria-hidden /></span><div><h2 id="sources-title">Databronnen</h2><p>Alle bronnen draaien op demodata. Echte koppelingen volgen later; vertrouwelijke gegevens blijven binnen de Microsoft 365-omgeving van Deal.</p></div></div>
          <ul className="source-list">
            {dataSourceIds.map((id) => { const source = dataSources[id]; const live = source.mode === 'live'; return <li key={id} className={live ? 'is-missing' : ''}><span className="source-dot" aria-hidden /><strong>{source.label}</strong><span>{live ? 'Live geselecteerd · adapter ontbreekt' : id === 'dealCollegaAi' ? 'Mock · later Copilot' : 'Demo · nog niet gekoppeld'}</span></li> })}
          </ul>
        </section>

        <footer className="page-footer"><span><i aria-hidden />Bronlijst: demo · jouw invoer: lokaal opgeslagen</span><span>Deal Collega #40 <b aria-hidden>·</b> Partnerrelaties</span></footer>
      </div>
    </main>
    {selectedPartner && <PartnerAssistant key={selectedPartner.id} partner={selectedPartner} isOpen={isAssistantOpen} onClose={() => setIsAssistantOpen(false)} />}
    {!isAssistantOpen && selectedPartner && <button className="assistant-fab" type="button" onClick={() => setIsAssistantOpen(true)} aria-label={`Sparren met Deal Collega over ${selectedPartner.name}`}><Sparkles size={20} aria-hidden /><span>Sparren</span><ArrowUpRight size={15} aria-hidden /></button>}
    {isAddOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsAddOpen(false) }}>
      <form className="partner-modal partner-entry-modal" onSubmit={addPartner} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading"><div><span className="modal-icon"><Building2 size={19} aria-hidden /></span><div><h2 id="modal-title">Partner toevoegen</h2><p>Deze gegevens worden alleen lokaal in je browser bewaard.</p></div></div><button className="icon-button" type="button" aria-label="Sluiten" onClick={() => setIsAddOpen(false)}><X size={18} /></button></div>
        <div className="modal-body">
          <fieldset className="form-group"><legend>Organisatie</legend>
            <div className="form-columns"><label className="form-field"><span>Partnernaam <em aria-hidden>*</em></span><input autoFocus required value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Bijvoorbeeld: Delta Adviesgroep" /></label><label className="form-field"><span>Sector <em aria-hidden>*</em></span><input required value={newCategory} onChange={(event) => setNewCategory(event.target.value)} /></label></div>
            <div className="form-columns"><label className="form-field"><span>Regio</span><input value={newRegion} onChange={(event) => setNewRegion(event.target.value)} /></label><label className="form-field"><span>Relatiebeheerder</span><input value={newOwner} onChange={(event) => setNewOwner(event.target.value)} /></label></div>
          </fieldset>
          <fieldset className="form-group"><legend>Contract</legend>
            <div className="form-columns"><label className="form-field"><span>Contract einddatum</span><input type="date" value={newContractEndDate} onChange={(event) => setNewContractEndDate(event.target.value)} /></label><label className="form-field"><span>Jaarwaarde</span><input value={newAnnualValue} onChange={(event) => setNewAnnualValue(event.target.value)} placeholder="Bijvoorbeeld: € 10.000" /></label></div>
          </fieldset>
          <fieldset className="form-group"><legend>Contactpersoon <small>optioneel</small></legend>
            <label className="form-field"><span>Naam</span><input value={newContactName} onChange={(event) => setNewContactName(event.target.value)} /></label>
            {newContactName && <div className="form-columns"><label className="form-field"><span>E-mailadres</span><input type="email" value={newContactEmail} onChange={(event) => setNewContactEmail(event.target.value)} /></label><label className="form-field"><span>Telefoonnummer</span><input type="tel" value={newContactPhone} onChange={(event) => setNewContactPhone(event.target.value)} /></label></div>}
          </fieldset>
          <label className="form-field"><span>Samenvatting</span><textarea rows={3} value={newSummary} onChange={(event) => setNewSummary(event.target.value)} placeholder="Wat is belangrijk om over deze samenwerking te weten?" /></label>
          <div className="modal-note"><Info size={15} aria-hidden />De partner wordt toegevoegd met de status ‘In gesprek’. Velden met * zijn verplicht.</div>
        </div>
        <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setIsAddOpen(false)}>Annuleren</button><button className="button button-primary" type="submit"><Plus size={16} aria-hidden />Partner toevoegen</button></div>
      </form>
    </div>}
    <ToastRegion toasts={toasts} onDismiss={dismiss} />
  </div>
}

export default App
