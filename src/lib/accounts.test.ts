import { describe, expect, it } from 'vitest'
import type { Transaction } from '../db/db'
import { buildSampleTransactions } from '../db/seed'
import { computeBalances, matchAccount } from './accounts'

const tx = (p: Partial<Transaction>): Transaction =>
  ({ id: 0, amount: 0, type: 'expense', date: 0, merchant: '', note: '', categoryId: null, source: 'manual', createdAt: 0, ...p }) as Transaction

const ACC = [
  { id: 1, openingBalance: 1_000_000 },
  { id: 2, openingBalance: 50_000 },
]

describe('computeBalances', () => {
  it('starts from opening balances', () => {
    const b = computeBalances(ACC, [])
    expect(b.byAccount.get(1)).toBe(1_000_000)
    expect(b.total).toBe(1_050_000)
    expect(b.unlinked).toBe(0)
  })

  it('applies income, expense, invest and withdraw to the linked account', () => {
    const b = computeBalances(ACC, [
      tx({ type: 'income', amount: 500_000, accountId: 1 }),
      tx({ type: 'expense', amount: 22_000, accountId: 2 }),
      tx({ type: 'invest', amount: 300_000, accountId: 1 }),
      tx({ type: 'withdraw', amount: 100_000, accountId: 2 }),
    ])
    expect(b.byAccount.get(1)).toBe(1_200_000)
    expect(b.byAccount.get(2)).toBe(128_000)
    expect(b.total).toBe(1_328_000)
  })

  it('moves money on transfer without changing the total', () => {
    const b = computeBalances(ACC, [tx({ type: 'transfer', amount: 200_000, accountId: 1, toAccountId: 2 })])
    expect(b.byAccount.get(1)).toBe(800_000)
    expect(b.byAccount.get(2)).toBe(250_000)
    expect(b.total).toBe(1_050_000)
  })

  it('counts transactions without an account (or with a deleted one) as unlinked', () => {
    const b = computeBalances(ACC, [
      tx({ type: 'expense', amount: 45_000 }),
      tx({ type: 'income', amount: 10_000, accountId: 99 }),
    ])
    expect(b.unlinked).toBe(-35_000)
    expect(b.unlinkedCount).toBe(2)
    expect(b.total).toBe(1_015_000)
  })
})

describe('matchAccount', () => {
  const accounts = [
    { id: 1, name: 'BCA' },
    { id: 2, name: 'GoPay' },
    { id: 3, name: 'Bank Jago' },
  ]
  it('finds an account name as a whole word', () => {
    expect(matchAccount('Pembayaran QRIS via GoPay berhasil', accounts)?.id).toBe(2)
    expect(matchAccount('BCA mobile — transfer', accounts)?.id).toBe(1)
    expect(matchAccount('dari bank jago', accounts)?.id).toBe(3)
  })
  it('ignores partial words', () => {
    expect(matchAccount('ABCAD store', accounts)).toBeUndefined()
  })
})

describe('sample data', () => {
  it('keeps every sample account at or above zero on any day', () => {
    const ids = new Map([
      ['BCA', 1],
      ['Jago', 2],
      ['GoPay', 3],
      ['Cash', 4],
    ])
    const opening = [
      { id: 1, openingBalance: 3_500_000 },
      { id: 2, openingBalance: 900_000 },
      { id: 3, openingBalance: 150_000 },
      { id: 4, openingBalance: 250_000 },
    ]
    for (const now of [new Date(2026, 11, 20, 23), new Date(2026, 11, 1, 23), new Date(2026, 1, 28, 23), new Date(2027, 6, 31, 23)]) {
      const txs = buildSampleTransactions(new Map(), new Map(), ids, now).sort((a, b) => a.date - b.date) as Transaction[]
      for (let i = 1; i <= txs.length; i++) {
        const b = computeBalances(opening, txs.slice(0, i))
        for (const [id, v] of b.byAccount) expect(v, `account ${id} after ${txs[i - 1].merchant} (${now.toDateString()})`).toBeGreaterThanOrEqual(0)
        expect(b.unlinked).toBe(0)
      }
    }
  })
})
