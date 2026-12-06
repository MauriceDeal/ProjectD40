import type { PartnerStatus } from '../../types/partner'

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || '?'
}

export function avatarIndex(seed: string): number {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 6
}

export function statusTone(status: PartnerStatus): Tone {
  if (status === 'Actief') return 'success'
  if (status === 'In gesprek') return 'info'
  if (status === 'Aandacht nodig') return 'danger'
  return 'neutral'
}

function parseIsoDate(value: string): Date | undefined {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function formatDate(value: string | undefined): string {
  if (!value) return ''
  const date = parseIsoDate(value)
  return date ? new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }).format(date) : value
}

export interface ContractState {
  tone: Tone
  label: string
  /** Korte toelichting, bv. voor title/aria */
  detail: string
  daysLeft?: number
}

export const CONTRACT_WARNING_DAYS = 90

export function contractState(contractEndDate: string | undefined, today = new Date()): ContractState {
  if (!contractEndDate) return { tone: 'neutral', label: 'Geen einddatum', detail: 'Contracteinddatum is niet ingevuld' }
  const end = parseIsoDate(contractEndDate)
  if (!end) return { tone: 'neutral', label: contractEndDate, detail: 'Onbekend datumformaat' }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  const daysLeft = Math.round((end.getTime() - start.getTime()) / 86_400_000)
  if (daysLeft < 0) return { tone: 'danger', label: 'Verlopen', detail: `Contract verlopen op ${formatDate(contractEndDate)}`, daysLeft }
  if (daysLeft <= CONTRACT_WARNING_DAYS) return { tone: 'warning', label: `Nog ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dagen'}`, detail: `Contract loopt af op ${formatDate(contractEndDate)}`, daysLeft }
  return { tone: 'success', label: formatDate(contractEndDate), detail: `Contract loopt tot ${formatDate(contractEndDate)}`, daysLeft }
}

export function isOverdue(dueDate: string, today = new Date()): boolean {
  const due = parseIsoDate(dueDate)
  if (!due) return false
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  return due.getTime() < start.getTime()
}
