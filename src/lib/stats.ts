import type { Asset, Category, Transaction } from '../db/db'
import { monthShort } from './format'
import { UNCATEGORIZED } from './icons'
import { addDays, elapsedDays, spanDays, startOfDay } from './period'

interface Range {
  start: Date
  end: Date
}

export interface Totals {
  income: number
  expense: number
  /** setor − tarik ke/dari aset */
  invested: number
  /** pemasukan − pengeluaran */
  net: number
  count: number
}

export function totals(txs: Transaction[]): Totals {
  let income = 0
  let expense = 0
  let invested = 0
  for (const t of txs) {
    if (t.type === 'income') income += t.amount
    else if (t.type === 'expense') expense += t.amount
    else if (t.type === 'invest') invested += t.amount
    else if (t.type === 'withdraw') invested -= t.amount
  }
  return { income, expense, invested, net: income - expense, count: txs.reduce((n, t) => (t.type === 'transfer' ? n : n + 1), 0) }
}

export function inRange(txs: Transaction[], r: Range): Transaction[] {
  const s = r.start.getTime()
  const e = r.end.getTime()
  return txs.filter((t) => t.date >= s && t.date < e)
}

/** Persentase perubahan; null jika periode lalu nol (tidak bisa dibandingkan). */
export function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return null
  return ((curr - prev) / prev) * 100
}

/** Rasio tabungan = (masuk − keluar) / masuk. Investasi dihitung sebagai tabungan. */
export function savingsRate(t: Totals): number | null {
  if (t.income === 0) return null
  return (t.net / t.income) * 100
}

/** Grafik harian dipakai bila rentang ≤ 62 hari; lebih dari itu batang per bulan. */
export const isDailyRange = (r: Range) => spanDays(r) <= 62

export interface DailyPoint {
  key: number
  tick: string
  label: string
  income: number
  expense: number
}

/** Kumulatif harian dalam rentang, berhenti di hari ini. */
export function cumulativeDaily(txs: Transaction[], r: Range, now = new Date()): DailyPoint[] {
  const out: DailyPoint[] = []
  const last = now < r.end ? addDays(startOfDay(now), 1) : r.end
  const multiMonth = r.start.getMonth() !== addDays(r.end, -1).getMonth()
  let ci = 0
  let ce = 0
  for (let d = new Date(r.start); d < last; d = addDays(d, 1)) {
    const s = d.getTime()
    const e = addDays(d, 1).getTime()
    for (const t of txs) {
      if (t.date < s || t.date >= e) continue
      if (t.type === 'income') ci += t.amount
      else if (t.type === 'expense') ce += t.amount
    }
    const label = `${d.getDate()} ${monthShort(d.getMonth())}`
    out.push({ key: s, tick: multiMonth ? label : String(d.getDate()), label, income: ci, expense: ce })
  }
  return out
}

export interface MonthlyPoint {
  key: string
  label: string
  income: number
  expense: number
}

/** Batang per bulan untuk rentang panjang. */
export function monthlyBars(txs: Transaction[], r: Range): MonthlyPoint[] {
  const out: MonthlyPoint[] = []
  const multiYear = r.start.getFullYear() !== addDays(r.end, -1).getFullYear()
  const cursor = new Date(r.start.getFullYear(), r.start.getMonth(), 1)
  while (cursor < r.end) {
    const yy = String(cursor.getFullYear()).slice(2)
    out.push({
      key: `${cursor.getFullYear()}-${cursor.getMonth()}`,
      label: multiYear ? `${monthShort(cursor.getMonth())} ${yy}` : monthShort(cursor.getMonth()),
      income: 0,
      expense: 0,
    })
    cursor.setMonth(cursor.getMonth() + 1)
  }
  for (const t of txs) {
    const d = new Date(t.date)
    const row = out.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`)
    if (!row) continue
    if (t.type === 'income') row.income += t.amount
    else if (t.type === 'expense') row.expense += t.amount
  }
  return out
}

export interface CategorySlice {
  id: number | null
  name: string
  icon: string
  color: string
  amount: number
  pct: number
  count: number
}

export function byCategory(txs: Transaction[], type: 'expense' | 'income', cats: Category[]): CategorySlice[] {
  const map = new Map<number | null, { amount: number; count: number }>()
  let total = 0
  for (const t of txs) {
    if (t.type !== type) continue
    const key = t.categoryId != null && cats.some((c) => c.id === t.categoryId) ? t.categoryId : null
    const row = map.get(key) ?? { amount: 0, count: 0 }
    row.amount += t.amount
    row.count += 1
    map.set(key, row)
    total += t.amount
  }
  return [...map.entries()]
    .map(([id, v]) => {
      const c = cats.find((x) => x.id === id)
      return {
        id,
        name: c?.name ?? UNCATEGORIZED.name,
        icon: c?.icon ?? UNCATEGORIZED.icon,
        color: c?.color ?? UNCATEGORIZED.color,
        amount: v.amount,
        count: v.count,
        pct: total ? (v.amount / total) * 100 : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount)
}

export function avgDailyExpense(t: Totals, r: Range, now = new Date()): number {
  return t.expense / elapsedDays(r, now)
}

export function largestExpense(txs: Transaction[]): Transaction | undefined {
  let best: Transaction | undefined
  for (const t of txs) if (t.type === 'expense' && (!best || t.amount > best.amount)) best = t
  return best
}

/* ---------- Aset ---------- */

export interface AssetGroup {
  category: { id: number | null; name: string; icon: string; color: string }
  assets: Asset[]
  value: number
  invested: number
  pct: number
}

export const CASH_ASSET_ID = -1
export const GOALS_ASSET_ID = -2

export interface AssetSummary {
  value: number
  invested: number
  gain: number
  gainPct: number | null
  groups: AssetGroup[]
  cash: number
}

/** The automatic "Bank & e-wallet" group: all account balances, so total wealth includes liquid money. */
export const ACCOUNTS_GROUP = { id: CASH_ASSET_ID, name: 'Bank & e-wallet', icon: 'Bank', color: '#22B5C9' }

/** The automatic "Savings goals" group: money set aside in goals. */
export const GOALS_GROUP = { id: GOALS_ASSET_ID, name: 'Savings goals', icon: 'Strongbox', color: '#34D399' }

/** Investments + automatic entries for liquid money (accounts) and savings goals, grouped by asset category. */
export function assetSummary(input: Asset[], cats: Category[], cash = 0, goals = 0): AssetSummary {
  const auto = (id: number, name: string, value: number): Asset => ({ id, name, categoryId: id, value, invested: value, updatedAt: Date.now(), note: 'Auto' })
  const assets: Asset[] = [...input, ...(cash ? [auto(CASH_ASSET_ID, 'Bank & e-wallet', cash)] : []), ...(goals ? [auto(GOALS_ASSET_ID, 'Savings goals', goals)] : [])]
  const map = new Map<number | null, AssetGroup>()
  let value = 0
  let invested = 0
  for (const a of assets) {
    const c = a.categoryId === CASH_ASSET_ID ? ACCOUNTS_GROUP : a.categoryId === GOALS_ASSET_ID ? GOALS_GROUP : cats.find((x) => x.id === a.categoryId)
    const key = c ? c.id : null
    let g = map.get(key)
    if (!g) {
      g = {
        category: c ? { id: c.id, name: c.name, icon: c.icon, color: c.color } : { id: null, ...UNCATEGORIZED },
        assets: [],
        value: 0,
        invested: 0,
        pct: 0,
      }
      map.set(key, g)
    }
    g.assets.push(a)
    g.value += a.value
    g.invested += a.invested
    value += a.value
    invested += a.invested
  }
  const groups = [...map.values()]
    .map((g) => ({ ...g, pct: value ? (g.value / value) * 100 : 0, assets: g.assets.sort((x, y) => y.value - x.value) }))
    .sort((a, b) => b.value - a.value)
  return { value, invested, gain: value - invested, gainPct: invested ? ((value - invested) / invested) * 100 : null, groups, cash }
}

/* ---------- Cash flow (last N months) ---------- */

export interface CashFlowMonth {
  /** first day of the month */
  start: Date
  label: string
  income: number
  expense: number
  net: number
  /** net ÷ income, null without income */
  rate: number | null
  /** the month we're in (still running) */
  current: boolean
}

/** Income, expenses and net for the last `n` calendar months, this month included (transfers & investments left out). */
export function cashFlowMonths(txs: Pick<Transaction, 'type' | 'amount' | 'date'>[], now = new Date(), n = 6): CashFlowMonth[] {
  const months: CashFlowMonth[] = []
  for (let i = n - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push({ start, label: MONTH_SHORT[start.getMonth()], income: 0, expense: 0, net: 0, rate: null, current: i === 0 })
  }
  const first = months[0].start.getTime()
  for (const t of txs) {
    if (t.date < first || t.date > now.getTime()) continue
    const d = new Date(t.date)
    const i = (d.getFullYear() - months[0].start.getFullYear()) * 12 + d.getMonth() - months[0].start.getMonth()
    const m = months[i]
    if (!m) continue
    if (t.type === 'income') m.income += t.amount
    else if (t.type === 'expense') m.expense += t.amount
  }
  for (const m of months) {
    m.net = m.income - m.expense
    m.rate = m.income ? (m.net / m.income) * 100 : null
  }
  return months
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
