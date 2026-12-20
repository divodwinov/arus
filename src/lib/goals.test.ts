import { describe, expect, it } from 'vitest'
import type { Goal } from '../db/db'
import { endOfMonth, goalProgress, goalSaved } from './goals'

const now = new Date(2026, 11, 20, 12) // 20 Dec 2026
const goal = (g: Partial<Goal> = {}): Goal => ({
  id: 1,
  name: 'Holiday',
  icon: 'Airplane',
  color: '#4CC9F0',
  target: 12_000_000,
  deadline: endOfMonth(new Date(2027, 10, 1)), // Nov 2027
  startAmount: 0,
  order: 0,
  createdAt: new Date(2026, 11, 1).getTime(),
  ...g,
})
const dep = (amount: number, d: Date, goalId = 1) => ({ type: 'invest' as const, amount, date: d.getTime(), goalId })
const wd = (amount: number, d: Date, goalId = 1) => ({ type: 'withdraw' as const, amount, date: d.getTime(), goalId })

describe('goalSaved', () => {
  it('adds deposits, subtracts withdrawals, ignores other goals', () => {
    const txs = [dep(1_000_000, now), wd(200_000, now), dep(5_000_000, now, 2)]
    expect(goalSaved({ id: 1, startAmount: 500_000 }, txs)).toBe(1_300_000)
  })
})

describe('goalProgress', () => {
  it('monthly amount over the months left, counting this one', () => {
    const p = goalProgress(goal(), [], now)
    expect(p.monthsLeft).toBe(12) // Dec 2026 … Nov 2027
    expect(p.perMonth).toBe(1_000_000)
    expect(p.pct).toBe(0)
  })

  it("this month's deposit doesn't change this month's target", () => {
    const p = goalProgress(goal(), [dep(1_000_000, now)], now)
    expect(p.perMonth).toBe(1_000_000)
    expect(p.thisMonth).toBe(1_000_000)
    expect(p.remaining).toBe(11_000_000)
  })

  it('rounds the monthly amount up to Rp 1,000', () => {
    expect(goalProgress(goal({ target: 10_000_000 }), [], now).perMonth).toBe(834_000)
  })

  it('start amount counts as saved', () => {
    const p = goalProgress(goal({ startAmount: 6_000_000 }), [], now)
    expect(p.saved).toBe(6_000_000)
    expect(p.pct).toBe(50)
    expect(p.perMonth).toBe(500_000)
  })

  it('on track vs behind, from a straight line between start and deadline', () => {
    const g = goal({ createdAt: new Date(2026, 5, 1).getTime(), deadline: endOfMonth(new Date(2027, 5, 1)) }) // Jun 2026 → Jun 2027
    expect(goalProgress(g, [dep(6_000_000, now)], now).status).toBe('onTrack')
    expect(goalProgress(g, [dep(2_000_000, now)], now).status).toBe('behind')
  })

  it('reached and capped at 100%', () => {
    const p = goalProgress(goal(), [dep(13_000_000, now)], now)
    expect(p).toMatchObject({ status: 'done', pct: 100, remaining: 0 })
  })

  it('past the deadline', () => {
    const p = goalProgress(goal({ deadline: endOfMonth(new Date(2026, 9, 1)) }), [], now)
    expect(p.status).toBe('overdue')
    expect(p.monthsLeft).toBe(0)
    expect(p.perMonth).toBe(12_000_000)
  })

  it('no deadline: estimates the finish from the last 3 months', () => {
    const txs = [dep(1_000_000, new Date(2026, 9, 25)), dep(1_000_000, new Date(2026, 10, 25)), dep(1_000_000, new Date(2026, 11, 5))]
    const p = goalProgress(goal({ deadline: null }), txs, now)
    expect(p.status).toBe('open')
    expect(p.perMonth).toBeNull()
    // 9M left at ~1M a month → 9 months from now
    expect([p.eta?.getFullYear(), p.eta?.getMonth()]).toEqual([2027, 8])
  })
})
