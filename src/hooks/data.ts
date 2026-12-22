import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useMemo } from 'react'
import { db, mainDb, type Account, type Bill, type Category, type Debt, type Goal, type Transaction } from '../db/db'
import { computeBalances, type Balances } from '../lib/accounts'
import { goalSaved } from '../lib/goals'
import { lastPayday, nextPayday } from '../lib/budget'
import { categoryBudgets, hasBudget, type CategoryBudget } from '../lib/categoryBudget'

const EMPTY: Category[] = []

/**
 * useLiveQuery that remembers its last result in memory, so a screen that remounts
 * (switching tabs) starts from the real numbers instead of flashing "Rp 0".
 */
const cache = new Map<string, unknown>()
export function useCachedLiveQuery<T>(key: string, query: () => Promise<T> | T, deps: unknown[], fallback: T): T {
  const v = useLiveQuery(query, deps, (cache.has(key) ? cache.get(key) : fallback) as T)
  useEffect(() => {
    cache.set(key, v)
  }, [key, v])
  return v
}

export function useCategories(): Category[] {
  return useCachedLiveQuery('categories', () => db.categories.orderBy('order').toArray(), [], EMPTY)
}

const EMPTY_ACCOUNTS: Account[] = []
/** The value before balances have loaded (compare by identity). */
export const EMPTY_BALANCES: Balances = { byAccount: new Map(), unlinked: 0, unlinkedCount: 0, total: 0 }

/** Bank, e-wallet and cash accounts, in the user's order. */
export function useAccounts(): Account[] {
  return useCachedLiveQuery('accounts', () => db.accounts.orderBy('order').toArray(), [], EMPTY_ACCOUNTS)
}

/** Live balance of every account + money not linked to an account. */
export function useBalances(): Balances {
  return useCachedLiveQuery(
    'balances',
    async () => {
      const [accounts, txs] = await Promise.all([db.accounts.toArray(), db.transactions.toArray()])
      return computeBalances(accounts, txs)
    },
    [],
    EMPTY_BALANCES,
  )
}

/**
 * Cash on hand (all liquid money: every account + anything not linked to one), computed automatically:
 * starting balances + income − expenses − investment deposits + investment withdrawals.
 */
export function useCashBalance(): number {
  return useBalances().total
}

const EMPTY_GOALS: Goal[] = []
const EMPTY_TXS: Transaction[] = []

/** Savings goals, in the user's order. */
export function useGoals(): Goal[] {
  return useCachedLiveQuery('goals', () => db.goals.orderBy('order').toArray(), [], EMPTY_GOALS)
}

/** Every deposit into / withdrawal from a savings goal. */
export function useGoalTxs(): Transaction[] {
  return useCachedLiveQuery('goal-txs', () => db.transactions.where('goalId').aboveOrEqual(0).toArray(), [], EMPTY_TXS)
}

/** Total money kept in savings goals. */
export function useGoalsSaved(): number {
  const goals = useGoals()
  const txs = useGoalTxs()
  return useMemo(() => goals.reduce((n, g) => n + goalSaved(g, txs), 0), [goals, txs])
}

/** Goals by id, for transaction rows (provided once by the editor provider). */
export const GoalMapCtx = createContext<Map<number, Goal>>(new Map())
export const useGoalMap = () => useContext(GoalMapCtx)

export function useCategoryMap(): Map<number, Category> {
  const cats = useCategories()
  return new Map(cats.map((c) => [c.id, c]))
}

/** Live value of a key in the settings table. */
export function useSetting<T>(key: string, fallback: T): T {
  return useLiveQuery(async () => ((await db.settings.get(key))?.value as T | undefined) ?? fallback, [key], fallback)
}

/** A setting kept in the main book (PIN, list of books). */
export function useMainSetting<T>(key: string, fallback: T): T {
  return useLiveQuery(async () => ((await mainDb.settings.get(key))?.value as T | undefined) ?? fallback, [key], fallback)
}

const EMPTY_BILLS: Bill[] = []

/** Monthly bills (any order; sort with lib/bills sortBills). */
export function useBills(): Bill[] {
  return useCachedLiveQuery('bills', () => db.bills.toArray(), [], EMPTY_BILLS)
}

const EMPTY_BUDGETS: CategoryBudget[] = []

/** Each budgeted expense category against its limit, this pay period (payday 1 = calendar month). */
export function useCategoryBudgets(): CategoryBudget[] {
  const categories = useCategories()
  const payday = useSetting<number>('paydayDay', 1)
  return useCachedLiveQuery(
    'category-budgets',
    async () => {
      if (!categories.some(hasBudget)) return EMPTY_BUDGETS
      const now = new Date()
      const start = lastPayday(now, payday).getTime()
      const end = nextPayday(now, payday).getTime()
      const txs = await db.transactions.where('date').between(start, end, true, false).toArray()
      return categoryBudgets(categories, txs, start, end)
    },
    [categories, payday],
    EMPTY_BUDGETS,
  )
}

const EMPTY_DEBTS: Debt[] = []

/** Debts in the user's order. */
export function useDebts(): Debt[] {
  return useCachedLiveQuery('debts', async () => (await db.debts.toArray()).sort((a, b) => a.order - b.order), [], EMPTY_DEBTS)
}

/** Expenses that paid down a debt. */
export function useDebtTxs(): Transaction[] {
  return useCachedLiveQuery('debt-txs', () => db.transactions.where('type').equals('expense').filter((t) => t.debtId != null).toArray(), [], EMPTY_TXS)
}
