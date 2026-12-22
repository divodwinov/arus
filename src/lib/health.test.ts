import { describe, expect, it } from 'vitest'
import { healthScore, type HealthInput } from './health'

const base: HealthInput = { income: 30_000_000, expense: 24_000_000, months: 3, liquid: 48_000_000, assets: 100_000_000, debts: 0, billsActive: 3, billsOverdue: 0, budgetsSet: 2, budgetsOver: 0 }

describe('healthScore', () => {
  it('is 100 when every part is full', () => {
    const h = healthScore(base)!
    expect(h.score).toBe(100)
    expect(h.grade).toBe('great')
    expect(h.weakest).toBeNull()
  })

  it('scores each part and names the weakest', () => {
    // savings 10% → 0.5, emergency 1.5 months → 0.25, debt 20% → 0.6, 1 of 5 off → 0.8
    const h = healthScore({ ...base, expense: 27_000_000, liquid: 13_500_000, debts: 20_000_000, budgetsOver: 1 })!
    expect(h.parts.map((p) => p.score)).toEqual([0.5, 0.25, expect.closeTo(0.6), 0.8])
    expect(h.score).toBe(Math.round(((0.5 * 30 + 0.25 * 30 + 0.6 * 25 + 0.8 * 15) / 100) * 100))
    expect(h.weakest?.key).toBe('emergency')
    expect(h.parts[1].value).toBe('1.5 months')
  })

  it('leaves out parts with no data and scales the rest', () => {
    const h = healthScore({ ...base, income: 0, billsActive: 0, budgetsSet: 0 })!
    expect(h.parts.map((p) => p.key)).toEqual(['emergency', 'debt'])
    expect(h.score).toBe(100)
  })

  it('handles spending more than earned', () => {
    const h = healthScore({ ...base, expense: 36_000_000 })!
    expect(h.parts[0]).toMatchObject({ score: 0, value: '−20%' })
  })

  it('returns null with nothing to go on', () => {
    expect(healthScore({ ...base, income: 0, expense: 0, assets: 0, debts: 0, billsActive: 0, budgetsSet: 0 })).toBeNull()
  })
})
