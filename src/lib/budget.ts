/**
 * Payday-based budgeting. Pure and testable.
 * "Payday" is the day of the month the salary arrives (1–31; a short month uses its last day).
 * Day 1 means plain calendar months.
 */

const DAY = 86_400_000

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** The payday in month `m` of year `y` (31 → 28/29/30 in shorter months). */
export function paydayIn(y: number, m: number, day: number): Date {
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(Math.max(day, 1), last))
}

/** The most recent payday on or before today. */
export function lastPayday(now: Date, day: number): Date {
  const today = startOfDay(now)
  const here = paydayIn(today.getFullYear(), today.getMonth(), day)
  return here <= today ? here : paydayIn(today.getFullYear(), today.getMonth() - 1, day)
}

/** The first payday after today. */
export function nextPayday(now: Date, day: number): Date {
  const last = lastPayday(now, day)
  return paydayIn(last.getFullYear(), last.getMonth() + 1, day)
}

/** Days from today until the day before the next payday, counting today. */
export function daysUntilPayday(now: Date, day: number): number {
  return Math.max(1, Math.round((nextPayday(now, day).getTime() - startOfDay(now).getTime()) / DAY))
}

export interface SafeToSpend {
  /** what can be spent per day until payday, decided at the start of today */
  perDay: number
  /** perDay minus what was already spent today; negative = over */
  leftToday: number
  spentToday: number
  daysLeft: number
  next: Date
  /** money that isn't promised to bills, goals or the buffer before payday */
  available: number
  /** bills due before payday + this month's goal savings */
  reserved: number
  /** cash kept untouched (Settings → Keep a buffer) */
  buffer: number
}

/**
 * balance:    money in every account now (today's spending already taken out)
 * spentToday: today's expenses
 * reserved:   unpaid bills due before payday + what goals still need this month
 */
export function safeToSpend(input: { balance: number; spentToday: number; reserved: number; buffer?: number; payday: number; now?: Date }): SafeToSpend {
  const now = input.now ?? new Date()
  const daysLeft = daysUntilPayday(now, input.payday)
  // decide today's amount from the balance before today's spending, so it doesn't shrink as you spend
  // the buffer is cash you never plan to spend, so it stays out of the daily amount
  const buffer = Math.max(input.buffer ?? 0, 0)
  const available = input.balance + input.spentToday - input.reserved - buffer
  const perDay = available > 0 ? Math.floor(available / daysLeft / 1000) * 1000 : 0
  return {
    perDay,
    leftToday: perDay - input.spentToday,
    spentToday: input.spentToday,
    daysLeft,
    next: nextPayday(now, input.payday),
    available,
    reserved: input.reserved,
    buffer,
  }
}
