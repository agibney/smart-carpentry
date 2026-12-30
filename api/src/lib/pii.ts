import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'

// Application-level PII encryption — see "PII encryption approach" in docs/requirements.md.
// AES-256-GCM (random IV per value) for the *Encrypted columns, plus a deterministic,
// keyed HMAC-SHA256 hash for the fields that need exact-match lookup (email, phone).
//
// Never log plaintext values passed through here, and never include them in error messages.

const KEY_BYTES = 32
const IV_BYTES = 12
const FORMAT_VERSION = 'v1'

// Read and validated once at module load, so a missing/malformed key fails the API at
// startup (app.ts imports the clients router, which imports this) rather than on the first
// client write.
function loadKey(name: string): Buffer {
  const raw = process.env[name]
  if (!raw) {
    throw new Error(
      `${name} is not set — generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`,
    )
  }
  const key = Buffer.from(raw, 'base64')
  if (key.length !== KEY_BYTES) {
    throw new Error(`${name} must be ${KEY_BYTES} bytes, base64-encoded (got ${key.length} bytes)`)
  }
  return key
}

const encryptionKey = loadKey('PII_ENCRYPTION_KEY')
const hmacKey = loadKey('PII_HMAC_KEY')

// Stored format: v1:<iv>:<authTag>:<ciphertext>, each base64. The version prefix leaves room
// for key rotation later (a v2 written under a new key, with v1 still decryptable).
export function encryptPii(plain: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv)
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [FORMAT_VERSION, iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join(':')
}

// Throws if the value is malformed, was tampered with, or was written under a different key
// (GCM's auth tag check fails).
export function decryptPii(stored: string): string {
  const [version, iv, tag, ciphertext] = stored.split(':')
  if (version !== FORMAT_VERSION || !iv || !tag || ciphertext === undefined) {
    throw new Error('Unrecognized encrypted PII format')
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey, Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8')
}

export type HashablePii = 'email' | 'phone'

// Emails: trimmed + lowercased. Phones: digits only, so "(555) 123-4567" and "555-123-4567"
// hash identically — a slight extension of requirements.md's trim/lowercase rule.
export function normalizePii(kind: HashablePii, value: string): string {
  return kind === 'email' ? value.trim().toLowerCase() : value.replace(/\D/g, '')
}

export function hashPii(kind: HashablePii, value: string): string {
  return createHmac('sha256', hmacKey).update(normalizePii(kind, value)).digest('hex')
}

// Masked views for anyone who isn't the business owner ("masked from anyone but the owner",
// requirements.md). Pure — they only ever see an already-decrypted value.
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  if (at < 1) return '•••'
  return `${email[0]}•••${email.slice(at)}`
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `•••-•••-${digits.slice(-4)}`
}

export function maskAddress(_address: string): string {
  return '••••••'
}
