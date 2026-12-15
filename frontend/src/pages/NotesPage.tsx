import { useEffect, useState, type FormEvent } from 'react'
import { NotebookPen, Trash2 } from 'lucide-react'

interface Note {
  id: string
  text: string
  createdAt: string
}

const notesKey = 'deal-collega:notities'

function loadNotes(): Note[] {
  try {
    const stored = JSON.parse(localStorage.getItem(notesKey) ?? '[]') as unknown
    return Array.isArray(stored) ? stored.filter((note): note is Note => typeof note?.id === 'string' && typeof note?.text === 'string') : []
  } catch {
    return []
  }
}

/** Eigen notities van de medewerker, alleen lokaal in de browser bewaard. */
export function NotesPage() {
  const [notes, setNotes] = useState<Note[]>(loadNotes)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    try { localStorage.setItem(notesKey, JSON.stringify(notes)) } catch { /* opslag vol of geblokkeerd */ }
  }, [notes])

  function addNote(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setNotes((current) => [{ id: crypto.randomUUID(), text, createdAt: new Date().toISOString() }, ...current])
    setDraft('')
  }

  return <>
    <section className="page-heading">
      <div>
        <p className="eyebrow">Werkruimte <span aria-hidden>•</span> Notities</p>
        <h1 tabIndex={-1}>Notities</h1>
        <p className="heading-copy">Snelle aantekeningen voor jezelf. Ze blijven alleen in deze browser bewaard.</p>
      </div>
    </section>

    <section className="source-panel" aria-labelledby="new-note-title">
      <div className="source-panel-heading"><span className="metric-icon"><NotebookPen size={17} aria-hidden /></span><div><h2 id="new-note-title">Nieuwe notitie</h2><p>Zet hier geen vertrouwelijke partner- of persoonsgegevens in.</p></div></div>
      <form className="note-form" onSubmit={addNote}>
        <label className="visually-hidden" htmlFor="note-text">Notitie</label>
        <textarea id="note-text" rows={3} value={draft} maxLength={2000} onChange={(event) => setDraft(event.target.value)} placeholder="Bijvoorbeeld: volgende week partneravond voorbereiden" />
        <button className="button button-primary" type="submit" disabled={!draft.trim()}>Notitie opslaan</button>
      </form>
    </section>

    <section className="source-panel" aria-labelledby="notes-title">
      <div className="source-panel-heading"><div><h2 id="notes-title">Mijn notities ({notes.length})</h2></div></div>
      {notes.length === 0
        ? <p className="notes-empty">Nog geen notities.</p>
        : <ul className="note-list">
          {notes.map((note) => <li key={note.id}>
            <p>{note.text}</p>
            <div className="note-meta">
              <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' })}</time>
              <button className="icon-button" type="button" aria-label="Notitie verwijderen" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}><Trash2 size={15} aria-hidden /></button>
            </div>
          </li>)}
        </ul>}
    </section>
  </>
}
