import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { type CreateClientInput, PREFERRED_LANGUAGES, type PreferredLanguage } from '../lib/types'

export type ClientFormValues = {
  name: string
  phone: string
  email: string
  address: string
  notes: string
  preferredLanguage: PreferredLanguage | null
}

export const emptyClientForm: ClientFormValues = {
  name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
  preferredLanguage: null,
}

// Empty strings become null — the API trims and validates; this only shapes the payload.
export function toCreateClientInput(values: ClientFormValues): CreateClientInput {
  return {
    name: values.name,
    phone: values.phone || null,
    email: values.email || null,
    address: values.address || null,
    notes: values.notes || null,
    preferredLanguage: values.preferredLanguage,
  }
}

type Props = {
  values: ClientFormValues
  onChange: (values: ClientFormValues) => void
}

// Shared by clients.create.tsx and the quick-add dialog on projects.create.tsx. Purely
// presentational — validation lives in the clients/create route action and the API.
// Ids are `client-` prefixed so they don't collide with the project form's own fields when
// rendered in the quick-add dialog on the same page.
export function ClientFormFields({ values, onChange }: Props) {
  const set = <K extends keyof ClientFormValues>(key: K, value: ClientFormValues[K]) =>
    onChange({ ...values, [key]: value })

  return (
    <>
      <div className="form-field">
        <label htmlFor="client-name">Name</label>
        <InputText id="client-name" value={values.name} onChange={(e) => set('name', e.target.value)} autoFocus />
      </div>

      <div className="form-field">
        <label htmlFor="client-phone">Phone</label>
        <InputText
          id="client-phone"
          type="tel"
          autoComplete="off"
          value={values.phone}
          onChange={(e) => set('phone', e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="client-email">Email</label>
        <InputText
          id="client-email"
          type="email"
          autoComplete="off"
          value={values.email}
          onChange={(e) => set('email', e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="client-address">Address</label>
        <InputTextarea
          id="client-address"
          rows={2}
          value={values.address}
          onChange={(e) => set('address', e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="client-language">Preferred language</label>
        <Dropdown
          id="client-language"
          value={values.preferredLanguage}
          onChange={(e) => set('preferredLanguage', e.value ?? null)}
          options={[...PREFERRED_LANGUAGES]}
          optionLabel="label"
          optionValue="value"
          placeholder="Not set"
          showClear
        />
      </div>

      <div className="form-field">
        <label htmlFor="client-notes">Notes</label>
        <InputTextarea id="client-notes" rows={3} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
    </>
  )
}
