import { describe, expect, it } from 'vitest'
import type { Bill, Category, Goal } from '../db/db'
import { buildAlerts } from './alerts'
import type { CategoryBudget } from './categoryBudget'
import type { GoalProgress } from './goals'

const now = new Date(2026, 11, 22, 10)
const ym = (y: number, m: number) => y * 12 + m
const bill = (id: number, dueDay: number, paidThrough: number, active = true) =>
  ({ id, name: `b${id}`, amount: 100_000, dueDay, categoryId: null, accountId: null, paidThrough, active, createdAt: 0 }) as Bill
const cat = { id: 1, name: 'Food', icon: 'Coffee', color: '#f00', type: 'expense', order: 0, keywords: [] } as Category
const budget = (state: CategoryBudget['state']): CategoryBudget => ({ category: cat, budget: 100, spent: state === 'over' ? 120 : 90, left: state === 'over' ? -20 : 10, ratio: state === 'over' ? 1.2 : 0.9, state })
const goal = { id: 7, name: 'Trip', icon: 'Airplane', color: '#00f' } as Goal
const progress = (status: GoalProgress['status']) => ({ status, remaining: 5_000_000, perMonth: 500_000 }) as GoalProgress

const run = (o: Partial<Parameters<typeof buildAlerts>[0]>) =>
  buildAlerts({ bills: [], categories: new Map(), budgets: [], periodStart: 0, goals: [], lastBackupAt: now.getTime(), txCount: 0, now, ...o })

describe('buildAlerts', () => {
  it('lists bills due within 3 days or late, late first', () => {
    const a = run({ bills: [bill(1, 24, ym(2026, 10)), bill(2, 20, ym(2026, 10)), bill(3, 30, ym(2026, 10)), bill(4, 21, ym(2026, 10), false)] })
    expect(a.map((x) => x.id)).toEqual([`bill:2:${ym(2026, 10)}`, `bill:1:${ym(2026, 10)}`])
    expect(a[0]).toMatchObject({ tone: 'urgent', detail: expect.stringContaining('2 days late') })
  })

  it('warns about budgets near or over, not ok ones', () => {
    expect(run({ budgets: [budget('over')] })[0]).toMatchObject({ tone: 'urgent', detail: 'Over by Rp 20 this period' })
    expect(run({ budgets: [budget('near')] })[0].tone).toBe('warn')
    expect(run({ budgets: [budget('ok')] })).toEqual([])
  })

  it('mentions goals that are behind', () => {
    expect(run({ goals: [{ goal, progress: progress('behind') }, { goal, progress: progress('onTrack') }] })).toHaveLength(1)
  })

  it('nudges a backup after 30 days, only with some data', () => {
    expect(run({ lastBackupAt: null, txCount: 25 })[0].target.kind).toBe('backup')
    expect(run({ lastBackupAt: null, txCount: 5 })).toEqual([])
    expect(run({ lastBackupAt: now.getTime() - 10 * 86_400_000, txCount: 25 })).toEqual([])
  })
})
