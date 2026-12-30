import { Button } from 'primereact/button'
import { Message } from 'primereact/message'
import { type FormEvent, useState } from 'react'
import { data, redirect, useNavigation, useSearchParams, useSubmit } from 'react-router'
import { ClientFormFields, emptyClientForm, toCreateClientInput } from '../components/client-form-fields'
import { LinkButton } from '../components/link-button'
import { requireBusinessSession } from '../lib/auth.server'
import { apiErrorMessage, createClient } from '../lib/api'
import type { Client } from '../lib/types'
import type { Route } from './+types/clients.create'

// Only same-app paths — never a full URL or protocol-relative `//host`, which would make
// this an open redirect.
function safeReturnTo(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}

export async function loader({ request }: Route.LoaderArgs) {
  const { headers } = await requireBusinessSession(request)
  return data(null, { headers })
}

type ActionResult = { error: string; client?: undefined } | { client: Client; error?: undefined }

// Two callers: this page's own form (redirects on success), and the quick-add dialog on
// projects.create.tsx, which posts via useFetcher with intent 'quick-add' and gets the new
// client back as data instead, so the project form underneath keeps its state.
export async function action({ request }: Route.ActionArgs) {
  const { accessToken, headers } = await requireBusinessSession(request)
  const { intent, returnTo, ...input } = await request.json()

  if (!input.name?.trim()) {
    return data<ActionResult>({ error: 'Name is required.' }, { headers })
  }

  let client: Client
  try {
    client = await createClient(accessToken, input)
  } catch (error) {
    return data<ActionResult>({ error: await apiErrorMessage(error, 'Failed to create client.') }, { headers })
  }

  if (intent === 'quick-add') {
    return data<ActionResult>({ client }, { headers })
  }

  return redirect(safeReturnTo(returnTo) ?? '/clients', { headers })
}

export default function CreateClient({ actionData }: Route.ComponentProps) {
  const submit = useSubmit()
  const navigation = useNavigation()
  const [searchParams] = useSearchParams()
  const submitting = navigation.state === 'submitting'
  const returnTo = safeReturnTo(searchParams.get('returnTo'))

  const [values, setValues] = useState(emptyClientForm)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit({ ...toCreateClientInput(values), returnTo }, { method: 'post', encType: 'application/json' })
  }

  return (
    <div className="create-client-page">
      <h1>New Client</h1>

      <form className="entity-form" onSubmit={handleSubmit}>
        <ClientFormFields values={values} onChange={setValues} />

        {actionData?.error && <Message severity="error" text={actionData.error} />}

        <div className="form-actions">
          <LinkButton to={returnTo ?? '/clients'} label="Cancel" severity="secondary" text />
          <Button type="submit" label="Create Client" loading={submitting} />
        </div>
      </form>
    </div>
  )
}
