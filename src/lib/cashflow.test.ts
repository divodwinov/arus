import { describe, expect, it } from 'vitest'
import { cashFlowMonths } from './stats'

const now = new Date(2026, 11, 20, 12)
const tx = (type: 'income' | 'expense' | 'transfer' | 'invest', amount: number, y: number, m: number, d = 10) => ({ type, amount, date: new Date(y, m, d).getTime() })

describe('cashFlowMonths', () => {
  it('six months ending with this one, across the year boundary', () => {
    const m = cashFlowMonths([], new Date(2027, 1, 3))
    expect(m.map((x) => x.label)).toEqual(['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'])
    expect(m.map((x) => x.current)).toEqual([false, false, false, false, false, true])
  })
  it('sums income and expenses per month, ignores transfers, investments and older or future items', () => {
    const m = cashFlowMonths(
      [tx('income', 8_000_000, 2026, 11), tx('expense', 3_000_000, 2026, 11), tx('transfer', 500_000, 2026, 11), tx('invest', 1_000_000, 2026, 11), tx('expense', 9, 2026, 5), tx('expense', 7, 2026, 11, 25), tx('expense', 2_000_000, 2026, 6, 1)],
      now,
    )
    expect(m[5]).toMatchObject({ label: 'Dec', income: 8_000_000, expense: 3_000_000, net: 5_000_000, rate: 62.5 })
    expect(m[0]).toMatchObject({ label: 'Jul', expense: 2_000_000, net: -2_000_000, rate: null })
  })
})
