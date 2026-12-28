import { useEffect } from 'react'
import { db } from '../db/db'
import { useEditors } from '../editors/context'
import { useBills, useCachedLiveQuery, useSetting } from '../hooks/data'
import { isNative } from '../lib/native'
import { onReminderTap, syncReminders } from '../lib/reminders'
import { onWebPushTap, syncWebPush } from '../lib/webpush'

/**
 * Keeps reminder notifications in step with the data, and opens the right screen on a tap.
 * iOS and Android apps: scheduled on the phone. Home Screen web app: sent by the push server, if turned on.
 */
export function ReminderSync() {
  const { openChat, openBills } = useEditors()
  const daily = useSetting<boolean>('dailyReminder', true)
  const time = useSetting<string>('reminderTime', '21:00')
  const billsOn = useSetting<boolean>('billReminders', true)
  const permissionAsked = useSetting<number>('notifyPermissionAt', 0)
  const pushId = useSetting<string>('pushId', '')
  const bills = useBills()
  const d = new Date()
  const today0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const loggedToday = useCachedLiveQuery(`logged-today:${today0}`, () => db.transactions.where('date').aboveOrEqual(today0).count(), [today0], 0) > 0

  useEffect(() => {
    const plan = { daily, time, bills: billsOn, billList: bills, loggedToday }
    if (isNative) {
      void syncReminders(plan).catch(() => undefined)
      return
    }
    if (!pushId) return
    // wait for edits to settle before telling the server
    let sent = false
    const send = () => {
      if (sent) return
      sent = true
      void syncWebPush(plan).catch(() => undefined)
    }
    const t = setTimeout(send, 800)
    // leaving Arus right after a change: send it now, a suspended app never gets to the timer
    const onHide = () => document.visibilityState === 'hidden' && send()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [daily, time, billsOn, bills, loggedToday, permissionAsked, pushId])

  useEffect(() => {
    const go = (open: 'chat' | 'bills') => (open === 'bills' ? openBills() : openChat())
    const a = onReminderTap(go)
    const b = onWebPushTap(go)
    return () => {
      a()
      b()
    }
  }, [openBills, openChat])

  return null
}
