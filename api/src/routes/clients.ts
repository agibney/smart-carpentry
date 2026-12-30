import { Router } from 'express'
import { db } from '../db/index.js'
import { clients } from '../db/schema.js'
import { HttpError } from '../lib/http-error.js'
import { decryptPii, encryptPii, hashPii, maskAddress, maskEmail, maskPhone } from '../lib/pii.js'
import { scopedTo } from '../lib/tenant.js'

const router = Router()

const PREFERRED_LANGUAGES = ['en', 'es'] as const

type ClientRow = typeof clients.$inferSelect

// The single place the "masked from anyone but the owner" rule (docs/requirements.md) is
// applied. *Encrypted and *Hash columns never leave this function — callers get plain
// phone/email/address fields, either decrypted (owner) or masked (everyone else).
export function serializeClient(row: ClientRow, roles: string[]) {
  const reveal = roles.includes('owner')
  const show = (stored: string | null, mask: (plain: string) => string) => {
    if (!stored) return null
    const plain = decryptPii(stored)
    return reveal ? plain : mask(plain)
  }

  return {
    id: row.id,
    name: row.name,
    phone: show(row.phoneEncrypted, maskPhone),
    email: show(row.emailEncrypted, maskEmail),
    address: show(row.addressEncrypted, maskAddress),
    notes: row.notes,
    preferredLanguage: row.preferredLanguage,
    createdAt: row.createdAt,
  }
}

// Trims, and treats empty/whitespace-only/non-string values as absent.
function optionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

router.get('/', async (req, res) => {
  const rows = await db.select().from(clients).where(scopedTo(clients.businessId, req.businessId))
  res.json(rows.map((row) => serializeClient(row, req.auth.roles)))
})

router.post('/', async (req, res) => {
  const body = req.body ?? {}

  const name = optionalString(body.name)
  if (!name) {
    throw new HttpError(400, 'name is required')
  }

  const phone = optionalString(body.phone)
  const email = optionalString(body.email)
  const address = optionalString(body.address)
  const preferredLanguage = optionalString(body.preferredLanguage)

  // Error messages name the field, never echo its value — these are PII.
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'email is not a valid email address')
  }

  if (phone && phone.replace(/\D/g, '').length < 7) {
    throw new HttpError(400, 'phone must contain at least 7 digits')
  }

  if (preferredLanguage && !(PREFERRED_LANGUAGES as readonly string[]).includes(preferredLanguage)) {
    throw new HttpError(400, `preferredLanguage must be one of: ${PREFERRED_LANGUAGES.join(', ')}`)
  }

  const [client] = await db
    .insert(clients)
    .values({
      businessId: req.businessId,
      name,
      phoneEncrypted: phone ? encryptPii(phone) : null,
      phoneHash: phone ? hashPii('phone', phone) : null,
      emailEncrypted: email ? encryptPii(email) : null,
      emailHash: email ? hashPii('email', email) : null,
      addressEncrypted: address ? encryptPii(address) : null,
      notes: optionalString(body.notes),
      preferredLanguage,
    })
    .returning()

  // Whoever just created the client already has these values, so the creator sees them
  // unmasked regardless of role.
  res.status(201).json(serializeClient(client, ['owner']))
})

export default router
