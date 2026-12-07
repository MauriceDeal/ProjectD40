import { useCallback, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, ArrowUpRight, Briefcase, CalendarDays, CalendarX2, Check, CheckCircle2, Download, Euro, FileArchive, FileImage, FileSpreadsheet, FileText, History, Mail, MapPin, MessageSquareText, Pencil, Phone, Plus, Sparkles, Star, Trash2, Upload, UserRound, X } from 'lucide-react'
import { createPartner360Profile, type Partner360Parts } from '../../services/partner360Service'
import { deleteLocalFile, getLocalFile, saveLocalFile } from '../../services/localFileStorage'
import { Badge, ContractBadge, DemoBadge, StatusPill } from '../../components/ui/Badge'
import { useEscapeKey } from '../../components/ui/useEscapeKey'
import { avatarIndex, contractState, formatDate, initials, isOverdue } from '../../components/partners/partnerDisplay'
import type { ContactActivity, ContactActivityKind } from '../../types/contactActivity'
import type { PartnerContact } from '../../types/contact'
import type { Partner, Partner360Profile, PartnerStatus } from '../../types/partner'
import type { PartnerAction } from '../../types/partnerAction'
import type { PartnerNote } from '../../types/partnerNote'
import type { PartnerDocument } from '../../types/partnerDocument'
import './Partner360Workspace.css'

interface Props {
  profile: Partner360Profile
  onChange: (profile: Partner360Profile, successMessage?: string) => boolean
  onOpenAssistant: () => void
}

type ActionDraft = Omit<PartnerAction, 'id' | 'partnerId'> & { id?: string }
type ActivityDraft = Pick<ContactActivity, 'kind' | 'title' | 'date' | 'contactId' | 'description'>
type NoteDraft = Pick<PartnerNote, 'author' | 'text'>
type ContactDraft = Omit<PartnerContact, 'id' | 'partnerId'> & { id?: string }
type PartnerDraft = Pick<Partner, 'name' | 'category' | 'region' | 'status' | 'owner' | 'annualValue' | 'contractEndDate' | 'summary'>

const activityKinds: ContactActivityKind[] = ['E-mail', 'Telefoongesprek', 'Afspraak', 'Event', 'Notitie']
const partnerStatuses: PartnerStatus[] = ['Actief', 'In gesprek', 'Aandacht nodig', 'Onbekend']
const categories = [
  { kinds: ['Document'], label: 'Documenten', icon: FileText },
  { kinds: ['Communicatie', 'E-mail'], label: 'Relevante communicatie', icon: Mail },
  { kinds: ['Afspraak', 'Agenda'], label: 'Afspraken en contactmomenten', icon: CalendarDays },
  { kinds: ['Overig'], label: 'Overige beschikbare context', icon: MessageSquareText },
]

function parts(profile: Partner360Profile): Partner360Parts {
  return {
    contacts: profile.contacts,
    activities: profile.activities,
    openActions: profile.openActions,
    documents: profile.documents,
    internalNotes: profile.internalNotes,
    microsoft365Information: profile.microsoft365Information,
  }
}

function formatFileSize(bytes?: number): string {
  if (bytes === undefined) return ''
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileIcon(document: PartnerDocument) {
  const name = document.name.toLocaleLowerCase('nl-NL')
  if (/\.(xlsx?|csv)$/.test(name)) return FileSpreadsheet
  if (/\.(png|jpe?g)$/.test(name)) return FileImage
  if (/\.(zip|7z)$/.test(name)) return FileArchive
  return FileText
}

function fileTypeLabel(document: PartnerDocument) {
  const extension = document.name.match(/\.([a-z0-9]+)$/i)?.[1]
  return extension ? extension.toUpperCase() : document.kind
}

function Partner360Workspace({ profile, onChange, onOpenAssistant }: Props) {
  const [actionDraft, setActionDraft] = useState<ActionDraft | null>(null)
  const [activityDraft, setActivityDraft] = useState<ActivityDraft | null>(null)
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null)
  const [contactDraft, setContactDraft] = useState<ContactDraft | null>(null)
  const [partnerDraft, setPartnerDraft] = useState<PartnerDraft | null>(null)
  const [isDocumentOpen, setIsDocumentOpen] = useState(false)
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [documentSummary, setDocumentSummary] = useState('')
  const [documentError, setDocumentError] = useState('')
  const [isSavingDocument, setIsSavingDocument] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const uploadInput = useRef<HTMLInputElement>(null)
  const [showCompleted, setShowCompleted] = useState(false)
  const activeActions = profile.openActions.filter((action) => action.status !== 'Afgerond')
  const completedActions = profile.openActions.filter((action) => action.status === 'Afgerond')
  const overdueActions = activeActions.filter((action) => isOverdue(action.dueDate))
  const activities = [...profile.activities].sort((a, b) => b.date.localeCompare(a.date))
  const contract = contractState(profile.contractEndDate)

  const closeModals = useCallback(() => {
    setActionDraft(null); setActivityDraft(null); setNoteDraft(null); setContactDraft(null); setPartnerDraft(null); setIsDocumentOpen(false)
  }, [])
  useEscapeKey(Boolean(actionDraft || activityDraft || noteDraft || contactDraft || partnerDraft || isDocumentOpen), closeModals)

  function update(patch: Partial<Partner360Parts>, message?: string): boolean {
    return onChange(createPartner360Profile(profile, { ...parts(profile), ...patch }), message)
  }

  function savePartner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!partnerDraft) return
    const updated = createPartner360Profile({ ...profile, ...partnerDraft, contractEndDate: partnerDraft.contractEndDate || undefined, lastUpdated: new Date().toISOString().slice(0, 10) }, parts(profile))
    if (onChange(updated, 'Partnergegevens opgeslagen')) setPartnerDraft(null)
  }

  function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!contactDraft) return
    const saved: PartnerContact = {
      ...contactDraft,
      id: contactDraft.id ?? `local-contact-${crypto.randomUUID()}`,
      partnerId: profile.id,
      name: contactDraft.name.trim(),
      role: contactDraft.role.trim() || 'Contactpersoon',
      email: contactDraft.email.trim(),
      phone: contactDraft.phone.trim(),
    }
    const others = profile.contacts.filter((contact) => contact.id !== saved.id).map((contact) => saved.isPrimary ? { ...contact, isPrimary: false } : contact)
    const contacts = contactDraft.id
      ? profile.contacts.map((contact) => contact.id === saved.id ? saved : others.find((other) => other.id === contact.id) ?? contact)
      : [...others, saved]
    if (update({ contacts }, contactDraft.id ? 'Contactpersoon bijgewerkt' : 'Contactpersoon toegevoegd')) setContactDraft(null)
  }

  function saveAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actionDraft) return
    const saved: PartnerAction = {
      ...actionDraft,
      id: actionDraft.id ?? `demo-action-${Date.now()}`,
      partnerId: profile.id,
      title: actionDraft.title.trim(),
      owner: actionDraft.owner.trim(),
    }
    const savedSuccessfully = update({ openActions: actionDraft.id
      ? profile.openActions.map((action) => action.id === saved.id ? saved : action)
      : [...profile.openActions, saved] }, actionDraft.id ? 'Actie bijgewerkt' : 'Actie toegevoegd')
    if (savedSuccessfully) setActionDraft(null)
  }

  function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activityDraft) return
    const saved: ContactActivity = {
      ...activityDraft,
      id: `demo-activity-${Date.now()}`,
      partnerId: profile.id,
      title: activityDraft.title.trim(),
      description: activityDraft.description.trim(),
    }
    if (update({ activities: [saved, ...profile.activities] }, 'Contactmoment toegevoegd')) setActivityDraft(null)
  }

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!noteDraft) return
    const note: PartnerNote = {
      id: `local-note-${crypto.randomUUID()}`,
      partnerId: profile.id,
      date: new Date().toISOString().slice(0, 10),
      author: noteDraft.author.trim() || 'Onbekend',
      text: noteDraft.text.trim(),
    }
    if (update({ internalNotes: [note, ...profile.internalNotes] }, 'Notitie opgeslagen')) setNoteDraft(null)
  }

  function chooseFile(file: File | undefined) {
    if (!file) return
    setDocumentFile(file)
    setDocumentError('')
    setIsDocumentOpen(true)
  }

  function selectDocument(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0])
    event.target.value = ''
  }

  async function saveDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!documentFile || isSavingDocument) return
    const id = `local-file-${crypto.randomUUID()}`
    const document: PartnerDocument = {
      id,
      partnerId: profile.id,
      name: documentFile.name,
      kind: documentFile.type || 'Bestand',
      updatedAt: new Date().toISOString().slice(0, 10),
      summary: documentSummary.trim() || 'Bestand lokaal opgeslagen; de inhoud is niet automatisch uitgelezen.',
      storageId: id,
      mimeType: documentFile.type,
      sizeBytes: documentFile.size,
    }
    setDocumentError('')
    setIsSavingDocument(true)
    try {
      await saveLocalFile(id, documentFile)
      if (!update({ documents: [document, ...profile.documents] }, `${documentFile.name} lokaal opgeslagen`)) {
        await deleteLocalFile(id)
        setDocumentError('De bestandsverwijzing kon niet worden opgeslagen. Probeer het opnieuw.')
        return
      }
      setDocumentFile(null)
      setDocumentSummary('')
      setIsDocumentOpen(false)
    } catch (error) {
      setDocumentError(error instanceof Error ? error.message : 'Het bestand kon niet lokaal worden opgeslagen.')
    } finally {
      setIsSavingDocument(false)
    }
  }

  async function downloadDocument(document: PartnerDocument) {
    if (!document.storageId) return
    setDocumentError('')
    try {
      const file = await getLocalFile(document.storageId)
      if (!file) throw new Error('Dit bestand is niet meer beschikbaar in de lokale browseropslag.')
      const link = window.document.createElement('a')
      const url = URL.createObjectURL(file)
      link.href = url
      link.download = document.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setDocumentError(error instanceof Error ? error.message : 'Het bestand kon niet worden geopend.')
    }
  }

  async function removeDocument(document: PartnerDocument) {
    if (!document.storageId) return
    if (!window.confirm(`“${document.name}” verwijderen uit deze browser? Dit kan niet ongedaan worden gemaakt.`)) return
    setDocumentError('')
    if (!update({ documents: profile.documents.filter((item) => item.id !== document.id) }, `${document.name} verwijderd`)) return
    try {
      await deleteLocalFile(document.storageId)
    } catch {
      // De verwijzing is al weg; een achtergebleven bestand in IndexedDB is onschadelijk.
    }
  }

  function toggleComplete(action: PartnerAction) {
    const completing = action.status !== 'Afgerond'
    update({ openActions: profile.openActions.map((item) => item.id === action.id
      ? { ...item, status: completing ? 'Afgerond' : 'Open' }
      : item) }, completing ? 'Actie afgerond' : 'Actie heropend')
  }

  function deleteAction(action: PartnerAction) {
    if (!window.confirm(`Actie “${action.title}” verwijderen?`)) return
    update({ openActions: profile.openActions.filter((item) => item.id !== action.id) }, 'Actie verwijderd')
  }

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const sectionNav = [
    { id: 'p360-profile', label: 'Overzicht' },
    { id: 'partner-contacts', label: 'Contacten', count: profile.contacts.length },
    { id: 'p360-timeline', label: 'Tijdlijn', count: profile.activities.length },
    { id: 'p360-actions', label: 'Acties', count: activeActions.length },
    { id: 'p360-documents', label: 'Documenten', count: profile.documents.length },
    { id: 'p360-notes', label: 'Notities', count: profile.internalNotes.length },
    { id: 'p360-m365', label: 'Microsoft 365' },
  ]

  const facts: { label: string; value?: string; icon: ReactNode }[] = [
    { label: 'Partnertype', value: profile.category, icon: <Briefcase size={14} aria-hidden /> },
    { label: 'Regio', value: profile.region, icon: <MapPin size={14} aria-hidden /> },
    { label: 'Relatiebeheerder', value: profile.owner, icon: <UserRound size={14} aria-hidden /> },
    { label: 'Jaarwaarde', value: profile.annualValue, icon: <Euro size={14} aria-hidden /> },
    { label: 'Contract eindigt', value: profile.contractEndDate ? formatDate(profile.contractEndDate) : undefined, icon: <CalendarDays size={14} aria-hidden /> },
    { label: 'Laatst bijgewerkt', value: profile.lastUpdated ? formatDate(profile.lastUpdated) : undefined, icon: <History size={14} aria-hidden /> },
  ]
  const isMissing = (value?: string) => !value || /^(niet (opgegeven|aangeleverd|ingevuld|bekend|toegewezen)|nog te bepalen|nog niet toegewezen|onbekend)$/i.test(value.trim())

  return <article className="partner-workspace" aria-label={`Partner 360: ${profile.name}`}>
    <section className="profile-hero" id="p360-profile" aria-labelledby="partner-profile-heading">
      <div className="profile-hero-top">
        <span className={`detail-avatar avatar-${avatarIndex(profile.name)}`} aria-hidden>{initials(profile.name)}</span>
        <div className="identity-copy">
          <p className="section-kicker">Partnerprofiel</p>
          <h1 id="partner-profile-heading" title={profile.name} tabIndex={-1}>{profile.name}</h1>
          <div className="identity-badges"><StatusPill status={profile.status} /><ContractBadge contractEndDate={profile.contractEndDate} always /></div>
        </div>
        <button className="button button-secondary compact-button" type="button" onClick={() => setPartnerDraft({ name: profile.name, category: profile.category, region: profile.region, status: profile.status, owner: profile.owner, annualValue: profile.annualValue, contractEndDate: profile.contractEndDate ?? '', summary: profile.summary })}><Pencil size={14} aria-hidden />Bewerken</button>
      </div>
      <p className="profile-summary">{profile.summary}</p>
      <dl className="profile-facts">
        {facts.map((fact) => <div key={fact.label}><dt>{fact.icon}{fact.label}</dt><dd className={isMissing(fact.value) ? 'is-missing tabular' : 'tabular'}>{isMissing(fact.value) ? (fact.value || 'Niet ingevuld') : fact.value}</dd></div>)}
      </dl>
      {(contract.tone === 'danger' || contract.tone === 'warning' || overdueActions.length > 0 || !profile.contractEndDate) && <ul className="profile-alerts" aria-label="Aandachtspunten">
        {(contract.tone === 'danger' || contract.tone === 'warning') && <li className={`alert-item alert-${contract.tone}`}><AlertTriangle size={15} aria-hidden />{contract.detail}{contract.daysLeft !== undefined && contract.daysLeft >= 0 && ` (nog ${contract.daysLeft} dagen)`}. Plan een verlengingsgesprek.</li>}
        {!profile.contractEndDate && <li className="alert-item alert-neutral"><CalendarX2 size={15} aria-hidden />Contracteinddatum ontbreekt. Vul deze aan via Bewerken.</li>}
        {overdueActions.length > 0 && <li className="alert-item alert-danger"><AlertTriangle size={15} aria-hidden />{overdueActions.length} {overdueActions.length === 1 ? 'actie is' : 'acties zijn'} over de deadline.</li>}
      </ul>}
      <div className="next-step"><span className="next-step-icon"><ArrowUpRight size={16} aria-hidden /></span><div><span>Volgende stap</span><strong>{profile.nextAction}</strong></div></div>
    </section>

    <nav className="section-nav" aria-label="Onderdelen van dit profiel">
      {sectionNav.map((item) => <button type="button" key={item.id} onClick={() => scrollToSection(item.id)}>{item.label}{item.count !== undefined && <span className="tabular">{item.count}</span>}</button>)}
    </nav>

    <section className="workspace-section" id="partner-contacts" aria-labelledby="contacts-heading">
      <SectionHeading id="contacts-heading" kicker="Relaties" title="Contactpersonen" count={profile.contacts.length} action={<button className="button button-secondary compact-button" type="button" onClick={() => setContactDraft({ name: '', role: '', email: '', phone: '', isPrimary: profile.contacts.length === 0 })}><Plus size={14} aria-hidden />Contact</button>} />
      {profile.contacts.length ? <div className="contact-list">{profile.contacts.map((contact) => <div className="contact-card" key={contact.id}>
        <span className={`contact-avatar avatar-${avatarIndex(contact.name)}`} aria-hidden>{initials(contact.name)}</span>
        <div className="contact-card-main">
          <strong>{contact.name}{contact.isPrimary && <Badge tone="info" icon={<Star size={11} aria-hidden />}>Primair</Badge>}</strong>
          <small>{contact.role}</small>
          <div className="contact-links">{contact.email ? <a href={`mailto:${contact.email}`} title={contact.email}><Mail size={13} aria-hidden /><span>{contact.email}</span></a> : <span className="is-missing"><Mail size={13} aria-hidden />Geen e-mail</span>}{contact.phone ? <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}><Phone size={13} aria-hidden /><span>{contact.phone}</span></a> : <span className="is-missing"><Phone size={13} aria-hidden />Geen telefoon</span>}</div>
        </div>
        <button className="icon-command subtle-command" type="button" aria-label={`Wijzig ${contact.name}`} title="Contactpersoon wijzigen" onClick={() => setContactDraft({ ...contact })}><Pencil size={14} /></button>
      </div>)}</div> : <EmptyState icon={<UserRound size={18} aria-hidden />}>Nog geen contactpersonen. Voeg de eerste contactpersoon toe.</EmptyState>}
    </section>

    <section className="workspace-section" id="p360-timeline" aria-labelledby="activities-heading">
      <SectionHeading id="activities-heading" kicker="Tijdlijn" title="Contactmomenten" count={profile.activities.length} action={<button className="button button-secondary compact-button" type="button" onClick={() => setActivityDraft({ kind: 'E-mail', title: '', date: new Date().toISOString().slice(0, 10), contactId: profile.contacts[0]?.id ?? '', description: '' })}><Plus size={14} aria-hidden />Contactmoment</button>} />
      {activities.length ? <ol className="timeline-list">{activities.map((activity) => <li className="timeline-item" key={activity.id}><span className="timeline-icon" aria-hidden>{activity.kind === 'E-mail' ? <Mail size={14} /> : activity.kind === 'Telefoongesprek' ? <Phone size={14} /> : activity.kind === 'Afspraak' || activity.kind === 'Event' ? <CalendarDays size={14} /> : <MessageSquareText size={14} />}</span><div className="timeline-copy"><div className="timeline-meta"><span>{activity.kind ?? 'Contactmoment'}</span><time dateTime={activity.date}>{formatDate(activity.date)}</time></div><strong>{activity.title}</strong>{activity.description && <p>{activity.description}</p>}</div></li>)}</ol> : <EmptyState icon={<CalendarDays size={18} aria-hidden />}>Nog geen contactmomenten vastgelegd.</EmptyState>}
    </section>

    <section className="workspace-section" id="p360-actions" aria-labelledby="actions-heading">
      <SectionHeading id="actions-heading" kicker="Opvolging" title="Openstaande acties" count={activeActions.length} action={<button className="button button-secondary compact-button" type="button" onClick={() => setActionDraft({ title: '', owner: profile.owner, dueDate: new Date().toISOString().slice(0, 10), priority: 'Normaal', status: 'Open' })}><Plus size={14} aria-hidden />Actie</button>} />
      {profile.openActions.length > 0 && <div className="progress" aria-label={`${completedActions.length} van ${profile.openActions.length} acties afgerond`}><div className="progress-bar"><span style={{ width: `${Math.round((completedActions.length / profile.openActions.length) * 100)}%` }} /></div><span className="tabular">{completedActions.length}/{profile.openActions.length} afgerond</span></div>}
      {activeActions.length ? <div className="action-list">{[...activeActions].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((action) => <ActionRow key={action.id} action={action} onToggle={toggleComplete} onEdit={() => setActionDraft({ ...action })} onDelete={() => deleteAction(action)} />)}</div> : <EmptyState icon={<CheckCircle2 size={18} aria-hidden />}>Geen openstaande acties.</EmptyState>}
      {completedActions.length > 0 && <div className="completed-actions"><button className="text-action" type="button" aria-expanded={showCompleted} onClick={() => setShowCompleted((shown) => !shown)}><CheckCircle2 size={14} aria-hidden />{showCompleted ? 'Afgeronde acties verbergen' : `${completedActions.length} afgeronde ${completedActions.length === 1 ? 'actie' : 'acties'} tonen`}</button>{showCompleted && <div className="action-list">{completedActions.map((action) => <ActionRow key={action.id} action={action} onToggle={toggleComplete} onEdit={() => setActionDraft({ ...action })} onDelete={() => deleteAction(action)} />)}</div>}</div>}
    </section>

    <section className="workspace-section" id="p360-documents" aria-labelledby="documents-heading">
      <SectionHeading id="documents-heading" kicker="Bestanden" title="Documenten" count={profile.documents.length} action={<button className="button button-secondary compact-button" type="button" onClick={() => uploadInput.current?.click()}><Upload size={14} aria-hidden />Uploaden</button>} />
      <input ref={uploadInput} className="visually-hidden" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg" onChange={selectDocument} aria-label="Document kiezen" tabIndex={-1} />
      {documentError && !isDocumentOpen && <p className="inline-alert" role="alert"><AlertTriangle size={15} aria-hidden />{documentError}</p>}
      {profile.documents.length > 0 && <div className="resource-list">{profile.documents.map((document) => { const Icon = fileIcon(document); return <article className="resource-row" key={document.id}>
        <span className="resource-icon" aria-hidden><Icon size={17} /></span>
        <div className="resource-main">
          <strong title={document.name}>{document.name}</strong>
          <span className="resource-meta tabular">{fileTypeLabel(document)} · {formatDate(document.updatedAt)}{document.sizeBytes !== undefined && ` · ${formatFileSize(document.sizeBytes)}`}</span>
          <p>{document.summary}</p>
        </div>
        <div className="resource-actions">
          {document.storageId ? <Badge tone="success">Lokaal</Badge> : <DemoBadge />}
          {document.storageId && <><button className="icon-command subtle-command" type="button" aria-label={`Download ${document.name}`} title="Downloaden" onClick={() => downloadDocument(document)}><Download size={15} /></button><button className="icon-command subtle-command danger-command" type="button" aria-label={`Verwijder ${document.name}`} title="Verwijderen" onClick={() => removeDocument(document)}><Trash2 size={15} /></button></>}
        </div>
      </article> })}</div>}
      <div className={`dropzone${isDragging ? ' is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }} onDragLeave={() => setIsDragging(false)} onDrop={(event) => { event.preventDefault(); setIsDragging(false); chooseFile(event.dataTransfer.files?.[0]) }}>
        <Upload size={18} aria-hidden />
        <span><button type="button" className="link-button" onClick={() => uploadInput.current?.click()}>Kies een bestand</button> of sleep het hierheen</span>
        <small>PDF, Word, Excel, CSV, TXT of afbeelding · blijft in deze browser</small>
      </div>
    </section>

    <section className="workspace-section" id="p360-notes" aria-labelledby="notes-heading">
      <SectionHeading id="notes-heading" kicker="Intern" title="Interne notities" count={profile.internalNotes.length} action={<button className="button button-secondary compact-button" type="button" onClick={() => setNoteDraft({ author: 'Maurice van Alten', text: '' })}><Plus size={14} aria-hidden />Notitie</button>} />
      {profile.internalNotes.length ? <div className="notes-list">{profile.internalNotes.map((note) => <article className="note-row" key={note.id}><p>{note.text}</p><span>{note.author} · <time dateTime={note.date}>{formatDate(note.date)}</time></span></article>)}</div> : <EmptyState icon={<MessageSquareText size={18} aria-hidden />}>Leg hier een interne notitie vast.</EmptyState>}
    </section>

    <section className="workspace-section microsoft-section" id="p360-m365" aria-labelledby="microsoft-heading">
      <SectionHeading id="microsoft-heading" kicker="Toekomstige context" title="Microsoft 365" action={<Badge tone="neutral">Nog niet gekoppeld</Badge>} />
      <p className="microsoft-intro">Later verschijnt hier toegestane informatie uit Outlook, Teams en de SharePoint van Deal, via de beveiligde Microsoft 365-omgeving. Dit overzicht maakt nu géén verbinding.</p>
      <div className="microsoft-category-list">{categories.map((category) => { const Icon = category.icon; const items = profile.microsoft365Information.filter((item) => category.kinds.includes(item.kind)); return <div className="microsoft-category" key={category.label}><span className="resource-icon" aria-hidden><Icon size={15} /></span><div><strong>{category.label}</strong>{items.length ? items.map((item) => <p key={item.id}>{item.title} · {item.summary}</p>) : <p className="is-missing">Nog geen demo-informatie beschikbaar</p>}</div><DemoBadge /></div> })}</div>
    </section>

    <section className="assistant-prompt-section" aria-labelledby="assistant-section-heading">
      <span className="assistant-prompt-icon" aria-hidden><Sparkles size={18} /></span>
      <div className="assistant-prompt-copy"><h4 id="assistant-section-heading">Sparren over {profile.name}</h4><p>Open Deal Collega op een eigen pagina: vragen over dit dossier, of online opzoeken wie deze partner is.</p></div>
      <button className="button button-primary compact-button" type="button" onClick={onOpenAssistant}><Sparkles size={14} aria-hidden />Open assistent</button>
    </section>

    {contactDraft && <Modal id="contact-modal-title" title={contactDraft.id ? 'Contactpersoon wijzigen' : 'Contactpersoon toevoegen'} subtitle="Contactgegevens worden lokaal bewaard. Gebruik geen echte persoonsgegevens in de demo." onClose={() => setContactDraft(null)} onSubmit={saveContact} submitLabel={contactDraft.id ? 'Opslaan' : 'Toevoegen'}>
      <div className="form-columns"><label className="form-field"><span>Naam <em aria-hidden>*</em></span><input required autoFocus value={contactDraft.name} onChange={(event) => setContactDraft({ ...contactDraft, name: event.target.value })} /></label><label className="form-field"><span>Functie / rol</span><input value={contactDraft.role} onChange={(event) => setContactDraft({ ...contactDraft, role: event.target.value })} placeholder="Bijvoorbeeld: Directeur" /></label></div>
      <div className="form-columns"><label className="form-field"><span>E-mailadres</span><input type="email" value={contactDraft.email} onChange={(event) => setContactDraft({ ...contactDraft, email: event.target.value })} /></label><label className="form-field"><span>Telefoonnummer</span><input type="tel" value={contactDraft.phone} onChange={(event) => setContactDraft({ ...contactDraft, phone: event.target.value })} /></label></div>
      <label className="checkbox-field"><input type="checkbox" checked={contactDraft.isPrimary} onChange={(event) => setContactDraft({ ...contactDraft, isPrimary: event.target.checked })} />Primaire contactpersoon</label>
    </Modal>}

    {actionDraft && <Modal id="action-modal-title" title={actionDraft.id ? 'Actie wijzigen' : 'Actie toevoegen'} subtitle="Acties worden lokaal bewaard." onClose={() => setActionDraft(null)} onSubmit={saveAction} submitLabel={actionDraft.id ? 'Opslaan' : 'Toevoegen'}>
      <label className="form-field"><span>Titel <em aria-hidden>*</em></span><input required autoFocus value={actionDraft.title} onChange={(event) => setActionDraft({ ...actionDraft, title: event.target.value })} /></label>
      <div className="form-columns"><label className="form-field"><span>Verantwoordelijke <em aria-hidden>*</em></span><input required value={actionDraft.owner} onChange={(event) => setActionDraft({ ...actionDraft, owner: event.target.value })} /></label><label className="form-field"><span>Deadline <em aria-hidden>*</em></span><input required type="date" value={actionDraft.dueDate} onChange={(event) => setActionDraft({ ...actionDraft, dueDate: event.target.value })} /></label></div>
      <div className="form-columns"><label className="form-field"><span>Prioriteit</span><select value={actionDraft.priority} onChange={(event) => setActionDraft({ ...actionDraft, priority: event.target.value as PartnerAction['priority'] })}><option>Laag</option><option>Normaal</option><option>Hoog</option></select></label><label className="form-field"><span>Status</span><select value={actionDraft.status} onChange={(event) => setActionDraft({ ...actionDraft, status: event.target.value as PartnerAction['status'] })}><option>Open</option><option>In afwachting</option><option>Afgerond</option></select></label></div>
    </Modal>}

    {activityDraft && <Modal id="activity-modal-title" title="Contactmoment toevoegen" subtitle="Contactmomenten worden lokaal bewaard." onClose={() => setActivityDraft(null)} onSubmit={saveActivity} submitLabel="Toevoegen">
      <div className="form-columns"><label className="form-field"><span>Type</span><select value={activityDraft.kind} onChange={(event) => setActivityDraft({ ...activityDraft, kind: event.target.value as ContactActivityKind })}>{activityKinds.map((kind) => <option key={kind}>{kind}</option>)}</select></label><label className="form-field"><span>Datum <em aria-hidden>*</em></span><input required type="date" value={activityDraft.date} onChange={(event) => setActivityDraft({ ...activityDraft, date: event.target.value })} /></label></div>
      <label className="form-field"><span>Titel <em aria-hidden>*</em></span><input required autoFocus value={activityDraft.title} onChange={(event) => setActivityDraft({ ...activityDraft, title: event.target.value })} /></label>
      <label className="form-field"><span>Contactpersoon</span><select value={activityDraft.contactId} onChange={(event) => setActivityDraft({ ...activityDraft, contactId: event.target.value })}><option value="">Geen koppeling</option>{profile.contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}</select></label>
      <label className="form-field"><span>Samenvatting <em aria-hidden>*</em></span><textarea required rows={3} value={activityDraft.description} onChange={(event) => setActivityDraft({ ...activityDraft, description: event.target.value })} /></label>
    </Modal>}

    {noteDraft && <Modal id="note-modal-title" title="Interne notitie toevoegen" subtitle="Notities blijven lokaal in deze browser." onClose={() => setNoteDraft(null)} onSubmit={saveNote} submitLabel="Notitie opslaan">
      <label className="form-field"><span>Auteur <em aria-hidden>*</em></span><input required value={noteDraft.author} onChange={(event) => setNoteDraft({ ...noteDraft, author: event.target.value })} /></label>
      <label className="form-field"><span>Notitie <em aria-hidden>*</em></span><textarea required autoFocus rows={5} value={noteDraft.text} onChange={(event) => setNoteDraft({ ...noteDraft, text: event.target.value })} /></label>
    </Modal>}

    {partnerDraft && <Modal id="partner-modal-title" title="Partnergegevens bewerken" subtitle="Wijzigingen worden lokaal bewaard en overschrijven de demodata niet." onClose={() => setPartnerDraft(null)} onSubmit={savePartner} submitLabel="Gegevens opslaan">
      <div className="form-columns"><label className="form-field"><span>Partnernaam <em aria-hidden>*</em></span><input required autoFocus value={partnerDraft.name} onChange={(event) => setPartnerDraft({ ...partnerDraft, name: event.target.value })} /></label><label className="form-field"><span>Partnertype / sector <em aria-hidden>*</em></span><input required value={partnerDraft.category} onChange={(event) => setPartnerDraft({ ...partnerDraft, category: event.target.value })} /></label></div>
      <div className="form-columns"><label className="form-field"><span>Regio</span><input value={partnerDraft.region} onChange={(event) => setPartnerDraft({ ...partnerDraft, region: event.target.value })} /></label><label className="form-field"><span>Status</span><select value={partnerDraft.status} onChange={(event) => setPartnerDraft({ ...partnerDraft, status: event.target.value as PartnerStatus })}>{partnerStatuses.map((status) => <option key={status}>{status}</option>)}</select></label></div>
      <div className="form-columns"><label className="form-field"><span>Relatiebeheerder</span><input value={partnerDraft.owner} onChange={(event) => setPartnerDraft({ ...partnerDraft, owner: event.target.value })} /></label><label className="form-field"><span>Jaarwaarde</span><input value={partnerDraft.annualValue} onChange={(event) => setPartnerDraft({ ...partnerDraft, annualValue: event.target.value })} /></label></div>
      <label className="form-field"><span>Contract einddatum</span><input type="date" value={partnerDraft.contractEndDate ?? ''} onChange={(event) => setPartnerDraft({ ...partnerDraft, contractEndDate: event.target.value })} /></label>
      <label className="form-field"><span>Samenvatting</span><textarea rows={4} value={partnerDraft.summary} onChange={(event) => setPartnerDraft({ ...partnerDraft, summary: event.target.value })} /></label>
    </Modal>}

    {isDocumentOpen && <Modal id="document-modal-title" title="Document toevoegen" subtitle="Bestanden blijven op deze computer/browser. De inhoud wordt niet automatisch uitgelezen." onClose={() => setIsDocumentOpen(false)} onSubmit={saveDocument} submitLabel={isSavingDocument ? 'Opslaan…' : 'Bestand opslaan'} busy={isSavingDocument}>
      {documentFile && <p className="selected-file-name"><FileText size={16} aria-hidden /><span title={documentFile.name}>{documentFile.name}</span><small className="tabular">{formatFileSize(documentFile.size)}</small></p>}
      <label className="form-field"><span>Toelichting <small>optioneel</small></span><textarea rows={3} value={documentSummary} onChange={(event) => setDocumentSummary(event.target.value)} placeholder="Waar gaat dit document over?" /></label>
      {documentError && <p className="inline-alert" role="alert"><AlertTriangle size={15} aria-hidden />{documentError}</p>}
    </Modal>}
  </article>
}

function SectionHeading({ id, kicker, title, count, action }: { id: string; kicker: string; title: string; count?: number; action?: ReactNode }) {
  return <div className="workspace-section-heading"><div><span className="section-kicker">{kicker}</span><h4 id={id}>{title}{count !== undefined && <span className="section-count tabular">{count}</span>}</h4></div>{action}</div>
}

function EmptyState({ icon, children }: { icon: ReactNode; children: string }) {
  return <p className="section-empty">{icon}<span>{children}</span></p>
}

function ActionRow({ action, onToggle, onEdit, onDelete }: { action: PartnerAction; onToggle: (action: PartnerAction) => void; onEdit: () => void; onDelete: () => void }) {
  const complete = action.status === 'Afgerond'
  const overdue = !complete && isOverdue(action.dueDate)
  return <div className={`action-row${complete ? ' action-row-completed' : ''}${overdue ? ' action-row-overdue' : ''}`}>
    <button className={`action-complete${complete ? ' is-complete' : ''}`} type="button" title={complete ? 'Heropen actie' : 'Markeer als afgerond'} aria-label={`${complete ? 'Heropen' : 'Markeer als afgerond'}: ${action.title}`} aria-pressed={complete} onClick={() => onToggle(action)}><Check size={14} /></button>
    <div className="action-main"><strong>{action.title}</strong><div><span><UserRound size={12} aria-hidden />{action.owner}</span><span className={overdue ? 'is-overdue tabular' : 'tabular'}><CalendarDays size={12} aria-hidden />{overdue ? 'Te laat · ' : ''}{formatDate(action.dueDate)}</span></div></div>
    <div className="action-badges"><span className={`priority-label priority-${action.priority.toLocaleLowerCase('nl-NL')}`}>{action.priority}</span><span className={`action-status ${complete ? 'status-completed' : action.status === 'Open' ? 'status-open' : 'status-waiting'}`}>{action.status}</span></div>
    <div className="action-tools"><button className="icon-command subtle-command" type="button" title="Actie wijzigen" aria-label={`Wijzig ${action.title}`} onClick={onEdit}><Pencil size={14} /></button><button className="icon-command subtle-command danger-command" type="button" title="Actie verwijderen" aria-label={`Verwijder ${action.title}`} onClick={onDelete}><Trash2 size={14} /></button></div>
  </div>
}

function Modal({ id, title, subtitle, onClose, onSubmit, submitLabel, busy = false, children }: { id: string; title: string; subtitle?: string; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; submitLabel: string; busy?: boolean; children: ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <form className="partner-modal workspace-modal" onSubmit={onSubmit} role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="modal-heading"><div><span className="modal-icon"><CheckCircle2 size={19} aria-hidden /></span><div><h2 id={id}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div><button className="icon-button" type="button" aria-label="Sluiten" onClick={onClose}><X size={18} /></button></div>
      <div className="modal-body">{children}</div>
      <div className="modal-actions"><button className="button button-secondary" type="button" onClick={onClose}>Annuleren</button><button className="button button-primary" type="submit" disabled={busy}><Check size={15} aria-hidden />{submitLabel}</button></div>
    </form>
  </div>
}

export { Partner360Workspace }
