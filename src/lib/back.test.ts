import { describe, expect, it, vi } from 'vitest'
import { goBack, pushBack } from './back'

describe('Android back button', () => {
  it('closes the last opened sheet first, then falls through to the app', () => {
    const log: string[] = []
    const offA = pushBack(() => log.push('a'))
    const offB = pushBack(() => log.push('b'))
    const app = vi.fn()
    goBack(app)
    offB()
    goBack(app)
    offA()
    goBack(app)
    expect(log).toEqual(['b', 'a'])
    expect(app).toHaveBeenCalledTimes(1)
  })

  it('removes the right entry when a lower sheet closes first', () => {
    const log: string[] = []
    const offA = pushBack(() => log.push('a'))
    const offB = pushBack(() => log.push('b'))
    offA()
    offA()
    goBack(() => log.push('app'))
    offB()
    expect(log).toEqual(['b'])
  })
})
