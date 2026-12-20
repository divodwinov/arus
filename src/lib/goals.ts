/** Savings goal math. Pure and testable: deposits are invest txs with goalId, withdrawals are withdraw txs. */
import type { Goal, Transaction } from '../db/db'

export type GoalStatus = 'done' | 'onTrack' | 'behind' | 'overdue' | 'open'

export interface GoalProgress {
  saved: number
  /** 0–100, capped */
  pct: number
  remaining: number
  /** months to save in, counting this month; null without a deadline */
  monthsLeft: number | null
  /** what to set aside each month to make the deadline (rounded up to Rp 1,000); null without a deadline */
  perMonth: number | null
  /** net deposits this calendar month */
  thisMonth: number
  status: GoalStatus
  /** without a deadline: expected finish, from the average of the last 3 months' deposits */
  eta: Date | null
}

type GoalTx = Pick<Transaction, 'type' | 'amount' | 'date' | 'goalId'>

const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth()

/** Last moment of the month `d` is in. */
export function endOfMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime()
}

export function goalSaved(goal: Pick<Goal, 'id' | 'startAmount'>, txs: GoalTx[]): number {
  let s = goal.startAmount
  for (const t of txs) {
    if (t.goalId !== goal.id) continue
    if (t.type === 'invest') s += t.amount
    else if (t.type === 'withdraw') s -= t.amount
  }
  return s
}

export function goalProgress(goal: Goal, txs: GoalTx[], now = new Date()): GoalProgress {
  const mine = txs.filter((t) => t.goalId === goal.id)
  const saved = goalSaved(goal, mine)
  const remaining = Math.max(goal.target - saved, 0)
  const pct = goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0
  const sign = (t: GoalTx) => (t.type === 'invest' ? t.amount : t.type === 'withdraw' ? -t.amount : 0)
  const thisMonth = mine.filter((t) => monthIndex(new Date(t.date)) === monthIndex(now)).reduce((n, t) => n + sign(t), 0)

  let monthsLeft: number | null = null
  let perMonth: number | null = null
  let status: GoalStatus = 'open'
  let eta: Date | null = null

  if (saved >= goal.target && goal.target > 0) status = 'done'

  if (goal.deadline != null) {
    monthsLeft = Math.max(monthIndex(new Date(goal.deadline)) - monthIndex(now) + 1, 0)
    // spread what was still missing at the start of this month, so this month's target doesn't move as you deposit
    const toGo = Math.max(goal.target - (saved - thisMonth), 0)
    perMonth = monthsLeft > 0 ? Math.ceil(toGo / monthsLeft / 1000) * 1000 : remaining
    if (status !== 'done') {
      if (now.getTime() > goal.deadline) status = 'overdue'
      else {
        // straight line from where it started to the target by the deadline
        const start = goal.createdAt
        const span = goal.deadline - start
        const expected = span > 0 ? goal.startAmount + ((goal.target - goal.startAmount) * Math.min((now.getTime() - start) / span, 1)) : goal.target
        status = saved >= expected * 0.9 ? 'onTrack' : 'behind'
      }
    }
  } else if (status !== 'done') {
    const since = now.getTime() - 90 * 864e5
    const recent = mine.filter((t) => t.date >= since).reduce((n, t) => n + sign(t), 0)
    if (recent > 0 && remaining > 0) {
      const months = Math.ceil(remaining / (recent / 3))
      eta = new Date(now.getFullYear(), now.getMonth() + months, 1)
    }
  }

  return { saved, pct, remaining, monthsLeft, perMonth, thisMonth, status, eta }
}

export const STATUS_LABEL: Record<GoalStatus, string> = {
  done: 'Reached',
  onTrack: 'On track',
  behind: 'Behind',
  overdue: 'Past deadline',
  open: 'No deadline',
}

/** Ready-made goals for the "New goal" form. */
export const GOAL_TEMPLATES: { name: string; icon: string; color: string }[] = [
  { name: 'Emergency fund', icon: 'SecuritySafe', color: '#34D399' },
  { name: 'Holiday', icon: 'Airplane', color: '#4CC9F0' },
  { name: 'New phone', icon: 'Mobile', color: '#A78BFA' },
  { name: 'Laptop', icon: 'Monitor', color: '#7C8CFF' },
  { name: 'Vehicle', icon: 'Car', color: '#60A5FA' },
  { name: 'House', icon: 'Home2', color: '#C08457' },
  { name: 'Wedding', icon: 'Heart', color: '#F472B6' },
  { name: 'Education', icon: 'Teacher', color: '#F6C453' },
  { name: 'Gift', icon: 'Gift', color: '#FF9F6B' },
]
