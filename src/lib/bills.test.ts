import { describe, expect, it } from 'vitest'
import { billsDueBefore, billStatus, dueDateOf, dueLabel, initialPaidThrough, monthIndex, nextDue } from './bills'

const d = (s: string) => new Date(`${s}T10:00:00`)
const ymd = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
const now = d('2026-12-20')
const dec = monthIndex(now)

describe('bills', () => {
  it('a new bill whose day has passed starts next month', () => {
    expect(initialPaidThrough(10, now)).toBe(dec) // 10 Dec passed → next is 10 Jan
    expect(initialPaidThrough(20, now)).toBe(dec - 1) // due today
    expect(initialPaidThrough(25, now)).toBe(dec - 1)
    expect(ymd(nextDue({ paidThrough: initialPaidThrough(10, now), dueDay: 10 }))).toBe('2027-01-10')
  })
  it('clamps day 31 to short months', () => {
    expect(ymd(dueDateOf(monthIndex(d('2027-02-01')), 31))).toBe('2027-02-28')
  })
  it('labels how soon it is due', () => {
    expect(dueLabel(billStatus({ paidThrough: dec - 1, dueDay: 20 }, now))).toBe('Due today')
    expect(dueLabel(billStatus({ paidThrough: dec - 1, dueDay: 21 }, now))).toBe('Due tomorrow')
    expect(dueLabel(billStatus({ paidThrough: dec - 1, dueDay: 25 }, now))).toBe('Due in 5 days')
    expect(billStatus({ paidThrough: dec - 1, dueDay: 31 }, now).state).toBe('later')
  })
  it('counts late months', () => {
    const s = billStatus({ paidThrough: dec - 2, dueDay: 5 }, now) // Nov and Dec unpaid
    expect(s.state).toBe('overdue')
    expect(s.unpaid).toBe(2)
    expect(dueLabel(s)).toBe('45 days late')
  })
  it('adds up what is due before payday, skipping paused bills', () => {
    const bills = [
      { paidThrough: dec - 1, dueDay: 23, amount: 65_000, active: true }, // 23 Dec
      { paidThrough: dec - 1, dueDay: 25, amount: 385_000, active: true }, // on payday itself: not before
      { paidThrough: dec, dueDay: 1, amount: 1_500_000, active: true }, // 1 Jan
      { paidThrough: dec - 2, dueDay: 5, amount: 100_000, active: true }, // Nov + Dec late
      { paidThrough: dec - 1, dueDay: 22, amount: 999_000, active: false },
    ]
    expect(billsDueBefore(bills, d('2026-12-25'))).toBe(65_000 + 200_000)
  })
})
