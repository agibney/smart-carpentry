// Hand-maintained copy of the api/ JSON response shapes — deliberately NOT imported from the
// API's Drizzle schema. Real API-contract practice means the client depends on the wire shape,
// not the ORM's internal types. Update this file on purpose whenever an API response changes.

export const PROJECT_STATUSES = ['lead', 'quoted', 'active', 'completed', 'cancelled'] as const

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

// Mirrors the bids.status lifecycle implied by the schema's sentAt column (api/src/db/schema.ts):
// a bid is drafted, sent (sentAt gets set), then accepted or rejected by the client.
export const BID_STATUSES = ['draft', 'sent', 'accepted', 'rejected'] as const

export type BidStatus = (typeof BID_STATUSES)[number]

export const PREFERRED_LANGUAGES = [
  { label: 'English', value: 'en' },
  { label: 'Spanish', value: 'es' },
] as const

export type PreferredLanguage = (typeof PREFERRED_LANGUAGES)[number]['value']

export interface Client {
  id: string
  name: string
  // Already decrypted (owner) or masked (everyone else) by the API — see
  // api/src/routes/clients.ts serializeClient. The raw *Encrypted/*Hash columns never reach
  // the browser, so never try to decrypt these client-side.
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  preferredLanguage: PreferredLanguage | null
  createdAt: string
}

export interface CreateClientInput {
  name: string
  phone?: string | null
  email?: string | null
  address?: string | null
  notes?: string | null
  preferredLanguage?: PreferredLanguage | null
}

export interface Project {
  id: string
  clientId: string
  title: string
  status: ProjectStatus
  startDate: string | null
  endDate: string | null
  description: string | null
  createdAt: string
}

export type ProjectWithClient = Project & { client: Client }

export interface CreateProjectInput {
  clientId: string
  title: string
  status?: ProjectStatus
  startDate?: string | null
  description?: string | null
}

export interface Business {
  id: string
  name: string
  keycloakProvisionedAt: string | null
  createdAt: string
}

export interface CreateBusinessInput {
  name: string
  ownerName: string
  ownerEmail: string
}
