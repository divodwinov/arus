import { useEffect } from 'react'
import { db } from '../db/db'
import { useEditors } from '../editors/context'
import { useBills, useCachedLiveQuery, useSetting } from '../hooks/data'
import { isNative } from '../lib/native'
import { onReminderTap, syncReminders } from '../lib/reminders'

/** iOS app only: keeps the scheduled reminder notifications in step with the data, and handles taps. */
export function ReminderSync() {
  const { openChat, openBills } = useEditors()
  const daily = useSetting<boolean>('dailyReminder', true)
  const time = useSetting<string>('reminderTime', '21:00')
  const billsOn = useSetting<boolean>('billReminders', true)
  const permissionAsked = useSetting<number>('notifyPermissionAt', 0)
  const bills = useBills()
  const d = new Date()
  const today0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const loggedToday = useCachedLiveQuery(`logged-today:${today0}`, () => db.transactions.where('date').aboveOrEqual(today0).count(), [today0], 0) > 0

  useEffect(() => {
    if (!isNative) return
    void syncReminders({ daily, time, bills: billsOn, billList: bills, loggedToday }).catch(() => undefined)
  }, [daily, time, billsOn, bills, loggedToday, permissionAsked])

  useEffect(() => onReminderTap((open) => (open === 'bills' ? openBills() : openChat())), [openBills, openChat])

  return null
}
