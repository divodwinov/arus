import { beforeEach, describe, expect, it, vi } from 'vitest'

// Like a real Capacitor plugin: a proxy that has every method you ask for, but rejects unknown ones.
const calls: [string, unknown][] = []
const known: Record<string, unknown> = {
  checkPermissions: { display: 'granted' },
  requestPermissions: { display: 'granted' },
  getPending: { notifications: [{ id: 7 }] },
  cancel: undefined,
  createChannel: undefined,
  schedule: { notifications: [] },
  addListener: { remove: () => undefined },
}
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: new Proxy(
    {},
    {
      get: (_, name: string) => async (arg: unknown) => {
        if (!(name in known)) throw new Error(`"LocalNotifications.${name}()" is not implemented`)
        calls.push([name, arg])
        return known[name]
      },
    },
  ),
}))
const platform = vi.hoisted(() => ({ isNative: true, isAndroid: false }))
vi.mock('./native', () => ({
  get isNative() {
    return platform.isNative
  },
  get isAndroid() {
    return platform.isAndroid
  },
}))

const { notificationPermission, requestNotificationPermission, syncReminders } = await import('./reminders')
const plan = { daily: true, time: '21:00', bills: false, billList: [], loggedToday: false }
type Scheduled = { notifications: { isExactNotification?: boolean; channelId?: string }[] }
const scheduled = () => calls.find(([n]) => n === 'schedule')?.[1] as Scheduled

describe('reminders inside the store apps', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it('reads and asks for permission', async () => {
    expect(await notificationPermission()).toBe('granted')
    expect(await requestNotificationPermission()).toBe(true)
  })

  it('iOS: replaces what was pending with the new plan', async () => {
    platform.isAndroid = false
    await syncReminders(plan)
    expect(calls.map(([n]) => n)).toEqual(['checkPermissions', 'getPending', 'cancel', 'schedule'])
    expect(scheduled().notifications.length).toBeGreaterThanOrEqual(13)
  })

  it('Android: uses its own channel and never asks for exact alarms', async () => {
    platform.isAndroid = true
    await syncReminders(plan)
    expect(calls.map(([n]) => n)).toContain('createChannel')
    expect(scheduled().notifications.every((n) => n.channelId === 'reminders' && n.isExactNotification === false)).toBe(true)
  })
})
