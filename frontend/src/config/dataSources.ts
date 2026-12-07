export type DataSourceMode = 'mock' | 'live'
export type DataSourceId = 'crm' | 'sharepoint' | 'microsoft365' | 'dealCollegaAi'

export interface DataSourceSetting {
  mode: DataSourceMode
  label: string
}

// Alle bronnen staan bewust op 'mock'. Echte koppelingen (TRIBE CRM, SharePoint van Deal,
// Microsoft 365 en Copilot) komen later via adapters in src/integrations/. Zie docs/integration-roadmap.md.
export const dataSources: Record<DataSourceId, DataSourceSetting> = {
  crm: { mode: 'mock', label: 'TRIBE CRM' },
  sharepoint: { mode: 'mock', label: 'SharePoint (Deal)' },
  microsoft365: { mode: 'mock', label: 'Microsoft 365' },
  dealCollegaAi: { mode: 'mock', label: 'Deal Collega AI' },
}

export const dataSourceIds = Object.keys(dataSources) as DataSourceId[]

export function getDataSourceMode(source: DataSourceId): DataSourceMode {
  return dataSources[source].mode
}

export function getDataSourceLabel(source: DataSourceId): string {
  return dataSources[source].label
}

export function getApplicationDataLabel(): string {
  return dataSourceIds.every((source) => getDataSourceMode(source) === 'mock') ? 'Demo-omgeving' : 'Live geselecteerd · adapter ontbreekt'
}

export function getApplicationDataDescription(): string {
  return Object.entries(dataSources)
    .map(([, setting]) => `${setting.label}: ${setting.mode === 'mock' ? 'Mock/Demo' : 'Live geselecteerd, adapter ontbreekt'}`)
    .join(' · ')
}