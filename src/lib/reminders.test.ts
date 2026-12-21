import { describe, expect, it } from 'vitest'
import type { Bill } from '../db/db'
import { monthIndex } from './bills'
import { planReminders } from './reminders'

const now = new Date(2026, 11, 20, 10, 0) // Sun 20 Dec, 10:00
const dec = monthIndex(now)
const bill = (id: number, dueDay: number, paidThrough = dec - 1, active = true): Bill =>
  ({ id, name: `Bill ${id}`, amount: 100_000, dueDay, categoryId: null, accountId: null, paidThrough, active, createdAt: 0 }) as Bill

describe('planReminders', () => {
  it('daily reminder for 14 days at the chosen time, today too when something is already logged', () => {
    const p = planReminders({ daily: true, time: '21:00', bills: false, billList: [], loggedToday: false }, now)
    expect(p).toHaveLength(14)
    expect(p[0].at).toEqual(new Date(2026, 11, 20, 21, 0))
    const logged = planReminders({ daily: true, time: '21:00', bills: false, billList: [], loggedToday: true }, now)
    expect(logged).toHaveLength(14)
    expect(logged[0].at).toEqual(new Date(2026, 11, 20, 21, 0))
    expect(logged[0].title).toBe('Anything else to log today?')
    expect(logged[1].title).toBe('Anything to log today?')
  })
  it('skips a time that has already passed today', () => {
    const p = planReminders({ daily: true, time: '08:00', bills: false, billList: [], loggedToday: false }, now)
    expect(p[0].at).toEqual(new Date(2026, 11, 21, 8, 0))
  })
  it('bills: the day before and on the day at 09:00; late ones get one nudge', () => {
    const p = planReminders(
      { daily: false, time: '21:00', bills: true, billList: [bill(1, 25), bill(2, 21), bill(3, 5, dec - 2), bill(4, 22, dec - 1, false)], loggedToday: false },
      now,
    )
    const titles = p.map((n) => `${n.title} @ ${n.at.getDate()}`)
    expect(titles).toEqual([
      'Bill 2 is due today @ 21', // the day before (20th, 09:00) has passed
      'Bill 3 is overdue @ 21',
      'Bill 1 is due tomorrow @ 24',
      'Bill 1 is due today @ 25',
    ])
    expect(new Set(p.map((n) => n.id)).size).toBe(p.length)
  })
})
