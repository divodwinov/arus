import type { Debt, Transaction } from '../db/db'

export interface DebtProgress {
  paid: number
  remaining: number
  /** 0–1 */
  ratio: number
  done: boolean
}

/** Paid so far: what was repaid before Arus plus every expense linked to the debt. */
export function debtProgress(debt: Pick<Debt, 'id' | 'total' | 'startPaid'>, txs: Transaction[]): DebtProgress {
  let paid = debt.startPaid
  for (const t of txs) if (t.debtId === debt.id && t.type === 'expense') paid += t.amount
  const remaining = Math.max(0, debt.total - paid)
  return { paid, remaining, ratio: debt.total > 0 ? Math.min(1, paid / debt.total) : 1, done: remaining <= 0 }
}

/** Everything still owed. */
export const debtsRemaining = (debts: Debt[], txs: Transaction[]) => debts.reduce((n, d) => n + debtProgress(d, txs).remaining, 0)

export const DEBT_KIND_LABEL: Record<Debt['kind'], string> = { loan: 'Loan', card: 'Card', paylater: 'Pay later', personal: 'Personal' }
export const DEBT_KIND_ICON: Record<Debt['kind'], string> = { loan: 'Bank', card: 'Card', paylater: 'Receipt1', personal: 'Profile2User' }
