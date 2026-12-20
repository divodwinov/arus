import { lastPayday, paydayIn } from './budget'
import { monthName, monthShort } from './format'

export interface YM {
  y: number
  m: number
}

/** Pilihan periode yang disimpan di state. */
export type PeriodSpec =
  | { kind: 'mtd' } // bulan ini s.d. hari ini (bawaan)
  | { kind: 'payday' } // since the last payday (the default once a payday is set)
  | { kind: 'today' }
  | { kind: 'last7' }
  | { kind: 'last30' }
  | { kind: 'lastMonth' }
  | { kind: 'last3m' }
  | { kind: 'ytd' }
  | { kind: 'months'; from: YM; to: YM } // satu bulan bila from == to
  | { kind: 'dates'; from: number; to: number } // awal hari, inklusif

export interface Period {
  spec: PeriodSpec
  /** awal (inklusif) */
  start: Date
  /** akhir (eksklusif) */
  end: Date
  label: string
  sublabel?: string
}

let PAYDAY = 1

/** Payday from Settings (1 = calendar months). Set by the Summary screen from the stored setting. */
export function setPaydayDay(day: number) {
  PAYDAY = Math.min(Math.max(Math.round(day) || 1, 1), 31)
}
export const getPaydayDay = () => PAYDAY

/** "Since payday" once a payday is set, otherwise "Month to date". */
export const defaultSpec = (): PeriodSpec => (PAYDAY > 1 ? { kind: 'payday' } : { kind: 'mtd' })

const DAY = 86_400_000

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const ymIndex = (v: YM) => v.y * 12 + v.m
export const ymOf = (d: Date): YM => ({ y: d.getFullYear(), m: d.getMonth() })

/** "1–20 Des 2026", "15 Nov – 3 Des 2026", "28 Des 2025 – 3 Jan 2026". `endIncl` inklusif. */
export function formatRange(start: Date, endIncl: Date): string {
  const sd = start.getDate()
  const ed = endIncl.getDate()
  const sameYear = start.getFullYear() === endIncl.getFullYear()
  const sameMonth = sameYear && start.getMonth() === endIncl.getMonth()
  if (sameMonth && sd === ed) return `${sd} ${monthShort(start.getMonth())} ${start.getFullYear()}`
  if (sameMonth) return `${sd}–${ed} ${monthShort(start.getMonth())} ${start.getFullYear()}`
  if (sameYear) return `${sd} ${monthShort(start.getMonth())} – ${ed} ${monthShort(endIncl.getMonth())} ${endIncl.getFullYear()}`
  return `${sd} ${monthShort(start.getMonth())} ${start.getFullYear()} – ${ed} ${monthShort(endIncl.getMonth())} ${endIncl.getFullYear()}`
}

export function formatMonthRange(from: YM, to: YM): string {
  if (ymIndex(from) === ymIndex(to)) return `${monthName(from.m)} ${from.y}`
  if (from.y === to.y) return `${monthShort(from.m)} – ${monthShort(to.m)} ${to.y}`
  return `${monthShort(from.m)} ${from.y} – ${monthShort(to.m)} ${to.y}`
}

function monthsPeriod(spec: PeriodSpec, from: YM, to: YM, sublabel?: string): Period {
  const [a, b] = ymIndex(from) <= ymIndex(to) ? [from, to] : [to, from]
  return {
    spec,
    start: new Date(a.y, a.m, 1),
    end: new Date(b.y, b.m + 1, 1),
    label: formatMonthRange(a, b),
    sublabel,
  }
}

function rangePeriod(spec: PeriodSpec, start: Date, endIncl: Date, sublabel?: string): Period {
  return { spec, start, end: addDays(endIncl, 1), label: formatRange(start, endIncl), sublabel }
}

export function resolvePeriod(spec: PeriodSpec, now = new Date()): Period {
  const today = startOfDay(now)
  switch (spec.kind) {
    case 'mtd':
      return rangePeriod(spec, new Date(today.getFullYear(), today.getMonth(), 1), today, 'Month to date')
    case 'payday':
      return rangePeriod(spec, lastPayday(today, PAYDAY), today, 'Since payday')
    case 'today':
      return rangePeriod(spec, today, today, 'Today')
    case 'last7':
      return rangePeriod(spec, addDays(today, -6), today, 'Last 7 days')
    case 'last30':
      return rangePeriod(spec, addDays(today, -29), today, 'Last 30 days')
    case 'lastMonth': {
      const ym = { y: today.getFullYear(), m: today.getMonth() - 1 }
      const d = new Date(ym.y, ym.m, 1)
      return monthsPeriod(spec, ymOf(d), ymOf(d), 'Last month')
    }
    case 'last3m':
      return monthsPeriod(spec, ymOf(new Date(today.getFullYear(), today.getMonth() - 2, 1)), ymOf(today), 'Last 3 months')
    case 'ytd':
      return rangePeriod(spec, new Date(today.getFullYear(), 0, 1), today, 'Year to date')
    case 'months':
      return monthsPeriod(spec, spec.from, spec.to)
    case 'dates': {
      const [a, b] = spec.from <= spec.to ? [spec.from, spec.to] : [spec.to, spec.from]
      return rangePeriod(spec, new Date(a), new Date(b))
    }
  }
}

/** Periode pembanding: bulan penuh → mundur sejumlah bulan; selain itu mundur sepanjang jumlah harinya. */
export function previousRange(p: Period): { start: Date; end: Date } {
  const s = p.start
  const e = p.end
  // since payday → the same number of days from the payday before
  if (p.spec.kind === 'payday') {
    const ps = paydayIn(s.getFullYear(), s.getMonth() - 1, PAYDAY)
    const days = Math.round((e.getTime() - s.getTime()) / DAY)
    return { start: ps, end: addDays(ps, Math.min(days, Math.round((s.getTime() - ps.getTime()) / DAY))) }
  }
  const wholeMonths = s.getDate() === 1 && e.getDate() === 1
  if (wholeMonths) {
    const n = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth())
    return { start: new Date(s.getFullYear(), s.getMonth() - n, 1), end: new Date(s) }
  }
  // awal bulan s.d. tanggal X → awal bulan lalu s.d. tanggal X bulan lalu
  if (s.getDate() === 1 && s.getMonth() === addDays(e, -1).getMonth()) {
    const days = Math.round((e.getTime() - s.getTime()) / DAY)
    const ps = new Date(s.getFullYear(), s.getMonth() - 1, 1)
    const lastDay = new Date(ps.getFullYear(), ps.getMonth() + 1, 0).getDate()
    return { start: ps, end: addDays(ps, Math.min(days, lastDay)) }
  }
  const days = Math.round((e.getTime() - s.getTime()) / DAY)
  return { start: addDays(s, -days), end: new Date(s) }
}

export function spanDays(p: { start: Date; end: Date }): number {
  return Math.max(1, Math.round((p.end.getTime() - p.start.getTime()) / DAY))
}

/** Jumlah hari yang "sudah berjalan" dalam periode (untuk rata-rata harian). */
export function elapsedDays(p: { start: Date; end: Date }, now = new Date()): number {
  const endRef = now < p.end ? addDays(startOfDay(now), 1) : p.end
  return Math.max(1, Math.round((endRef.getTime() - p.start.getTime()) / DAY))
}

export const isDefaultSpec = (s: PeriodSpec) => s.kind === 'mtd' || s.kind === 'payday'
