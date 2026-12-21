import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })

describe('hidden amounts', () => {
  beforeEach(() => vi.resetModules())

  it('hides one card at a time and remembers it after a restart', async () => {
    store.clear()
    const a = await import('./privacy')
    a.toggleHidden('wealth')
    expect([a.isHidden('wealth'), a.isHidden('safe-to-spend')]).toEqual([true, false])
    vi.resetModules()
    const b = await import('./privacy')
    expect(b.isHidden('wealth')).toBe(true)
    b.toggleHidden('wealth')
    expect(b.isHidden('wealth')).toBe(false)
  })

  it('hides everything at once, also when some cards already are, then shows everything', async () => {
    store.clear()
    const p = await import('./privacy')
    p.toggleHidden('bills')
    expect(p.allHidden()).toBe(false)
    p.toggleAllHidden()
    expect(p.AMOUNT_CARDS.every(p.isHidden)).toBe(true)
    p.toggleAllHidden()
    expect(p.AMOUNT_CARDS.some(p.isHidden)).toBe(false)
  })

  it('survives a damaged setting', async () => {
    store.set('arus-hidden-amounts', '{oops')
    const { isHidden } = await import('./privacy')
    expect(isHidden('wealth')).toBe(false)
  })

  it('covers every amount the same way, without a sign', async () => {
    const { moneyFormat } = await import('./privacy')
    const m = moneyFormat(true)
    expect(m.rp(5)).toBe(m.rp(-94_805_500, { sign: true }))
    expect(`${m.rp(12)}${m.rpShort(3e6)}${m.axis(4e5)}${m.mask('7,000')}`).not.toMatch(/[0-9+−]/)
    expect(moneyFormat(false).rp(5000)).toBe('Rp 5,000')
  })
})
