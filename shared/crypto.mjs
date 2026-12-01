/**
 * Passphrase based encryption shared by the browser and the reminder script.
 *
 * Web Crypto is available both in browsers and in Node 18+, so this exact
 * module runs unmodified in GitHub Actions. That is deliberate: the browser
 * can never write a document the cron job is unable to read.
 */

export const KDF_ITERATIONS = 210000

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export function toB64(bytes) {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

export function fromB64(value) {
  const binary = atob(value)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export function newSalt() {
  return toB64(crypto.getRandomValues(new Uint8Array(16)))
}

export async function deriveKey(passphrase, saltB64, iterations = KDF_ITERATIONS) {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    // Extractable so the browser can remember the key for the session only.
    true,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptDoc(doc, key, saltB64, iterations = KDF_ITERATIONS) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(doc)),
  )
  return {
    v: 1,
    alg: 'AES-GCM-256/PBKDF2-SHA256',
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: saltB64 },
    iv: toB64(iv),
    ciphertext: toB64(new Uint8Array(ciphertext)),
  }
}

export async function decryptWithKey(envelope, key) {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(envelope.iv) },
    key,
    fromB64(envelope.ciphertext),
  )
  return JSON.parse(decoder.decode(plaintext))
}

export async function decryptDoc(envelope, passphrase) {
  const iterations = envelope?.kdf?.iterations ?? KDF_ITERATIONS
  const key = await deriveKey(passphrase, envelope.kdf.salt, iterations)
  return decryptWithKey(envelope, key)
}

export async function exportKey(key) {
  return JSON.stringify(await crypto.subtle.exportKey('jwk', key))
}

export async function importKey(serialized) {
  return crypto.subtle.importKey(
    'jwk',
    JSON.parse(serialized),
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt'],
  )
}

export function isEncrypted(doc) {
  return Boolean(
    doc &&
      typeof doc.ciphertext === 'string' &&
      doc.kdf &&
      typeof doc.kdf.salt === 'string',
  )
}
