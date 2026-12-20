import { describe, expect, it } from 'vitest'
import type { Asset } from '../db/db'
import { formatGrams, holdings, parseGrams, totalGrams } from './gold'

const gold: Asset = { id: 1, name: 'Antam', categoryId: 5, value: 0, invested: 5_900_000, updatedAt: 0, unit: 'gram', units: 2, unitPrice: 1_600_000 }
const buy = (id: number, grams: number, amount: number, date: number) => ({ id, type: 'invest' as const, amount, units: grams, date, assetId: 1 })
const sell = (id: number, grams: number, amount: number, date: number) => ({ id, type: 'withdraw' as const, amount, units: grams, date, assetId: 1 })

describe('gold by gram', () => {
  const txs = [buy(1, 1, 1_450_000, 1), buy(2, 2, 3_000_000, 2), sell(3, 0.5, 790_000, 3), { id: 4, type: 'invest' as const, amount: 1, date: 4, assetId: 2, units: 9 }]
  it('grams = before Arus + bought − sold, other assets ignored', () => {
    expect(totalGrams(gold, txs)).toBe(4.5)
  })
  it('value from price per gram, gain vs cost', () => {
    const h = holdings(gold, txs)
    expect(h.value).toBe(7_200_000)
    expect(h.gain).toBe(1_300_000)
    expect(h.avgCost).toBe(1_311_111)
    expect(h.gainPct).toBeCloseTo(22.03, 1)
  })
  it('lots newest first with price paid per gram and gain today', () => {
    const [s, b2, b1] = holdings(gold, txs).lots
    expect(s).toMatchObject({ grams: 0.5, pricePerGram: 1_580_000, gain: 0 })
    expect(b2).toMatchObject({ grams: 2, pricePerGram: 1_500_000, valueNow: 3_200_000, gain: 200_000 })
    expect(b1.gainPct).toBeCloseTo(10.34, 1)
  })
  it('parses and formats grams', () => {
    expect(parseGrams('1,5')).toBe(1.5)
    expect(parseGrams('0.25 g')).toBe(0.25)
    expect(parseGrams('')).toBe(0)
    expect(formatGrams(10)).toBe('10 g')
    expect(formatGrams(0.125)).toBe('0.125 g')
  })
})
