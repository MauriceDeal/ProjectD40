import { Building2, Clock, FolderOpen } from 'lucide-react'
import { integrationLabels, routeHref, type IntegrationSystem } from '../app/router'

const integrations: Record<IntegrationSystem, { icon: typeof Building2; purpose: string; items: string[] }> = {
  'tribe-crm': {
    icon: Building2,
    purpose: 'Via TRIBE CRM komen de echte partnergegevens van Deal in Partner 360: organisaties, contactpersonen, contracten en afspraken.',
    items: ['Partners en partnertypes', 'Contactpersonen', 'Contractdatums en jaarwaarde', 'Afspraken en acties'],
  },
  sharepoint: {
    icon: FolderOpen,
    purpose: 'Via SharePoint kan Deal Collega documenten van Deal gebruiken, zoals contracten, presentaties en verslagen per partner.',
    items: ['Contracten en voorstellen', 'Verslagen en notulen', 'Presentaties en huisstijl', 'Beleid en procedures'],
  },
}

/** Placeholder voor een koppeling die IT Deal nog moet inrichten. */
export function IntegrationPage({ system }: { system: IntegrationSystem }) {
  const label = integrationLabels[system]
  const { icon: Icon, purpose, items } = integrations[system]

  return <>
    <section className="page-heading">
      <div>
        <p className="eyebrow">Koppelingen <span aria-hidden>•</span> {label}</p>
        <h1 tabIndex={-1}>{label}</h1>
        <p className="heading-copy">{purpose}</p>
      </div>
    </section>

    <section className="source-panel integration-status" aria-labelledby="integration-status-title">
      <div className="source-panel-heading">
        <span className="metric-icon"><Clock size={17} aria-hidden /></span>
        <div>
          <h2 id="integration-status-title">Deze koppeling ligt bij IT</h2>
          <p>IT Deal richt de koppeling met {label} in. Tot die tijd werkt Deal Collega met demodata en wat medewerkers zelf in Partner 360 invoeren. Vertrouwelijke gegevens blijven binnen de Microsoft 365-omgeving van Deal.</p>
        </div>
      </div>
      <ul className="source-list">
        {items.map((item) => <li key={item}><span className="source-dot" aria-hidden /><strong>{item}</strong><span>Wacht op IT</span></li>)}
      </ul>
      <p className="integration-footnote"><Icon size={15} aria-hidden /> Status van alle bronnen: <a href={routeHref({ name: 'sources' })}>Bronnen</a></p>
    </section>
  </>
}
