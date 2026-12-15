import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { AlertTriangle, ArrowUpRight, Building2, ChevronRight, Database, FolderOpen, Info, LayoutDashboard, NotebookPen, Plus, Sparkles, Waypoints, X } from 'lucide-react'
import { createPartner360Profile, getPartner360Profiles, registerPartner360Profile } from './services/partner360Service'
import { getSavedProfiles, saveProfile, saveProfiles } from './services/localProfileStorage'
import { readPartnerFile, type ImportedPartner } from './services/partnerImportService'
import { getApplicationDataDescription, getApplicationDataLabel } from './config/dataSources'
import { ToastRegion } from './components/ui/Toast'
import { useToasts } from './components/ui/useToasts'
import { useEscapeKey } from './components/ui/useEscapeKey'
import { formatDate } from './components/partners/partnerDisplay'
import { integrationLabels, navigate, routeHref, useHashRoute, type Route } from './app/router'
import { HomePage } from './pages/HomePage'
import { PartnersPage } from './pages/PartnersPage'
import type { PartnerFilter } from './pages/partnerFilters'
import { PartnerPage } from './pages/PartnerPage'
import { AssistantPage } from './pages/AssistantPage'
import { SourcesPage } from './pages/SourcesPage'
import { NotesPage } from './pages/NotesPage'
import { IntegrationPage } from './pages/IntegrationPage'
import type { Partner, Partner360Profile } from './types/partner'
import type { PartnerContact } from './types/contact'
import './App.css'

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

function normalizeDate(value: string): string | undefined {
  if (!value) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const dayFirst = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)
  if (dayFirst) return `${dayFirst[3]}-${dayFirst[2].padStart(2, '0')}-${dayFirst[1].padStart(2, '0')}`
  return value
}

type Section = 'home' | 'partners' | 'assistant' | 'notes' | 'tribe-crm' | 'sharepoint' | 'sources'

function sectionOf(route: Route): Section | undefined {
  switch (route.name) {
    case 'home': return 'home'
    case 'partners': case 'partner': return 'partners'
    case 'assistant': return 'assistant'
    case 'sources': return 'sources'
    case 'notes': return 'notes'
    case 'integration': return route.system
    default: return undefined
  }
}

const navItems = [
  { section: 'home', label: 'Overzicht', icon: LayoutDashboard, route: { name: 'home' } },
  { section: 'partners', label: 'Partners', icon: Building2, route: { name: 'partners' } },
  { section: 'assistant', label: 'Assistent', icon: Sparkles, route: { name: 'assistant' } },
  { section: 'notes', label: 'Notities', icon: NotebookPen, route: { name: 'notes' } },
  { section: 'tribe-crm', label: 'TRIBE CRM', icon: Waypoints, route: { name: 'integration', system: 'tribe-crm' } },
  { section: 'sharepoint', label: 'SharePoint', icon: FolderOpen, route: { name: 'integration', system: 'sharepoint' } },
] as const satisfies readonly { section: Section; label: string; icon: unknown; route: Route }[]

function App() {
  const route = useHashRoute()
  const [partners, setPartners] = useState<Partner360Profile[]>([])
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<PartnerFilter>('Alle partners')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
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
  const mainRef = useRef<HTMLElement>(null)
  const isFirstRoute = useRef(true)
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
  const routePartner = route.name === 'partner' || route.name === 'assistant'
    ? partners.find((partner) => partner.id === route.id)
    : undefined
  const section = sectionOf(route)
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

  // Paginatitel, bovenaan beginnen en focus naar de kop bij elke nieuwe pagina.
  const pageTitle = route.name === 'home' ? 'Overzicht'
    : route.name === 'partners' ? 'Partners'
    : route.name === 'partner' ? routePartner?.name ?? 'Partner'
    : route.name === 'assistant' ? 'Deal Collega'
    : route.name === 'sources' ? 'Databronnen'
    : route.name === 'notes' ? 'Notities'
    : route.name === 'integration' ? integrationLabels[route.system]
    : 'Pagina niet gevonden'
  useEffect(() => {
    document.title = `${pageTitle} · Deal Collega #40`
  }, [pageTitle])
  const routeKey = `${route.name}:${'id' in route ? route.id ?? '' : 'system' in route ? route.system : ''}`
  useEffect(() => {
    if (isFirstRoute.current) { isFirstRoute.current = false; return }
    window.scrollTo({ top: 0 })
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [routeKey])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (window.location.hash !== routeHref({ name: 'partners' })) navigate({ name: 'partners' })
        window.setTimeout(() => searchInput.current?.focus(), 60)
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
    navigate({ name: 'partner', id: profile.id })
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
      setActiveFilter('Alle partners')
      setQuery('')
      notify(`${additions.length} ${additions.length === 1 ? 'partner' : 'partners'} geïmporteerd${skipped ? ` · ${skipped} bestaande ${skipped === 1 ? 'naam' : 'namen'} overgeslagen` : ''}`)
      setStorageError('')
      navigate({ name: 'partners' })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Het bestand kon niet worden geïmporteerd.'
      setStorageError(message)
      notify(message, 'danger')
    }
  }

  const breadcrumb: { label: string; href?: string }[] = route.name === 'partner'
    ? [{ label: 'Partners', href: routeHref({ name: 'partners' }) }, { label: routePartner?.name ?? 'Partner' }]
    : [{ label: pageTitle }]
  const assistantHref = routeHref({ name: 'assistant', question: route.name === 'partner' && routePartner ? `Wat weten we over ${routePartner.name}?` : undefined })

  function renderPage() {
    switch (route.name) {
      case 'home':
        return <HomePage partners={partners} isLoading={isLoading} onAddPartner={() => setIsAddOpen(true)} />
      case 'partners':
        return <PartnersPage partners={partners} visiblePartners={visiblePartners} isLoading={isLoading} loadError={loadError}
          query={query} onQueryChange={setQuery} activeFilter={activeFilter} onFilterChange={setActiveFilter} onClearFilters={clearFilters}
          searchRef={searchInput} onAddPartner={() => setIsAddOpen(true)} onImport={() => importInput.current?.click()} onExport={exportPartners} />
      case 'partner':
        return <PartnerPage partner={routePartner} isLoading={isLoading} onChange={updateProfile} />
      case 'assistant':
        return <AssistantPage partners={partners} isLoading={isLoading} question={route.question ?? (routePartner ? `Wat weten we over ${routePartner.name}?` : undefined)} />
      case 'sources':
        return <SourcesPage />
      case 'notes':
        return <NotesPage />
      case 'integration':
        return <IntegrationPage system={route.system} />
      case 'not-found':
        return <div className="detail-empty detail-empty-page"><span className="empty-icon"><Info size={22} aria-hidden /></span><h1 tabIndex={-1}>Pagina niet gevonden</h1><span>Deze link bestaat niet (meer).</span><a className="button button-secondary" href={routeHref({ name: 'home' })}>Naar het overzicht</a></div>
    }
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); mainRef.current?.focus() }}>Direct naar inhoud</a>
    <aside className="side-rail" aria-label="Hoofdnavigatie">
      <a className="brand-mark" href={routeHref({ name: 'home' })} aria-label="Deal Collega 40, naar overzicht"><span>DC</span><small>40</small></a>
      <nav className="rail-nav">
        {navItems.map((item) => { const Icon = item.icon; const current = section === item.section; return <a key={item.section} className={current ? 'rail-button is-current' : 'rail-button'} href={routeHref(item.route)} aria-current={current ? 'page' : undefined}><Icon size={20} aria-hidden /><span>{item.label}</span></a> })}
      </nav>
      <div className="rail-spacer" />
      <a className={section === 'sources' ? 'rail-button is-current rail-button-sources' : 'rail-button rail-button-sources'} href={routeHref({ name: 'sources' })} aria-current={section === 'sources' ? 'page' : undefined}><Database size={20} aria-hidden /><span>Bronnen</span></a>
      <div className="user-mark" title="Maurice van Alten" aria-label="Ingelogd als Maurice van Alten">MV</div>
    </aside>
    <main className="workspace" id="main-content" ref={mainRef} tabIndex={-1}>
      <header className="topbar">
        <nav className="breadcrumb" aria-label="Kruimelpad">
          <a href={routeHref({ name: 'home' })}>Deal Collega #40</a>
          {breadcrumb.map((crumb) => <span className="breadcrumb-item" key={crumb.label}><ChevronRight size={14} aria-hidden />{crumb.href ? <a href={crumb.href}>{crumb.label}</a> : <strong aria-current="page" title={crumb.label}>{crumb.label}</strong>}</span>)}
        </nav>
        <div className="topbar-actions">
          <span className="environment-tag" title={getApplicationDataDescription()}><i aria-hidden /> {getApplicationDataLabel()}</span>
          {section !== 'assistant' && <a className="topbar-assistant" href={assistantHref}><Sparkles size={16} aria-hidden /><span>Deal Collega</span></a>}
          <span className="topbar-avatar" title="Maurice van Alten" aria-hidden>MV</span>
        </div>
      </header>
      <div className={route.name === 'assistant' ? 'page-content page-content-assistant' : 'page-content'}>
        {storageError && <div className="banner banner-danger" role="alert"><AlertTriangle size={18} aria-hidden /><span>{storageError}</span><button className="banner-close" type="button" aria-label="Melding sluiten" onClick={() => setStorageError('')}><X size={15} /></button></div>}
        {renderPage()}
        {route.name !== 'assistant' && <footer className="page-footer"><span><i aria-hidden />Bronlijst: demo · jouw invoer: lokaal opgeslagen</span><span>Deal Collega #40 <b aria-hidden>·</b> Partnerrelaties</span></footer>}
      </div>
    </main>
    <input ref={importInput} className="visually-hidden" type="file" accept=".csv,.xlsx" onChange={importPartners} aria-label="Partnerbestand importeren" tabIndex={-1} />
    {route.name === 'partner' && routePartner && <a className="assistant-fab" href={assistantHref} aria-label={`Vraag Deal Collega over ${routePartner.name}`}><Sparkles size={20} aria-hidden /><span>Vraag Deal Collega</span><ArrowUpRight size={15} aria-hidden /></a>}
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
