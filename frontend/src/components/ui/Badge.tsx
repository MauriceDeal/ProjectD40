import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, MessagesSquare } from 'lucide-react'
import type { PartnerStatus } from '../../types/partner'
import { contractState, statusTone, type Tone } from '../partners/partnerDisplay'

export function Badge({ tone = 'neutral', icon, children, title }: { tone?: Tone; icon?: ReactNode; children: ReactNode; title?: string }) {
  return <span className={`badge badge-${tone}`} title={title}>{icon}{children}</span>
}

const statusIcons: Record<PartnerStatus, ReactNode> = {
  Actief: <CheckCircle2 size={13} aria-hidden />,
  'In gesprek': <MessagesSquare size={13} aria-hidden />,
  'Aandacht nodig': <AlertTriangle size={13} aria-hidden />,
  Onbekend: <CircleDashed size={13} aria-hidden />,
}

/** Status altijd als kleur + icoon + tekst. */
export function StatusPill({ status }: { status: PartnerStatus }) {
  return <Badge tone={statusTone(status)} icon={statusIcons[status]}>{status}</Badge>
}

/** Contractstatus; toont alleen een badge als er iets te melden is, tenzij `always`. */
export function ContractBadge({ contractEndDate, always = false }: { contractEndDate?: string; always?: boolean }) {
  const state = contractState(contractEndDate)
  if (!always && state.tone === 'success') return null
  const icon = state.tone === 'danger' ? <AlertTriangle size={13} aria-hidden /> : <Clock3 size={13} aria-hidden />
  return <Badge tone={state.tone} icon={icon} title={state.detail}>{state.label}</Badge>
}

export function DemoBadge({ children = 'Demo' }: { children?: ReactNode }) {
  return <span className="badge badge-demo">{children}</span>
}
