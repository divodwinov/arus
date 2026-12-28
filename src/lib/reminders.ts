/**
 * Reminder notifications. In the iOS and Android apps they're scheduled on the phone (no server); the Home
 * Screen web app gets the same plan as Web Push from a small server (see lib/webpush.ts).
 *   - daily: "Anything to log today?" at the chosen time, for the next 14 days,
 *     (worded "Anything else…" once something has been logged that day)
 *   - bills: 09:00 the day before and on the due day
 * Everything is rescheduled whenever bills, settings or today's log change.
 */
import type { Bill } from '../db/db'
import { billStatus, nextDue } from './bills'
import { formatRp } from './format'
import { isAndroid, isNative } from './native'

export interface ReminderPlan {
  daily: boolean
  time: string
  bills: boolean
  billList: Bill[]
  loggedToday: boolean
}

export interface PlannedNotification {
  id: number
  title: string
  body: string
  at: Date
  open: 'chat' | 'bills'
  kind: 'daily' | 'bill-tomorrow' | 'bill-today' | 'bill-late'
  billId?: number
}

/** Pure: what to schedule from `now` on. */
export function planReminders(p: ReminderPlan, now = new Date()): PlannedNotification[] {
  const out: PlannedNotification[] = []
  const [h, m] = p.time.split(':').map(Number)
  if (p.daily) {
    for (let i = 0; i < 14; i++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h || 21, m || 0)
      if (at <= now) continue
      out.push({ id: 1000 + i, title: i === 0 && p.loggedToday ? 'Anything else to log today?' : 'Anything to log today?', body: 'Type it like a chat: “kopi 22rb pake gopay”.', at, open: 'chat', kind: 'daily' })
    }
  }
  if (p.bills) {
    for (const b of p.billList) {
      if (!b.active) continue
      const due = nextDue(b)
      const late = billStatus(b, now).state === 'overdue'
      const dayBefore = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, 9, 0)
      const onDay = new Date(due.getFullYear(), due.getMonth(), due.getDate(), 9, 0)
      const amount = formatRp(b.amount)
      if (dayBefore > now) out.push({ id: 2000 + b.id * 2, title: `${b.name} is due tomorrow`, body: `${amount} · tap Paid in Arus when it's done.`, at: dayBefore, open: 'bills', kind: 'bill-tomorrow', billId: b.id })
      if (onDay > now) out.push({ id: 2001 + b.id * 2, title: `${b.name} is due today`, body: `${amount} · tap Paid in Arus when it's done.`, at: onDay, open: 'bills', kind: 'bill-today', billId: b.id })
      else if (late) {
        // still unpaid: one nudge tomorrow morning
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0)
        out.push({ id: 2001 + b.id * 2, title: `${b.name} is overdue`, body: `${amount} · was due ${due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.`, at, open: 'bills', kind: 'bill-late', billId: b.id })
      }
    }
  }
  // iOS keeps at most 64 pending notifications
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 60)
}

/**
 * The module, not the plugin itself: a Capacitor plugin is a proxy that answers to every name, so
 * returning it from a promise makes `await` call its non-existent `then()`, which throws.
 */
const plugin = () => import('@capacitor/local-notifications')

export async function notificationPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unavailable'> {
  if (!isNative) return 'unavailable'
  const { LocalNotifications } = await plugin()
  const { display } = await LocalNotifications.checkPermissions()
  return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNative) return false
  const { LocalNotifications } = await plugin()
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}

/** Replace every scheduled reminder with the current plan. */
export async function syncReminders(p: ReminderPlan) {
  if (!isNative) return
  const { LocalNotifications: LN } = await plugin()
  if ((await LN.checkPermissions()).display !== 'granted') return
  const pending = await LN.getPending()
  if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
  const plan = planReminders(p)
  if (!plan.length) return
  // Android files notifications under a named channel, which the user can mute on its own
  if (isAndroid) await LN.createChannel({ id: 'reminders', name: 'Reminders', description: 'Daily reminder and bills', importance: 4, visibility: 0 })
  await LN.schedule({
    notifications: plan.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      schedule: { at: n.at, allowWhileIdle: true },
      extra: { open: n.open },
      // a reminder may be a few minutes late; an exact alarm would send people to a system settings screen first
      ...(isAndroid && { channelId: 'reminders', isExactNotification: false }),
    })),
  })
}

/** Open the right screen when a reminder is tapped. Returns a cleanup function. */
export function onReminderTap(handler: (open: 'chat' | 'bills') => void): () => void {
  if (!isNative) return () => {}
  let remove: (() => void) | undefined
  void plugin().then(({ LocalNotifications: LN }) =>
    LN.addListener('localNotificationActionPerformed', (e) => handler(e.notification.extra?.open === 'bills' ? 'bills' : 'chat')).then((h) => {
      remove = () => void h.remove()
    }),
  )
  return () => remove?.()
}
