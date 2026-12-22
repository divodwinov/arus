import { describe, expect, it } from 'vitest'
import type { Category, Transaction } from '../db/db'
import { categoryBudgets } from './categoryBudget'

const cat = (id: number, budget?: number, type: Category['type'] = 'expense'): Category => ({ id, name: `c${id}`, icon: 'Coffee', color: '#000', type, order: id, keywords: [], budget })
const tx = (categoryId: number, amount: number, date: number, type: Transaction['type'] = 'expense'): Transaction =>
  ({ id: date, amount, type, date, merchant: '', note: '', categoryId, source: 'manual', createdAt: date }) as Transaction

describe('categoryBudgets', () => {
  const cats = [cat(1, 1_000_000), cat(2, 100_000), cat(3), cat(4, 500_000, 'income'), cat(5, 200_000)]
  const txs = [tx(1, 300_000, 10), tx(1, 200_000, 20), tx(2, 90_000, 15), tx(2, 50_000, 99), tx(5, 250_000, 12), tx(1, 400_000, 30, 'income')]
  const r = categoryBudgets(cats, txs, 10, 50)

  it('counts only expenses inside the period, for expense categories with a budget', () => {
    expect(r.map((b) => b.category.id)).toEqual([5, 2, 1])
    expect(r.find((b) => b.category.id === 1)).toMatchObject({ spent: 500_000, left: 500_000, state: 'ok' })
  })

  it('marks near and over', () => {
    expect(r.find((b) => b.category.id === 2)).toMatchObject({ spent: 90_000, state: 'near' })
    expect(r.find((b) => b.category.id === 5)).toMatchObject({ left: -50_000, state: 'over' })
  })
})
