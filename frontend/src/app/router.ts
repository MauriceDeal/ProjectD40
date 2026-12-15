import { useEffect, useState } from 'react'

/**
 * Eenvoudige hash-router. Hash-links (#/partners/123) werken ook op statische hosting
 * zoals GitHub Pages, waar verversen op een diepe link anders een 404 geeft.
 */
export type IntegrationSystem = 'tribe-crm' | 'sharepoint'

export const integrationLabels: Record<IntegrationSystem, string> = {
  'tribe-crm': 'TRIBE CRM',
  sharepoint: 'SharePoint',
}

export type Route =
  | { name: 'home' }
  | { name: 'partners' }
  | { name: 'partner'; id: string }
  | { name: 'assistant'; id?: string; question?: string }
  | { name: 'sources' }
  | { name: 'notes' }
  | { name: 'integration'; system: IntegrationSystem }
  | { name: 'not-found' }

export function parseRoute(hash: string): Route {
  // Oude ankers uit de eerdere één-pagina-versie blijven werken.
  if (hash === '#partner-overview') return { name: 'partners' }
  if (hash === '#data-sources') return { name: 'sources' }
  if (hash === '' || hash === '#' || hash === '#/' || hash === '#partners') return { name: 'home' }

  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const segments = path.split('/').filter(Boolean).map(safeDecode)
  const [first, second, ...rest] = segments
  if (rest.length) return { name: 'not-found' }
  if (first === 'partners') return second ? { name: 'partner', id: second } : { name: 'partners' }
  if (first === 'assistent') {
    const question = new URLSearchParams(query).get('vraag')?.slice(0, 500) || undefined
    return { name: 'assistant', id: second, question }
  }
  if (first === 'bronnen' && !second) return { name: 'sources' }
  if (first === 'notities' && !second) return { name: 'notes' }
  if (first === 'koppelingen' && (second === 'tribe-crm' || second === 'sharepoint')) return { name: 'integration', system: second }
  return { name: 'not-found' }
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'home': return '#/'
    case 'partners': return '#/partners'
    case 'partner': return `#/partners/${encodeURIComponent(route.id)}`
    case 'assistant': return route.question ? `#/assistent?vraag=${encodeURIComponent(route.question)}` : '#/assistent'
    case 'sources': return '#/bronnen'
    case 'notes': return '#/notities'
    case 'integration': return `#/koppelingen/${route.system}`
    case 'not-found': return '#/'
  }
}

export function navigate(route: Route) {
  window.location.hash = routeHref(route)
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
