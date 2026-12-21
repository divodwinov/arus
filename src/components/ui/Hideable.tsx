import { Eye, EyeSlash } from 'iconsax-react'
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { Ico } from '../../lib/icons'
import { allHidden, isHidden, moneyFormat, subscribeHidden, toggleAllHidden, toggleHidden, type AmountCard } from '../../lib/privacy'
import { IconButton } from './IconButton'

const Ctx = createContext<{ id: AmountCard | null; hidden: boolean }>({ id: null, hidden: false })

/** Amounts inside follow this card's eye button. Cards with the same id hide together. */
export function Hideable({ id, children }: { id: AmountCard; children: ReactNode }) {
  const hidden = useSyncExternalStore(
    subscribeHidden,
    useCallback(() => isHidden(id), [id]),
  )
  return <Ctx.Provider value={useMemo(() => ({ id, hidden }), [id, hidden])}>{children}</Ctx.Provider>
}

/** Hides every card in Summary and Assets, or shows them all again. */
export function EyeAllButton({ className }: { className?: string }) {
  const hidden = useSyncExternalStore(subscribeHidden, allHidden)
  return <IconButton icon={hidden ? EyeSlash : Eye} label={hidden ? 'Show all amounts' : 'Hide all amounts'} onClick={toggleAllHidden} className={className} />
}

/** Formatters that cover the amount while the surrounding Hideable is hidden. */
export const useMoney = () => moneyFormat(useContext(Ctx).hidden)

/** One amount as text, for markup outside its own component. */
export function Rp({ n }: { n: number }) {
  return <>{useMoney().rp(n)}</>
}

/** The eye next to a card's title. Shows nothing outside a Hideable. */
export function EyeButton({ label, className = '' }: { label: string; className?: string }) {
  const { id, hidden } = useContext(Ctx)
  if (id == null) return null
  return (
    <button
      type="button"
      onClick={() => toggleHidden(id)}
      aria-label={`${hidden ? 'Show' : 'Hide'} amounts: ${label}`}
      aria-pressed={hidden}
      // 44px to tap, but takes only the icon's space in the row
      className={`-my-3 -mx-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-3 ${className}`}
    >
      <Ico icon={hidden ? EyeSlash : Eye} size={18} variant="Linear" />
    </button>
  )
}
