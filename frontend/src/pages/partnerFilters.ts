export const partnerFilters = ['Alle partners', 'Netwerk Partner', 'Premium Partner', 'Exclusive Partner', 'Groei Partner', 'Logo Partner'] as const
export type PartnerFilter = (typeof partnerFilters)[number]
