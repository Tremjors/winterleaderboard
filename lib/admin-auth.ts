import 'server-only'

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const ADMIN_COOKIE_NAME = 'winter_project_admin'
const SESSION_TTL_SECONDS = 60 * 60 * 12
const MAX_SESSION_TOKEN_LENGTH = 2048
const TOKEN_VERSION = 1

type AdminAuthConfig = {
  username: string
  password: string
  sessionSecret: string
}

type AdminSessionPayload = {
  v: number
  sub: string
  iat: number
  exp: number
}

export type AdminSession = {
  username: string
}

export class AdminSessionError extends Error {
  constructor(message = 'Admin authentication is required.') {
    super(message)
    this.name = 'AdminSessionError'
  }
}

function readRequiredEnv(name: string): string | null {
  const value = process.env[name]?.trim()
  return value ? value : null
}

function getAdminAuthConfig(): AdminAuthConfig | null {
  const username = readRequiredEnv('ADMIN_USERNAME')
  const password = readRequiredEnv('ADMIN_PASSWORD')
  const sessionSecret = readRequiredEnv('ADMIN_SESSION_SECRET')

  if (!username || !password || !sessionSecret) {
    return null
  }

  return { username, password, sessionSecret }
}

export function isAdminAuthConfigured() {
  return getAdminAuthConfig() !== null
}

function safeEqualText(left: string, right: string) {
  const leftDigest = createHash('sha256').update(left).digest()
  const rightDigest = createHash('sha256').update(right).digest()

  return timingSafeEqual(leftDigest, rightDigest)
}

export function verifyAdminCredentials(username: string, password: string) {
  const config = getAdminAuthConfig()

  if (!config) {
    return {
      ok: false as const,
      reason: 'not-configured' as const,
    }
  }

  const usernameMatches = safeEqualText(username, config.username)
  const passwordMatches = safeEqualText(password, config.password)

  if (!usernameMatches || !passwordMatches) {
    return {
      ok: false as const,
      reason: 'invalid' as const,
    }
  }

  return {
    ok: true as const,
    username: config.username,
  }
}

function signPayload(encodedPayload: string, secret: string) {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url')
}

function encodeSessionToken(session: AdminSession, secret: string) {
  const now = Math.floor(Date.now() / 1000)
  const payload: AdminSessionPayload = {
    v: TOKEN_VERSION,
    sub: session.username,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signPayload(encodedPayload, secret)

  return `${encodedPayload}.${signature}`
}

function decodeSessionToken(
  token: string,
  expectedUsername: string,
  secret: string,
): AdminSession | null {
  if (!token || token.length > MAX_SESSION_TOKEN_LENGTH) {
    return null
  }

  const parts = token.split('.')

  if (parts.length !== 2) {
    return null
  }

  const [encodedPayload, providedSignature] = parts

  if (!encodedPayload || !providedSignature) {
    return null
  }

  const expectedSignature = signPayload(encodedPayload, secret)

  if (!safeEqualText(providedSignature, expectedSignature)) {
    return null
  }

  let payload: AdminSessionPayload

  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as AdminSessionPayload
  } catch {
    return null
  }

  const now = Math.floor(Date.now() / 1000)

  if (
    payload.v !== TOKEN_VERSION ||
    typeof payload.sub !== 'string' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.iat) ||
    !Number.isFinite(payload.exp)
  ) {
    return null
  }

  if (payload.iat > now + 60 || payload.exp <= now) {
    return null
  }

  if (payload.exp > payload.iat + SESSION_TTL_SECONDS + 60) {
    return null
  }

  if (!safeEqualText(payload.sub, expectedUsername)) {
    return null
  }

  return { username: payload.sub }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const config = getAdminAuthConfig()

  if (!config) {
    return null
  }

  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value

  if (!token) {
    return null
  }

  return decodeSessionToken(token, config.username, config.sessionSecret)
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession()

  if (!session) {
    throw new AdminSessionError()
  }

  return session
}

export async function setAdminSessionCookie() {
  const config = getAdminAuthConfig()

  if (!config) {
    throw new Error(
      'Admin authentication is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET.',
    )
  }

  const token = encodeSessionToken({ username: config.username }, config.sessionSecret)
  const cookieStore = await cookies()

  cookieStore.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(ADMIN_COOKIE_NAME)
}

function getJwtRoleClaim(key: string): string | null {
  const parts = key.split('.')

  if (parts.length !== 3 || !parts[1]) {
    return null
  }

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    ) as { role?: unknown }

    return typeof payload.role === 'string' ? payload.role : null
  } catch {
    return null
  }
}

export function getAdminSupabaseClient(): SupabaseClient {
  const url = readRequiredEnv('NEXT_PUBLIC_SUPABASE_URL')
  // Dedicated privileged key only. Never fall back to the anon/publishable key:
  // admin writes must fail loudly instead of running under a restricted role.
  const privilegedKey =
    readRequiredEnv('SUPABASE_SERVICE_ROLE_KEY') ??
    readRequiredEnv('SUPABASE_SECRET_KEY')

  if (!url || !privilegedKey) {
    throw new Error(
      'Admin database writes are not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) on the server.',
    )
  }

  if (privilegedKey.startsWith('sb_publishable_')) {
    throw new Error(
      'Admin database writes are misconfigured: a publishable (anon) key was provided where a privileged key is required. Set SUPABASE_SERVICE_ROLE_KEY to the service_role/secret key for this project.',
    )
  }

  if (!privilegedKey.startsWith('sb_secret_')) {
    const role = getJwtRoleClaim(privilegedKey)

    if (role !== 'service_role') {
      throw new Error(
        `Admin database writes are misconfigured: the privileged key has role "${role ?? 'unknown'}" instead of "service_role". Set SUPABASE_SERVICE_ROLE_KEY to the service_role key for this project and restart the server.`,
      )
    }
  }

  return createClient(url, privilegedKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  })
}
