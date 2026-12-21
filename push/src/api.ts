/**
 * Arus push: the reminder notifications for the Home Screen web app.
 *
 * Privacy: Arus keeps your data on your phone. This worker only stores the push subscription and
 * a list of times with a reminder kind ("daily", "bill due tomorrow"...) and a bill's number.
 * No names, amounts or transactions: the phone fills those in from its own data when the
 * notification arrives.
 */
import { b64uDecode, type Subscription } from './webpush'

export interface Env {
  DB: D1Database
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_JWK: string
  VAPID_SUBJECT: string
}

type Kind = 'test' | 'daily' | 'bill-tomorrow' | 'bill-today' | 'bill-late'

/** what a notification says if the phone can't fill in the details */
const TEXT: Record<Kind, { title: string; body: string; open: 'chat' | 'bills' }> = {
  test: { title: 'Notifications work', body: 'Arus will remind you at the times you set.', open: 'chat' },
  daily: { title: 'Anything to log today?', body: 'Type it like a chat: “kopi 22rb pake gopay”.', open: 'chat' },
  'bill-tomorrow': { title: 'A bill is due tomorrow', body: 'Open Arus to see it, then tap Paid when it’s done.', open: 'bills' },
  'bill-today': { title: 'A bill is due today', body: 'Open Arus to see it, then tap Paid when it’s done.', open: 'bills' },
  'bill-late': { title: 'A bill is overdue', body: 'Open Arus to see it.', open: 'bills' },
}

const ORIGINS = [/^https:\/\/([a-z0-9-]+\.)?arus-keuangan\.pages\.dev$/, /^http:\/\/localhost:\d+$/]
// push services of Safari/iOS, Chrome, Firefox and Edge; nothing else is ever called
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/]

const MAX_JOBS = 60
export const DAY = 86_400_000

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  return ORIGINS.some((r) => r.test(origin))
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
    : {}
}

const json = (req: Request, data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } })

async function subId(endpoint: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))
  return [...h.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function validSubscription(s: unknown): s is Subscription {
  const x = s as Partial<Subscription> | null
  if (!x || typeof x.endpoint !== 'string' || typeof x.p256dh !== 'string' || typeof x.auth !== 'string') return false
  if (x.endpoint.length > 1024) return false
  try {
    const u = new URL(x.endpoint)
    if (u.protocol !== 'https:' || !PUSH_HOSTS.some((r) => r.test(u.hostname))) return false
    return b64uDecode(x.p256dh).length === 65 && b64uDecode(x.auth).length === 16
  } catch {
    return false
  }
}

async function readJson(req: Request): Promise<unknown> {
  const text = await req.text()
  if (text.length > 16_384) throw new Error('too big')
  return JSON.parse(text)
}

/** HTTP API, served by the Pages site under /api/push/ (prefix already stripped from `path`). */
export async function handle(req: Request, env: Env, path: string): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  let body: Record<string, unknown>
  try {
    body = (await readJson(req)) as Record<string, unknown>
  } catch {
    return json(req, { error: 'bad request' }, 400)
  }
  const now = Date.now()

  if (req.method === 'POST' && path === '/subscribe') {
    const sub = body.subscription
    if (!validSubscription(sub)) return json(req, { error: 'bad subscription' }, 400)
    const id = await subId(sub.endpoint)
    await env.DB.prepare(
      'INSERT INTO subs (id, endpoint, p256dh, auth, created, seen) VALUES (?1, ?2, ?3, ?4, ?5, ?5) ON CONFLICT(id) DO UPDATE SET p256dh = ?3, auth = ?4, seen = ?5',
    )
      .bind(id, sub.endpoint, sub.p256dh, sub.auth, now)
      .run()
    return json(req, { id })
  }

  if (req.method === 'PUT' && path === '/schedule') {
    const id = typeof body.id === 'string' ? body.id : ''
    const exists = await env.DB.prepare('SELECT 1 FROM subs WHERE id = ?1').bind(id).first()
    if (!exists) return json(req, { error: 'unknown subscription' }, 404)
    const items = Array.isArray(body.items) ? body.items.slice(0, MAX_JOBS) : []
    const rows: { at: number; payload: string }[] = []
    for (const it of items as { at?: unknown; kind?: unknown; billId?: unknown }[]) {
      const at = Number(it.at)
      const kind = it.kind as Kind
      if (!Number.isFinite(at) || at <= now || at > now + 32 * DAY || !(kind in TEXT)) continue
      const billId = kind === 'daily' ? undefined : Number.isInteger(it.billId) ? (it.billId as number) : undefined
      rows.push({ at, payload: JSON.stringify({ kind, billId, ...TEXT[kind], tag: billId != null ? `bill-${billId}` : kind }) })
    }
    await env.DB.batch([
      // keep what is already due: the cron worker is about to send it
      env.DB.prepare('DELETE FROM jobs WHERE sub = ?1 AND at > ?2').bind(id, now),
      env.DB.prepare('UPDATE subs SET seen = ?2 WHERE id = ?1').bind(id, now),
      ...rows.map((r) => env.DB.prepare('INSERT INTO jobs (sub, at, payload) VALUES (?1, ?2, ?3)').bind(id, r.at, r.payload)),
    ])
    return json(req, { scheduled: rows.length })
  }

  // "Send a test notification": due now, so the cron worker sends it within a minute
  if (req.method === 'POST' && path === '/test') {
    const id = typeof body.id === 'string' ? body.id : ''
    const exists = await env.DB.prepare('SELECT 1 FROM subs WHERE id = ?1').bind(id).first()
    if (!exists) return json(req, { error: 'unknown subscription' }, 404)
    await env.DB.batch([
      env.DB.prepare("DELETE FROM jobs WHERE sub = ?1 AND json_extract(payload, '$.kind') = 'test'").bind(id),
      env.DB.prepare('INSERT INTO jobs (sub, at, payload) VALUES (?1, ?2, ?3)').bind(id, now, JSON.stringify({ kind: 'test', ...TEXT.test, tag: 'test' })),
    ])
    return json(req, { ok: true })
  }

  if (req.method === 'POST' && path === '/unsubscribe') {
    const id = typeof body.id === 'string' ? body.id : ''
    await env.DB.batch([env.DB.prepare('DELETE FROM jobs WHERE sub = ?1').bind(id), env.DB.prepare('DELETE FROM subs WHERE id = ?1').bind(id)])
    return json(req, { ok: true })
  }

  return json(req, { error: 'not found' }, 404)
}

