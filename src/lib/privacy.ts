/**
 * Hidden amounts: which cards have their figures covered by the eye button.
 * Kept in localStorage (a device preference, not part of backups) and read synchronously, so a
 * hidden figure never flashes on screen while the database is still loading.
 */
import { formatAxis, formatRp, formatRpShort } from './format'

const KEY = 'arus-hidden-amounts'

/** Every card with an eye button, in Summary and Assets: what "hide all" covers. */
export const AMOUNT_CARDS = [
  'accounts', 'safe-to-spend', 'budgets', 'bills', 'wealth', 'goals', 'trend', 'cash-flow', 'categories',
  'avg-spend', 'largest-expense', 'recent', 'investments', 'debts',
] as const
export type AmountCard = (typeof AMOUNT_CARDS)[number]

const read = (): ReadonlySet<string> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

let hidden: ReadonlySet<string> | null = null
const listeners = new Set<() => void>()

export const isHidden = (id: AmountCard) => (hidden ??= read()).has(id)
export const allHidden = () => AMOUNT_CARDS.every(isHidden)

export function toggleHidden(id: AmountCard) {
  const next = new Set((hidden ??= read()))
  if (!next.delete(id)) next.add(id)
  save(next)
}

/** Hide every card; if they all are already, show every card. */
export const toggleAllHidden = () => save(new Set(allHidden() ? [] : AMOUNT_CARDS))

function save(next: ReadonlySet<string>) {
  hidden = next
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]))
  } catch {
    /* storage full or blocked: still hidden until Arus is closed */
  }
  listeners.forEach((l) => l())
}

export function subscribeHidden(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export interface Money {
  hidden: boolean
  rp: (n: number, opts?: { sign?: boolean }) => string
  rpShort: (n: number) => string
  axis: (n: number) => string
  /** cover any other text */
  mask: (text: string) => string
}

const SHOWN: Money = { hidden: false, rp: formatRp, rpShort: formatRpShort, axis: formatAxis, mask: (t) => t }
// the same length and no sign for every amount: the cover says nothing about the figure
const COVERED: Money = { hidden: true, rp: () => 'Rp ••••••', rpShort: () => 'Rp •••', axis: () => '•••', mask: () => '••••••' }

export const moneyFormat = (isCovered: boolean): Money => (isCovered ? COVERED : SHOWN)
