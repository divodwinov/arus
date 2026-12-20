import { describe, expect, it } from 'vitest'
import type { Transaction } from '../db/db'
import { cellAmount, heatLevel, monthData, monthGrid } from './calendar'

const tx = (p: Partial<Transaction>): Transaction =>
  ({ id: 0, amount: 0, type: 'expense', date: 0, merchant: '', note: '', categoryId: null, source: 'manual', createdAt: 0, ...p }) as Transaction

describe('monthGrid', () => {
  it('starts on Monday and pads to full weeks', () => {
    // 1 December 2026 is a Tuesday
    const g = monthGrid(2026, 11)
    expect(g.slice(0, 2)).toEqual([null, 1])
    expect(g.length % 7).toBe(0)
    expect(g.filter((c) => c !== null)).toHaveLength(31)
  })
  it('handles a month starting on Sunday and February', () => {
    // 1 February 2026 is a Sunday → six blanks first
    const g = monthGrid(2026, 1)
    expect(g.indexOf(1)).toBe(6)
    expect(g.filter((c) => c !== null)).toHaveLength(28)
    expect(monthGrid(2028, 1).filter((c) => c !== null)).toHaveLength(29)
  })
})

describe('monthData', () => {
  const d = (day: number, h = 12) => new Date(2026, 11, day, h).getTime()
  const txs = [
    tx({ type: 'expense', amount: 22_000, date: d(20, 9) }),
    tx({ type: 'expense', amount: 50_000, date: d(20, 18) }),
    tx({ type: 'income', amount: 350_000, date: d(16) }),
    tx({ type: 'transfer', amount: 100_000, date: d(16) }),
    tx({ type: 'invest', amount: 1_000_000, date: d(2) }),
    tx({ type: 'expense', amount: 999, date: new Date(2026, 10, 30, 23, 59).getTime() }),
    tx({ type: 'expense', amount: 999, date: new Date(2027, 0, 1, 0, 0).getTime() }),
  ]
  const m = monthData(txs, 2026, 11)

  it('sums income and expense per day, ignoring transfers and investments', () => {
    expect(m.days.get(20)).toMatchObject({ income: 0, expense: 72_000 })
    expect(m.days.get(16)).toMatchObject({ income: 350_000, expense: 0 })
    expect(m.days.get(16)!.items).toHaveLength(2)
    expect(m.days.get(2)).toMatchObject({ income: 0, expense: 0 })
  })
  it('only counts the month itself', () => {
    expect(m.income).toBe(350_000)
    expect(m.expense).toBe(72_000)
    expect(m.activeDays).toBe(3)
    expect(m.maxExpense).toBe(72_000)
  })
  it('lists a day newest first', () => {
    expect(m.days.get(20)!.items.map((t) => t.amount)).toEqual([50_000, 22_000])
  })
})

describe('heatLevel and cellAmount', () => {
  it('scales spending to 0–4', () => {
    expect(heatLevel(0, 100)).toBe(0)
    expect(heatLevel(5, 100)).toBe(1)
    expect(heatLevel(30, 100)).toBe(2)
    expect(heatLevel(50, 100)).toBe(3)
    expect(heatLevel(100, 100)).toBe(4)
  })
  it('formats short amounts', () => {
    expect(cellAmount(22_000)).toBe('22K')
    expect(cellAmount(1_250_000)).toBe('1.3M')
    expect(cellAmount(12_400_000)).toBe('12M')
    expect(cellAmount(850)).toBe('850')
    expect(cellAmount(3_000_000)).toBe('3M')
  })
})
