import { isNative } from './native'

/**
 * Backup to the user's own Google Drive, straight from the device: Arus has no server in between.
 *
 * Sign-in is Google's OAuth "implicit" flow by redirect (no popup, so it also works in an iPhone
 * home-screen app): we leave for accounts.google.com and come back with a 1-hour access token in
 * the URL fragment. Scope `drive.file` only lets Arus see files it created itself.
 * The token is kept for its hour so a second action doesn't need another sign-in.
 *
 * The iPhone app (Capacitor) is left out: Google blocks sign-in inside embedded web views.
 */

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim()
export const driveAvailable = !!CLIENT_ID && !isNative

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const TOKEN_KEY = 'arus-drive-token'
const PENDING_KEY = 'arus-drive-pending'
const RESUME_KEY = 'arus-drive-resume'
const FILE_NAME = 'Arus backup.json'

export type DriveAction = 'backup' | 'restore'

export class NeedsSignIn extends Error {
  constructor() {
    super('Sign in to Google Drive')
  }
}

function readToken(): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as { token: string; exp: number } | null
    return t && t.exp > Date.now() + 60_000 ? t.token : null
  } catch {
    return null
  }
}

export const signedIn = () => readToken() != null

/** Leave for Google's sign-in; `action` runs when we're back. */
export function signIn(action: DriveAction) {
  if (!CLIENT_ID) return
  const state = crypto.randomUUID()
  localStorage.setItem(PENDING_KEY, JSON.stringify({ action, state }))
  const p = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: `${location.origin}/`,
    response_type: 'token',
    scope: SCOPE,
    include_granted_scopes: 'true',
    state,
  })
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${p}`)
}

/**
 * Call once at start-up. Picks the token out of the URL after Google sends us back,
 * cleans the URL, and returns the action to finish (also kept for takeResumed()).
 */
export function catchRedirect(): DriveAction | null {
  if (!location.hash.includes('access_token=') && !location.hash.includes('error=')) return null
  const h = new URLSearchParams(location.hash.slice(1))
  history.replaceState(null, '', location.pathname + location.search)
  let pending: { action: DriveAction; state: string } | null = null
  try {
    pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null')
  } catch {
    // ignore
  }
  localStorage.removeItem(PENDING_KEY)
  const token = h.get('access_token')
  // a token we didn't ask for is ignored
  if (!pending || h.get('state') !== pending.state || !token) return null
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, exp: Date.now() + Number(h.get('expires_in') ?? 3600) * 1000 }))
  // kept in storage, not memory: on a laptop the app runs in an iframe of this page
  localStorage.setItem(RESUME_KEY, pending.action)
  return pending.action
}

/** Whether we just came back from sign-in with something to finish. */
export const hasResumed = () => localStorage.getItem(RESUME_KEY) != null

/** The action to finish after sign-in, once. */
export function takeResumed(): DriveAction | null {
  const a = localStorage.getItem(RESUME_KEY) as DriveAction | null
  localStorage.removeItem(RESUME_KEY)
  return a === 'backup' || a === 'restore' ? a : null
}

async function api(url: string, init: RequestInit = {}): Promise<Response> {
  const token = readToken()
  if (!token) throw new NeedsSignIn()
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY)
    throw new NeedsSignIn()
  }
  if (!res.ok) throw new Error(`Google Drive error (${res.status})`)
  return res
}

async function findFile(): Promise<{ id: string; modifiedTime: string } | null> {
  const q = encodeURIComponent(`name = '${FILE_NAME}' and trashed = false`)
  const res = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&fields=files(id,modifiedTime)`)
  const { files } = (await res.json()) as { files: { id: string; modifiedTime: string }[] }
  return files[0] ?? null
}

/** Save the backup as "Arus backup.json" in the user's Drive, replacing the previous one. */
export async function uploadBackup(json: string): Promise<void> {
  const existing = await findFile()
  const body = new Blob([json], { type: 'application/json' })
  if (existing) {
    await api(`https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`, { method: 'PATCH', body })
    return
  }
  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' })], { type: 'application/json' }))
  form.append('file', body)
  await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body: form })
}

/** The backup's text, or null when there's none in Drive yet. */
export async function downloadBackup(): Promise<string | null> {
  const f = await findFile()
  if (!f) return null
  return (await api(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`)).text()
}

/** Forget the token and revoke it at Google. */
export async function signOut() {
  const token = readToken()
  localStorage.removeItem(TOKEN_KEY)
  if (token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {})
}
