/**
 * Financial health score, 0–100. Pure and testable.
 *
 * Four parts, each 0–1, weighted. A part with nothing to judge it on is left out and the
 * others are scaled up, so a new user isn't punished for data they haven't entered.
 * - Savings rate (30): income kept over the last 3 months. 20% or more = full.
 * - Emergency fund (30): money in accounts ÷ average monthly spending. 6 months = full.
 * - Debt (25): what's still owed ÷ total assets. None = full, half or more = zero.
 * - Bills & budgets (15): bills not overdue and category budgets not over.
 */

export type HealthKey = 'savings' | 'emergency' | 'debt' | 'discipline'

export interface HealthPart {
  key: HealthKey
  label: string
  /** 0–1 */
  score: number
  weight: number
  /** e.g. "18%", "3.2 months" */
  value: string
  /** what to do about it, shown when this is the weakest part */
  tip: string
}

export interface Health {
  /** 0–100 */
  score: number
  grade: 'great' | 'good' | 'fair' | 'weak'
  parts: HealthPart[]
  /** the part with the most points to gain */
  weakest: HealthPart | null
}

export interface HealthInput {
  /** income and spending over the window (transfers and investing excluded) */
  income: number
  expense: number
  /** months the window covers (at least 1) */
  months: number
  /** bank, e-wallet and cash balances */
  liquid: number
  /** everything owned: accounts, goals, investments */
  assets: number
  /** still owed on debts */
  debts: number
  billsActive: number
  billsOverdue: number
  budgetsSet: number
  budgetsOver: number
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const pct = (n: number) => `${Math.round(n * 100)}%`

export function healthScore(i: HealthInput): Health | null {
  const parts: HealthPart[] = []

  if (i.income > 0) {
    const rate = (i.income - i.expense) / i.income
    parts.push({
      key: 'savings',
      label: 'Savings rate',
      score: clamp(rate / 0.2),
      weight: 30,
      value: rate < 0 ? `−${pct(-rate)}` : pct(rate),
      tip: rate < 0 ? 'You spent more than you earned lately. Check the biggest categories.' : 'Try to keep at least 20% of your income each month.',
    })
  }

  const monthly = i.expense / Math.max(1, i.months)
  if (monthly > 0) {
    const m = Math.max(0, i.liquid) / monthly
    parts.push({
      key: 'emergency',
      label: 'Emergency fund',
      score: clamp(m / 6),
      weight: 30,
      value: `${m >= 10 ? Math.round(m) : m.toFixed(1)} months`,
      tip: 'Aim for 3–6 months of spending kept in your accounts.',
    })
  }

  if (i.assets > 0 || i.debts > 0) {
    const ratio = i.assets > 0 ? i.debts / i.assets : 1
    parts.push({
      key: 'debt',
      label: 'Debt',
      score: i.debts <= 0 ? 1 : clamp(1 - ratio / 0.5),
      weight: 25,
      value: i.debts <= 0 ? 'None' : `${pct(ratio)} of assets`,
      tip: 'Paying down debt raises your net worth and this score.',
    })
  }

  const checks = i.billsActive + i.budgetsSet
  if (checks > 0) {
    const bad = i.billsOverdue + i.budgetsOver
    parts.push({
      key: 'discipline',
      label: 'Bills & budgets',
      score: clamp(1 - bad / checks),
      weight: 15,
      value: bad === 0 ? 'On track' : `${bad} need${bad === 1 ? 's' : ''} attention`,
      tip: i.billsOverdue > 0 ? 'A bill is overdue. Pay it to avoid late fees.' : 'A category is over its budget this period.',
    })
  }

  if (parts.length === 0) return null
  const total = parts.reduce((n, p) => n + p.weight, 0)
  const score = Math.round((parts.reduce((n, p) => n + p.score * p.weight, 0) / total) * 100)
  const weakest = parts.reduce<HealthPart | null>((w, p) => ((1 - p.score) * p.weight > (w ? (1 - w.score) * w.weight : 0) ? p : w), null)
  return { score, grade: score >= 80 ? 'great' : score >= 60 ? 'good' : score >= 40 ? 'fair' : 'weak', parts, weakest }
}
