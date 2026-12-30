import { Button } from 'primereact/button'
import { Calendar } from 'primereact/calendar'
import { Dialog } from 'primereact/dialog'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { Message } from 'primereact/message'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { data, redirect, useFetcher, useNavigation, useSubmit } from 'react-router'
import { ClientFormFields, emptyClientForm, toCreateClientInput } from '../components/client-form-fields'
import { LinkButton } from '../components/link-button'
import { requireBusinessSession } from '../lib/auth.server'
import { apiErrorMessage, createProject, getClients } from '../lib/api'
import { PROJECT_STATUSES, type ProjectStatus } from '../lib/types'
import type { Route } from './+types/projects.create'
import type { action as createClientAction } from './clients.create'

export async function loader({ request }: Route.LoaderArgs) {
  const { accessToken, headers } = await requireBusinessSession(request)
  return data({ clients: await getClients(accessToken) }, { headers })
}

export async function action({ request }: Route.ActionArgs) {
  const { accessToken, headers } = await requireBusinessSession(request)
  const body = await request.json()

  if (!body.clientId || !body.title) {
    return data({ error: 'Client and title are required.' }, { headers })
  }

  try {
    const project = await createProject(accessToken, body)
    return redirect(`/projects/${project.id}`, { headers })
  } catch (error) {
    return data({ error: await apiErrorMessage(error, 'Failed to create project.') }, { headers })
  }
}

function toDateString(value: Date | null): string | null {
  if (!value) return null
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function CreateProject({ loaderData, actionData }: Route.ComponentProps) {
  const submit = useSubmit()
  const navigation = useNavigation()
  const submitting = navigation.state === 'submitting'

  const [clientId, setClientId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<ProjectStatus>('lead')
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [description, setDescription] = useState('')

  // Quick-add client: posts to the clients/create action via a fetcher (intent 'quick-add'),
  // which returns the new client as data instead of redirecting — so nothing on this page
  // navigates and the project fields typed so far are kept.
  const clientFetcher = useFetcher<typeof createClientAction>()
  const [clientDialogOpen, setClientDialogOpen] = useState(false)
  const [newClient, setNewClient] = useState(emptyClientForm)
  const createdClient = clientFetcher.data?.client

  // The loader revalidates after the fetcher's action, but until it does, merge the new
  // client in so the dropdown can show it as selected immediately.
  const clients = useMemo(() => {
    const loaded = loaderData.clients
    return createdClient && !loaded.some((c) => c.id === createdClient.id) ? [...loaded, createdClient] : loaded
  }, [loaderData.clients, createdClient])

  useEffect(() => {
    if (createdClient) {
      setClientId(createdClient.id)
      setClientDialogOpen(false)
      setNewClient(emptyClientForm)
    }
  }, [createdClient])

  const handleCreateClient = (event: FormEvent) => {
    event.preventDefault()
    // The Dialog renders in a portal, but React synthetic events still bubble through the
    // React tree — without this, submitting the dialog would also submit the project form.
    event.stopPropagation()
    clientFetcher.submit(
      { ...toCreateClientInput(newClient), intent: 'quick-add' },
      { method: 'post', action: '/clients/create', encType: 'application/json' },
    )
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit(
      {
        clientId,
        title,
        status,
        startDate: toDateString(startDate),
        description: description || null,
      },
      { method: 'post', encType: 'application/json' },
    )
  }

  return (
    <div className="create-project-page">
      <h1>New Project</h1>

      <form className="entity-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="client">Client</label>
          <div className="field-with-action">
            <Dropdown
              id="client"
              value={clientId}
              onChange={(e) => setClientId(e.value)}
              options={clients}
              optionLabel="name"
              optionValue="id"
              placeholder="Select a client"
              filter
            />
            <Button
              type="button"
              label="New client"
              icon="pi pi-plus"
              text
              onClick={() => setClientDialogOpen(true)}
            />
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="title">Title</label>
          <InputText id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="status">Status</label>
          <Dropdown
            id="status"
            value={status}
            onChange={(e) => setStatus(e.value)}
            options={[...PROJECT_STATUSES]}
          />
        </div>

        <div className="form-field">
          <label htmlFor="startDate">Start Date</label>
          <Calendar
            id="startDate"
            value={startDate}
            onChange={(e) => setStartDate((e.value as Date) ?? null)}
            dateFormat="yy-mm-dd"
          />
        </div>

        <div className="form-field">
          <label htmlFor="description">Description</label>
          <InputTextarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
          />
        </div>

        {actionData?.error && <Message severity="error" text={actionData.error} />}

        <div className="form-actions">
          <LinkButton to="/projects" label="Cancel" severity="secondary" text />
          <Button type="submit" label="Create Project" loading={submitting} />
        </div>
      </form>

      <Dialog
        header="New Client"
        visible={clientDialogOpen}
        onHide={() => setClientDialogOpen(false)}
        style={{ width: '32rem' }}
        breakpoints={{ '640px': '95vw' }}
      >
        <form className="entity-form" onSubmit={handleCreateClient}>
          <ClientFormFields values={newClient} onChange={setNewClient} />

          {clientFetcher.data?.error && <Message severity="error" text={clientFetcher.data.error} />}

          <div className="form-actions">
            <Button type="button" label="Cancel" severity="secondary" text onClick={() => setClientDialogOpen(false)} />
            <Button type="submit" label="Create Client" loading={clientFetcher.state !== 'idle'} />
          </div>
        </form>
      </Dialog>
    </div>
  )
}
