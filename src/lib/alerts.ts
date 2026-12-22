import type { Bill, Category, Goal } from '../db/db'
import { billStatus, dueLabel } from './bills'
import type { CategoryBudget } from './categoryBudget'
import { formatRp } from './format'
import type { GoalProgress } from './goals'

/**
 * The notification inbox. Nothing is stored: alerts are worked out from the data each time,
 * so one disappears by itself once it's dealt with (bill paid, back under budget, …).
 * Each id includes what it's about (the bill's month, the budget's period), so a new
 * occurrence counts as unread again.
 */

export type AlertTone = 'urgent' | 'warn' | 'info'

export type AlertTarget = { kind: 'bill'; bill: Bill } | { kind: 'category'; category: Category } | { kind: 'goal'; goal: Goal } | { kind: 'backup' }

export interface Alert {
  id: string
  tone: AlertTone
  title: string
  detail: string
  /** icon name from lib/icons */
  icon: string
  color: string
  target: AlertTarget
}

const DAY = 86_400_000
const TONE_ORDER: Record<AlertTone, number> = { urgent: 0, warn: 1, info: 2 }

export function buildAlerts(input: {
  bills: Bill[]
  categories: Map<number, Category>
  budgets: CategoryBudget[]
  /** start of the current pay period, to tell periods apart */
  periodStart: number
  goals: { goal: Goal; progress: GoalProgress }[]
  lastBackupAt: number | null
  txCount: number
  now?: Date
}): Alert[] {
  const now = input.now ?? new Date()
  const out: Alert[] = []

  for (const b of input.bills) {
    if (!b.active) continue
    const s = billStatus(b, now)
    if (s.daysUntil > 3) continue
    const cat = b.categoryId != null ? input.categories.get(b.categoryId) : undefined
    out.push({
      id: `bill:${b.id}:${b.paidThrough}`,
      tone: s.state === 'overdue' ? 'urgent' : s.daysUntil <= 1 ? 'warn' : 'info',
      title: b.name,
      detail: `${dueLabel(s)}${s.unpaid > 1 ? ` · ${s.unpaid} months unpaid` : ''} · ${formatRp(b.amount)}`,
      icon: cat?.icon ?? 'Calendar',
      color: cat?.color ?? '#94A3B8',
      target: { kind: 'bill', bill: b },
    })
  }

  for (const b of input.budgets) {
    if (b.state === 'ok') continue
    out.push({
      id: `budget:${b.category.id}:${b.state}:${input.periodStart}`,
      tone: b.state === 'over' ? 'urgent' : 'warn',
      title: `${b.category.name} budget`,
      detail: b.state === 'over' ? `Over by ${formatRp(-b.left)} this period` : `${Math.round(b.ratio * 100)}% used · ${formatRp(b.left)} left`,
      icon: b.category.icon,
      color: b.category.color,
      target: { kind: 'category', category: b.category },
    })
  }

  const month = `${now.getFullYear()}-${now.getMonth()}`
  for (const { goal, progress } of input.goals) {
    if (progress.status !== 'behind' && progress.status !== 'overdue') continue
    out.push({
      id: `goal:${goal.id}:${progress.status}:${month}`,
      tone: progress.status === 'overdue' ? 'warn' : 'info',
      title: goal.name,
      detail:
        progress.status === 'overdue'
          ? `Past its date · ${formatRp(progress.remaining)} to go`
          : `Behind · save ${formatRp(progress.perMonth ?? 0)} a month to make it`,
      icon: goal.icon,
      color: goal.color,
      target: { kind: 'goal', goal },
    })
  }

  const since = input.lastBackupAt ? Math.floor((now.getTime() - input.lastBackupAt) / DAY) : null
  if (input.txCount >= 20 && (since == null || since >= 30)) {
    out.push({
      id: `backup:${month}`,
      tone: 'info',
      title: 'Back up your data',
      detail: since == null ? 'Your records are only on this phone. Save a copy.' : `Last backup was ${since} days ago.`,
      icon: 'SecuritySafe',
      color: '#22B5C9',
      target: { kind: 'backup' },
    })
  }

  return out.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
}

const KEY = 'arus-seen-alerts'

export function readSeen(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Remember these as read; ids of alerts that are gone are dropped. */
export function markSeen(ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify(ids))
}
