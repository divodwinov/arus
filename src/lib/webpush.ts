/**
 * Web Push for the Home Screen web app (iOS 16.4+ once Arus is added to the Home Screen).
 * The server (functions/api/push + the arus-push worker) only stores this phone's push
 * subscription and a list of times with a reminder kind and a bill's number. No names, amounts
 * or transactions leave the phone: the service worker fills those in when a notification arrives.
 */
import { getSetting, setSetting } from '../db/db'
import { isNative } from './native'
import { planReminders, type ReminderPlan } from './reminders'

const API = '/api/push'
// the server's VAPID public key (the private half is a Cloudflare secret)
const VAPID_PUBLIC = 'BOw3tJN1bdSs7WFZ39wds8UoG-53xigqTPDxSOIuGX44KIt2R5Q6HhDTpF0QBXIGxYZgzsYKmBf6BfPyTr5ETT4'

export const webPushSupported = () =>
  !isNative && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export type WebPushState = 'unsupported' | 'needs-install' | 'off' | 'on' | 'denied'

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export async function webPushState(): Promise<WebPushState> {
  if (isNative) return 'unsupported'
  // on iPhone, push exists only for an app added to the Home Screen
  if (isIOS() && !standalone()) return 'needs-install'
  if (!webPushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const id = await getSetting<string>('pushId', '')
  return id && Notification.permission === 'granted' ? 'on' : 'off'
}

function keyBytes(b64u: string): Uint8Array<ArrayBuffer> {
  const b = atob(b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4))
  const out = new Uint8Array(new ArrayBuffer(b.length))
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i)
  return out
}

async function post(path: string, body: unknown, method = 'POST') {
  const res = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
  if (!res.ok) throw Object.assign(new Error(`push ${path}: ${res.status}`), { status: res.status })
  return res.json()
}

/** Ask for permission (must run from a tap), subscribe, and register with the server. */
export async function enableWebPush(): Promise<WebPushState> {
  if (!webPushSupported()) return 'unsupported'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) }))
  const j = sub.toJSON()
  const { id } = await post('/subscribe', { subscription: { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth } })
  await setSetting('pushId', id)
  return 'on'
}

export async function disableWebPush() {
  const id = await getSetting<string>('pushId', '')
  await setSetting('pushId', '')
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    await sub?.unsubscribe()
  } catch {
    /* ignore */
  }
  if (id) await post('/unsubscribe', { id }).catch(() => undefined)
}

/** Ask the server for a test notification; it arrives within a minute. */
export async function sendTestPush() {
  await post('/test', { id: await getSetting<string>('pushId', '') })
}

/** Replace the server's schedule for this phone with the current plan. */
export async function syncWebPush(p: ReminderPlan) {
  const id = await getSetting<string>('pushId', '')
  if (!id || Notification.permission !== 'granted') return
  const items = planReminders(p).map((n) => ({ at: n.at.getTime(), kind: n.kind, billId: n.billId }))
  try {
    await post('/schedule', { id, items }, 'PUT')
  } catch (e) {
    // the server forgot this phone (e.g. unused for 60 days): subscribe again quietly
    if ((e as { status?: number }).status === 404) {
      await setSetting('pushId', '')
      if ((await enableWebPush().catch(() => 'off')) === 'on') await post('/schedule', { id: await getSetting<string>('pushId', ''), items }, 'PUT')
    }
  }
}

/** Screen a tapped notification asks for: from the URL (?open=) or a message from the service worker. */
export function onWebPushTap(handler: (open: 'chat' | 'bills') => void): () => void {
  if (isNative || typeof window === 'undefined') return () => {}
  const q = new URLSearchParams(location.search).get('open')
  if (q === 'chat' || q === 'bills') {
    const u = new URL(location.href)
    u.searchParams.delete('open')
    history.replaceState(history.state, '', u)
    setTimeout(() => handler(q), 400)
  }
  if (!('serviceWorker' in navigator)) return () => {}
  const onMsg = (e: MessageEvent) => {
    if (e.data?.type === 'arus-open') handler(e.data.open === 'bills' ? 'bills' : 'chat')
  }
  navigator.serviceWorker.addEventListener('message', onMsg)
  return () => navigator.serviceWorker.removeEventListener('message', onMsg)
}
