import { useEffect, useState } from 'react'
import { Database, Globe } from 'lucide-react'
import { dataSourceIds, dataSources } from '../config/dataSources'

type ResearchStatus = { provider: string; configured: boolean } | 'offline' | 'loading'

const researchLabels: Record<string, string> = {
  none: 'Nog niet ingesteld',
  claude: 'Claude met webzoeken',
  copilot: 'Microsoft 365 Copilot',
}

export function SourcesPage() {
  const [research, setResearch] = useState<ResearchStatus>('loading')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/research/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ provider: string; configured: boolean }> : Promise.reject(new Error('offline')))
      .then(setResearch)
      .catch(() => { if (!controller.signal.aborted) setResearch('offline') })
    return () => controller.abort()
  }, [])

  const researchText = research === 'loading' ? 'Status ophalen…'
    : research === 'offline' ? 'Backend niet bereikbaar'
    : researchLabels[research.provider] ?? research.provider

  return <>
    <section className="page-heading">
      <div>
        <p className="eyebrow">Instellingen <span aria-hidden>•</span> Koppelingen</p>
        <h1 tabIndex={-1}>Databronnen</h1>
        <p className="heading-copy">Waar Deal Collega zijn informatie vandaan haalt.</p>
      </div>
    </section>

    <section className="source-panel" aria-labelledby="sources-title">
      <div className="source-panel-heading"><span className="metric-icon"><Database size={17} aria-hidden /></span><div><h2 id="sources-title">Partnergegevens</h2><p>Alle bronnen draaien op demodata. Echte koppelingen volgen later; vertrouwelijke gegevens blijven binnen de Microsoft 365-omgeving van Deal.</p></div></div>
      <ul className="source-list">
        {dataSourceIds.map((id) => { const source = dataSources[id]; const live = source.mode === 'live'; return <li key={id} className={live ? 'is-missing' : ''}><span className="source-dot" aria-hidden /><strong>{source.label}</strong><span>{live ? 'Live geselecteerd · adapter ontbreekt' : id === 'dealCollegaAi' ? 'Mock · later Copilot' : 'Demo · nog niet gekoppeld'}</span></li> })}
      </ul>
    </section>

    <section className="source-panel" aria-labelledby="research-title">
      <div className="source-panel-heading"><span className="metric-icon"><Globe size={17} aria-hidden /></span><div><h2 id="research-title">Online zoeken</h2><p>Webvragen in Deal Collega (“wie is…”, nieuws, website) lopen via de backend. Alleen partnernaam, regio en vraag gaan mee. Gekozen route: Microsoft 365 Copilot, zodra IT Deal dit heeft ingericht.</p></div></div>
      <ul className="source-list">
        <li className={research !== 'loading' && research !== 'offline' && research.configured ? 'is-live' : ''}><span className="source-dot" aria-hidden /><strong>Onderzoeksbron</strong><span>{researchText}</span></li>
      </ul>
    </section>
  </>
}
