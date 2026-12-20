import type { Transaction } from '../db/db'

export interface DayTotals {
  income: number
  expense: number
  /** every transaction that day, newest first (incl. invest / withdraw / transfer) */
  items: Transaction[]
}

export interface MonthData {
  days: Map<number, DayTotals>
  income: number
  expense: number
  /** biggest single-day expense, for the heat scale */
  maxExpense: number
  /** days with at least one transaction */
  activeDays: number
}

/**
 * Cells of a month grid starting on Monday: `null` for the blanks before day 1
 * and after the last day, so the length is always a multiple of 7.
 */
export function monthGrid(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1).getDay() // 0 = Sunday
  const lead = (first + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) cells.push(d)
  while (cells.length % 7) cells.push(null)
  return cells
}

/** Income and expense per day of one month (transfers and investments are listed but not counted). */
export function monthData(txs: Transaction[], year: number, month: number): MonthData {
  const start = new Date(year, month, 1).getTime()
  const end = new Date(year, month + 1, 1).getTime()
  const days = new Map<number, DayTotals>()
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (t.date < start || t.date >= end) continue
    const d = new Date(t.date).getDate()
    let row = days.get(d)
    if (!row) days.set(d, (row = { income: 0, expense: 0, items: [] }))
    row.items.push(t)
    if (t.type === 'income') {
      row.income += t.amount
      income += t.amount
    } else if (t.type === 'expense') {
      row.expense += t.amount
      expense += t.amount
    }
  }
  let maxExpense = 0
  for (const row of days.values()) {
    row.items.sort((a, b) => b.date - a.date)
    maxExpense = Math.max(maxExpense, row.expense)
  }
  return { days, income, expense, maxExpense, activeDays: days.size }
}

/** 0–4 heat level for a day's spending relative to the month's biggest day. */
export function heatLevel(expense: number, maxExpense: number): 0 | 1 | 2 | 3 | 4 {
  if (expense <= 0 || maxExpense <= 0) return 0
  const r = expense / maxExpense
  return r > 0.66 ? 4 : r > 0.33 ? 3 : r > 0.12 ? 2 : 1
}

/** "45K", "1.2M", "850" — short enough for a calendar cell. */
export function cellAmount(n: number): string {
  const a = Math.abs(n)
  if (a >= 1e9) return `${trim(a / 1e9)}B`
  if (a >= 1e6) return `${trim(a / 1e6)}M`
  if (a >= 1e3) return `${Math.round(a / 1e3)}K`
  return String(Math.round(a))
}
const trim = (v: number) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ''))
