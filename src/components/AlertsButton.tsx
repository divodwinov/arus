import { Notification, TickCircle } from 'iconsax-react'
import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { db } from '../db/db'
import { usePayBill } from '../editors/BillsSheet'
import { useEditors } from '../editors/context'
import { useBills, useCategoryBudgets, useCategoryMap, useGoals, useGoalTxs, useSetting } from '../hooks/data'
import { buildAlerts, markSeen, readSeen, type Alert } from '../lib/alerts'
import { exportBackup } from '../lib/backup'
import { lastPayday } from '../lib/budget'
import { goalProgress } from '../lib/goals'
import { Ico } from '../lib/icons'
import { spring } from '../lib/motion'
import { allHidden, subscribeHidden } from '../lib/privacy'
import { CategoryBadge } from './ui/CategoryBadge'
import { Sheet, SheetHeader, SheetTextButton } from './ui/Sheet'
import { useToast } from './ui/Toast'

const TONE_DOT = { urgent: '#FF6B76', warn: '#F6A93B', info: 'var(--accent)' } as const

/** What needs attention, worked out from the data each time. */
function useAlerts(): Alert[] {
  const bills = useBills()
  const categories = useCategoryMap()
  const budgets = useCategoryBudgets()
  const goals = useGoals()
  const goalTxs = useGoalTxs()
  const payday = useSetting<number>('paydayDay', 1)
  const lastBackupAt = useSetting<number | null>('lastBackupAt', null)
  const txCount = useLiveQuery(() => db.transactions.count(), [], 0)
  return useMemo(
    () =>
      buildAlerts({
        bills,
        categories,
        budgets,
        periodStart: lastPayday(new Date(), payday).getTime(),
        goals: goals.map((goal) => ({ goal, progress: goalProgress(goal, goalTxs) })),
        lastBackupAt,
        txCount,
      }),
    [bills, categories, budgets, payday, goals, goalTxs, lastBackupAt, txCount],
  )
}

/** The bell in the Summary header, with a count of unread alerts, and the list it opens. */
export function AlertsButton({ className = '' }: { className?: string }) {
  const alerts = useAlerts()
  const [seen, setSeen] = useState(readSeen)
  const [open, setOpen] = useState(false)
  const unread = alerts.filter((a) => !seen.has(a.id)).length

  const show = () => {
    setOpen(true)
    const ids = alerts.map((a) => a.id)
    markSeen(ids)
    // keep the unread dots in the list until it closes
    setTimeout(() => setSeen(new Set(ids)), 400)
  }

  return (
    <>
      <motion.button
        type="button"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        title="Notifications"
        onClick={show}
        whileTap={{ scale: 0.9 }}
        transition={spring}
        className={`glass relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink ${className}`}
      >
        <Ico icon={Notification} size={20} variant="Linear" />
        {unread > 0 && (
          <span className="num absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#FF6B76] px-1 text-[11px] font-bold text-white shadow-[0_0_0_2px_var(--bg)]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </motion.button>
      <AlertsSheet open={open} alerts={alerts} onClose={() => setOpen(false)} />
    </>
  )
}

function AlertsSheet({ open, alerts, onClose }: { open: boolean; alerts: Alert[]; onClose: () => void }) {
  const { openBillForm, openCategory, openGoal } = useEditors()
  const pay = usePayBill()
  const toast = useToast()
  const hidden = useSyncExternalStore(subscribeHidden, allHidden)
  const mask = (t: string) => (hidden ? t.replace(/−?Rp [\d.,]+[KMB]?/g, 'Rp ••••') : t)

  const go = async (a: Alert) => {
    const t = a.target
    if (t.kind === 'backup') {
      try {
        const n = await exportBackup()
        toast({ message: `Backed up · ${n} transactions` })
      } catch {
        // share sheet dismissed
      }
      return
    }
    onClose()
    if (t.kind === 'bill') openBillForm({ bill: t.bill })
    else if (t.kind === 'category') openCategory({ category: t.category })
    else openGoal(t.goal.id)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Notifications"
      header={<SheetHeader left={<span />} title="Notifications" right={<SheetTextButton strong onClick={onClose}>Done</SheetTextButton>} />}
    >
      <div className="px-5 pt-2 pb-8">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <Ico icon={TickCircle} size={40} color="#34D399" variant="Bulk" />
            <p className="text-[16px] font-semibold text-ink">All clear</p>
            <p className="max-w-[260px] text-[13px] text-ink-3">Bills due soon, budgets running low and goals falling behind show up here.</p>
          </div>
        ) : (
          <div className="glass divide-y divide-hairline rounded-[16px] px-4">
            {alerts.map((a) => (
              <div key={a.id} className="flex min-h-[68px] items-center gap-3 py-2.5">
                <button type="button" onClick={() => void go(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="relative shrink-0">
                    <CategoryBadge icon={a.icon} color={a.color} size={40} />
                    <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full shadow-[0_0_0_2px_var(--bg)]" style={{ background: TONE_DOT[a.tone] }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">{a.title}</span>
                    <span className="block text-[12px] leading-snug text-ink-3">{mask(a.detail)}</span>
                  </span>
                </button>
                {a.target.kind === 'bill' && (
                  <button
                    type="button"
                    onClick={() => a.target.kind === 'bill' && void pay(a.target.bill)}
                    className="min-h-9 shrink-0 rounded-full bg-accent-ink px-3.5 text-[13px] font-semibold text-on-accent"
                  >
                    Paid
                  </button>
                )}
                {a.target.kind === 'backup' && (
                  <button type="button" onClick={() => void go(a)} className="glass min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold text-accent-ink">
                    Back up
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 px-1 text-[12px] leading-relaxed text-ink-3">Updated from your data. An item goes away once it's dealt with.</p>
      </div>
    </Sheet>
  )
}
