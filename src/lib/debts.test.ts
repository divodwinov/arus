import { describe, expect, it } from 'vitest'
import type { Debt, Transaction } from '../db/db'
import { debtProgress, debtsRemaining } from './debts'

const debt = (id: number, total: number, startPaid = 0) => ({ id, name: `d${id}`, kind: 'loan', total, startPaid, categoryId: null, accountId: null, order: id, createdAt: 0 }) as Debt
const pay = (debtId: number, amount: number, type: Transaction['type'] = 'expense') => ({ id: amount, amount, type, debtId, date: 0 }) as Transaction

describe('debts', () => {
  const txs = [pay(1, 1_000_000), pay(1, 500_000), pay(2, 300_000), pay(1, 9_000_000, 'income')]

  it('adds what was paid before Arus to the linked payments', () => {
    expect(debtProgress(debt(1, 6_000_000, 1_500_000), txs)).toMatchObject({ paid: 3_000_000, remaining: 3_000_000, ratio: 0.5, done: false })
  })

  it('never goes below zero and marks it done', () => {
    expect(debtProgress(debt(2, 200_000), txs)).toMatchObject({ remaining: 0, ratio: 1, done: true })
  })

  it('totals what is still owed', () => {
    expect(debtsRemaining([debt(1, 6_000_000, 1_500_000), debt(2, 200_000), debt(3, 750_000)], txs)).toBe(3_750_000)
  })
})
