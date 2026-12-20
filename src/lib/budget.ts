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
  /** 'budget': a set amount per pay period; 'balance': whatever is free in your accounts */
  mode: 'budget' | 'balance'
  /** what can be spent per day until payday, decided at the start of today */
  perDay: number
  /** perDay minus what was already spent today; negative = over */
  leftToday: number
  spentToday: number
  daysLeft: number
  last: Date
  next: Date
  /** what is left to share over the days left, at the start of today */
  available: number
  /** balance mode: bills due before payday + this month's goal savings */
  reserved: number
  /** budget mode: the amount set for one pay period (0 in balance mode) */
  budget: number
  /** budget mode: spent this period before today */
  spentBefore: number
}

/**
 * Two ways to decide the daily amount:
 * - budget > 0: a fixed amount for the pay period ("only Rp 2,000,000 from payday to payday").
 *   Daily = (budget − spent before today) ÷ days left, so what you don't use today rolls into
 *   the days after it.
 * - otherwise: money in your accounts minus bills due before payday and what goals still need.
 *
 * balance:     money in every account now (today's spending already taken out)
 * spentToday:  today's everyday spending (bill payments excluded)
 * spentBefore: this period's everyday spending before today
 * reserved:    unpaid bills due before payday + what goals still need this month
 */
export function safeToSpend(input: {
  balance: number
  spentToday: number
  spentBefore?: number
  reserved: number
  budget?: number
  payday: number
  now?: Date
}): SafeToSpend {
  const now = input.now ?? new Date()
  const daysLeft = daysUntilPayday(now, input.payday)
  const budget = Math.max(input.budget ?? 0, 0)
  const mode = budget > 0 ? 'budget' : 'balance'
  const spentBefore = input.spentBefore ?? 0
  // decided from where things stood at the start of today, so it doesn't shrink as you spend
  const available = mode === 'budget' ? budget - spentBefore : input.balance + input.spentToday - input.reserved
  const perDay = available > 0 ? Math.floor(available / daysLeft / 1000) * 1000 : 0
  return {
    mode,
    perDay,
    leftToday: perDay - input.spentToday,
    spentToday: input.spentToday,
    daysLeft,
    last: lastPayday(now, input.payday),
    next: nextPayday(now, input.payday),
    available,
    reserved: input.reserved,
    budget,
    spentBefore,
  }
}
