import { Column } from 'primereact/column'
import { DataTable } from 'primereact/datatable'
import { data } from 'react-router'
import { LinkButton } from '../components/link-button'
import { requireBusinessSession } from '../lib/auth.server'
import { getClients } from '../lib/api'
import type { Client } from '../lib/types'
import type { Route } from './+types/clients'

export async function loader({ request }: Route.LoaderArgs) {
  const { accessToken, headers } = await requireBusinessSession(request)
  return data({ clients: await getClients(accessToken) }, { headers })
}

const orDash = (value: string | null) => value ?? '—'

// Phone/email arrive already decrypted (owner) or masked (employee) from the API — this page
// just renders whatever it's given.
export default function ClientsIndex({ loaderData }: Route.ComponentProps) {
  const { clients } = loaderData

  return (
    <div className="clients-page">
      <div className="page-header">
        <h1>Clients</h1>
        <LinkButton to="/clients/create" label="New Client" icon="pi pi-plus" />
      </div>

      <DataTable value={clients} dataKey="id" emptyMessage="No clients yet.">
        <Column field="name" header="Name" />
        <Column field="phone" header="Phone" body={(row: Client) => orDash(row.phone)} />
        <Column field="email" header="Email" body={(row: Client) => orDash(row.email)} />
        <Column
          field="createdAt"
          header="Created"
          body={(row: Client) => new Date(row.createdAt).toLocaleDateString()}
        />
      </DataTable>
    </div>
  )
}
