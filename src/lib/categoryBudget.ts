import type { Category, Transaction } from '../db/db'

export type BudgetState = 'ok' | 'near' | 'over'

export interface CategoryBudget {
  category: Category
  budget: number
  spent: number
  /** budget − spent; negative when over */
  left: number
  /** spent / budget */
  ratio: number
  state: BudgetState
}

/** At this share of the budget a category counts as "near" its limit. */
export const NEAR = 0.8

export const hasBudget = (c: Category) => c.type === 'expense' && (c.budget ?? 0) > 0

/**
 * Spending against each expense category's budget for one pay period [start, end).
 * Bill payments count too: they're real spending in that category.
 * Sorted by how much of the budget is used, fullest first.
 */
export function categoryBudgets(categories: Category[], txs: Transaction[], start: number, end: number): CategoryBudget[] {
  const spent = new Map<number, number>()
  for (const t of txs) {
    if (t.type !== 'expense' || t.categoryId == null || t.date < start || t.date >= end) continue
    spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount)
  }
  return categories
    .filter(hasBudget)
    .map((category) => {
      const budget = category.budget ?? 0
      const s = spent.get(category.id) ?? 0
      const ratio = s / budget
      return { category, budget, spent: s, left: budget - s, ratio, state: (ratio > 1 ? 'over' : ratio >= NEAR ? 'near' : 'ok') as BudgetState }
    })
    .sort((a, b) => b.ratio - a.ratio)
}
