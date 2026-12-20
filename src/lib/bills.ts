/**
 * Monthly bills (rent, electricity, subscriptions, instalments). Pure and testable.
 * A bill remembers the last month it was paid for (`paidThrough`, a month index y*12+m);
 * the next one is due on `dueDay` of the following month (31 → last day of shorter months).
 */
import type { Bill } from '../db/db'

const DAY = 86_400_000
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth()

export function dueDateOf(month: number, dueDay: number): Date {
  const y = Math.floor(month / 12)
  const m = month % 12
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(Math.max(dueDay, 1), last))
}

/**
 * For a new bill: if this month's due date has already passed, assume it was paid,
 * so the first reminder is next month.
 */
export function initialPaidThrough(dueDay: number, now = new Date()): number {
  const m = monthIndex(now)
  return dueDateOf(m, dueDay) < startOfDay(now) ? m : m - 1
}

export const nextDue = (b: Pick<Bill, 'paidThrough' | 'dueDay'>) => dueDateOf(b.paidThrough + 1, b.dueDay)

export type BillState = 'overdue' | 'today' | 'tomorrow' | 'soon' | 'later'

export interface BillStatus {
  due: Date
  /** negative when overdue */
  daysUntil: number
  state: BillState
  /** unpaid months up to and including the next due one (more than 1 only when overdue) */
  unpaid: number
}

export function billStatus(b: Pick<Bill, 'paidThrough' | 'dueDay'>, now = new Date()): BillStatus {
  const today = startOfDay(now)
  const due = nextDue(b)
  const daysUntil = Math.round((due.getTime() - today.getTime()) / DAY)
  let unpaid = 1
  while (dueDateOf(b.paidThrough + 1 + unpaid, b.dueDay) <= today) unpaid++
  const state: BillState = daysUntil < 0 ? 'overdue' : daysUntil === 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : daysUntil <= 7 ? 'soon' : 'later'
  return { due, daysUntil, state, unpaid }
}

/** Total of every unpaid bill occurrence due before `before` (e.g. the next payday). */
export function billsDueBefore(bills: Pick<Bill, 'paidThrough' | 'dueDay' | 'amount' | 'active'>[], before: Date): number {
  const limit = startOfDay(before)
  let sum = 0
  for (const b of bills) {
    if (!b.active) continue
    for (let m = b.paidThrough + 1; dueDateOf(m, b.dueDay) < limit; m++) sum += b.amount
  }
  return sum
}

/** "Due today", "Due tomorrow", "Due in 5 days", "Due Thu 25 Dec", "3 days late". */
export function dueLabel(s: BillStatus): string {
  if (s.state === 'overdue') return s.daysUntil === -1 ? '1 day late' : `${-s.daysUntil} days late`
  if (s.state === 'today') return 'Due today'
  if (s.state === 'tomorrow') return 'Due tomorrow'
  if (s.state === 'soon') return `Due in ${s.daysUntil} days`
  return `Due ${s.due.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`
}

/** Bills that need attention first: late, then soonest. */
export function sortBills<T extends Pick<Bill, 'paidThrough' | 'dueDay' | 'name'>>(bills: T[]): T[] {
  return [...bills].sort((a, b) => nextDue(a).getTime() - nextDue(b).getTime() || a.name.localeCompare(b.name))
}
