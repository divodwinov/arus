import { describe, expect, it } from 'vitest'
import { daysUntilPayday, lastPayday, nextPayday, safeToSpend } from './budget'

const d = (s: string) => new Date(`${s}T10:00:00`)
const ymd = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`

describe('payday', () => {
  it('finds the last and next payday around today', () => {
    expect(ymd(lastPayday(d('2026-12-20'), 25))).toBe('2026-11-25')
    expect(ymd(nextPayday(d('2026-12-20'), 25))).toBe('2026-12-25')
    expect(ymd(lastPayday(d('2026-12-25'), 25))).toBe('2026-12-25')
    expect(ymd(nextPayday(d('2026-12-25'), 25))).toBe('2027-01-25')
  })
  it('uses the last day of shorter months', () => {
    expect(ymd(nextPayday(d('2027-02-10'), 31))).toBe('2027-02-28')
    expect(ymd(lastPayday(d('2027-03-05'), 31))).toBe('2027-02-28')
  })
  it('day 1 is the calendar month', () => {
    expect(ymd(lastPayday(d('2026-12-20'), 1))).toBe('2026-12-01')
    expect(daysUntilPayday(d('2026-12-20'), 1)).toBe(12) // 20..31
  })
  it('counts today up to the day before payday', () => {
    expect(daysUntilPayday(d('2026-12-20'), 25)).toBe(5) // 20, 21, 22, 23, 24
    expect(daysUntilPayday(d('2026-12-24'), 25)).toBe(1)
  })
})

describe('safeToSpend', () => {
  const now = d('2026-12-20')
  it('splits free money over the days left, rounded down to Rp 1,000', () => {
    const s = safeToSpend({ balance: 1_000_000, spentToday: 0, reserved: 0, payday: 25, now })
    expect(s.daysLeft).toBe(5)
    expect(s.perDay).toBe(200_000)
    expect(s.leftToday).toBe(200_000)
  })
  it("today's amount doesn't shrink as you spend", () => {
    // spent 50k today: the balance is already 50k lower
    const s = safeToSpend({ balance: 950_000, spentToday: 50_000, reserved: 0, payday: 25, now })
    expect(s.perDay).toBe(200_000)
    expect(s.leftToday).toBe(150_000)
  })
  it('keeps bills and goals out of it', () => {
    const s = safeToSpend({ balance: 1_000_000, spentToday: 0, reserved: 400_000, payday: 25, now })
    expect(s.perDay).toBe(120_000)
  })
  it('with a budget, splits what is left of it over the days left', () => {
    // 2,000,000 from payday 25 Nov; 1,500,000 spent before today; 5 days left
    const s = safeToSpend({ balance: 9_000_000, spentToday: 0, spentBefore: 1_500_000, reserved: 0, budget: 2_000_000, payday: 25, now })
    expect(s.mode).toBe('budget')
    expect(s.perDay).toBe(100_000)
  })
  it("rolls what you didn't spend into the days after", () => {
    const now = d('2026-11-25') // payday: 30 days left
    const day1 = safeToSpend({ balance: 9_000_000, spentToday: 0, spentBefore: 0, reserved: 0, budget: 3_000_000, payday: 25, now })
    expect(day1.perDay).toBe(100_000)
    // nothing spent on day 1: day 2 gets 3,000,000 / 29
    const day2 = safeToSpend({ balance: 9_000_000, spentToday: 0, spentBefore: 0, reserved: 0, budget: 3_000_000, payday: 25, now: d('2026-11-26') })
    expect(day2.perDay).toBe(103_000)
  })
  it('a budget ignores the account balance and bills', () => {
    const s = safeToSpend({ balance: 100, spentToday: 50_000, spentBefore: 2_100_000, reserved: 900_000, budget: 2_000_000, payday: 25, now })
    expect(s.perDay).toBe(0)
    expect(s.available).toBe(-100_000)
    expect(s.leftToday).toBe(-50_000)
  })
  it('goes negative when over, and zero when everything is promised', () => {
    expect(safeToSpend({ balance: 700_000, spentToday: 300_000, reserved: 0, payday: 25, now }).leftToday).toBe(-100_000)
    const s = safeToSpend({ balance: 100_000, spentToday: 0, reserved: 400_000, payday: 25, now })
    expect(s.perDay).toBe(0)
    expect(s.available).toBe(-300_000)
  })
})
