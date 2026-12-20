import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db, type Category } from '../db/db'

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

/** Adjust a remembered value right away (e.g. cash after changing the starting balance). */
export function patchCache<T>(key: string, fn: (v: T) => T) {
  if (cache.has(key)) cache.set(key, fn(cache.get(key) as T))
}

export function useCategories(): Category[] {
  return useCachedLiveQuery('categories', () => db.categories.orderBy('order').toArray(), [], EMPTY)
}

/**
 * Cash on hand (liquid money: wallet + bank), computed automatically:
 * starting cash + income − expenses − investment deposits + investment withdrawals.
 */
export function useCashBalance(): number {
  return useCachedLiveQuery(
    'cash',
    async () => {
      let cash = Number((await db.settings.get('openingCash'))?.value ?? 0) || 0
      await db.transactions.each((t) => {
        if (t.type === 'income' || t.type === 'withdraw') cash += t.amount
        else cash -= t.amount
      })
      return cash
    },
    [],
    0,
  )
}

export function useCategoryMap(): Map<number, Category> {
  const cats = useCategories()
  return new Map(cats.map((c) => [c.id, c]))
}

/** Live value of a key in the settings table. */
export function useSetting<T>(key: string, fallback: T): T {
  return useLiveQuery(async () => ((await db.settings.get(key))?.value as T | undefined) ?? fallback, [key], fallback)
}
