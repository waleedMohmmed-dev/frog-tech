'use client'

import {
  getSetting,
  setSetting,
  type OwnerAuthRecord,
} from '@/lib/db'

const SESSION_KEY = 'pwms_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const PBKDF2_ITERATIONS = 150_000
const AUTH_SETTING_KEY = 'ownerAuth'

// Built-in single-owner account. Because this app is local-first, every
// browser has its own empty IndexedDB — embedding the owner credentials here
// guarantees the same login works everywhere and that the first-run "create
// account" screen can never appear for anyone else.
const EMBEDDED_OWNER: OwnerAuthRecord = {
  email: 'waleedmoh766@gmail.com',
  name: 'Waleed',
  salt: '60dd844a3f355f84ce2411f3b574a330',
  hash: '65e9bf7e824d3c0aaea691c62fa9f62e7e05bff04dd3bf6776a225d8d1c64cdb',
  iterations: 600_000,
  createdAt: 'embedded',
}

export interface Session {
  email: string
  name?: string
  expiresAt: number
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

async function deriveHash(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256,
  )
  return toHex(bits)
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function getOwnerAuth(): Promise<OwnerAuthRecord | undefined> {
  return (await getSetting<OwnerAuthRecord>(AUTH_SETTING_KEY)) ?? EMBEDDED_OWNER
}

export async function hasOwnerAccount(): Promise<boolean> {
  return (await getOwnerAuth()) !== undefined
}

export async function setupOwner(
  email: string,
  password: string,
  name?: string,
): Promise<void> {
  const existing = await getOwnerAuth()
  if (existing) throw new Error('Owner account already exists.')

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await deriveHash(password, salt, PBKDF2_ITERATIONS)
  const record: OwnerAuthRecord = {
    email: email.trim().toLowerCase(),
    name: name?.trim() || undefined,
    salt: toHex(salt.buffer as ArrayBuffer),
    hash,
    iterations: PBKDF2_ITERATIONS,
    createdAt: new Date().toISOString(),
  }
  await setSetting(AUTH_SETTING_KEY, record)
}

export async function verifyPassword(
  email: string,
  password: string,
): Promise<{ ok: boolean; name?: string }> {
  const record = await getOwnerAuth()
  if (!record) return { ok: false }
  if (record.email.toLowerCase() !== email.trim().toLowerCase()) return { ok: false }

  const hash = await deriveHash(
    password,
    fromHex(record.salt),
    record.iterations,
  )
  const ok = constantTimeEqual(hash, record.hash)
  return { ok, name: ok ? record.name : undefined }
}

export function startSession(account: { email: string; name?: string }): Session {
  const session: Session = {
    email: account.email,
    name: account.name,
    expiresAt: Date.now() + SESSION_TTL_MS,
  }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // ignore
  }
  return session
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    if (!session || typeof session.expiresAt !== 'number') return null
    if (session.expiresAt < Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    return null
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}
