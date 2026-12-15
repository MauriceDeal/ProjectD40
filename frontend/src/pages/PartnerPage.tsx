import { ArrowLeft, Building2 } from 'lucide-react'
import { navigate, routeHref } from '../app/router'
import { Partner360Workspace } from '../features/partner360/Partner360Workspace'
import type { Partner360Profile } from '../types/partner'

interface PartnerPageProps {
  partner?: Partner360Profile
  isLoading: boolean
  onChange: (profile: Partner360Profile, successMessage?: string) => boolean
}

export function PartnerPage({ partner, isLoading, onChange }: PartnerPageProps) {
  return <>
    <a className="back-link" href={routeHref({ name: 'partners' })}><ArrowLeft size={15} aria-hidden />Alle partners</a>
    {partner ? <Partner360Workspace
      key={partner.id}
      profile={partner}
      onChange={onChange}
      onOpenAssistant={() => navigate({ name: 'assistant', question: `Wat weten we over ${partner.name}?` })}
    /> : <div className="detail-empty detail-empty-page">
      <span className="empty-icon"><Building2 size={22} aria-hidden /></span>
      <strong>{isLoading ? 'Partner wordt geladen…' : 'Partner niet gevonden'}</strong>
      {!isLoading && <span>Deze partner bestaat niet (meer) in deze browser. Kies een partner uit de lijst.</span>}
      {!isLoading && <a className="button button-secondary" href={routeHref({ name: 'partners' })}>Naar alle partners</a>}
    </div>}
  </>
}
