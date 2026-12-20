import { useEffect, useState } from 'react'
import { setSetting } from '../db/db'
import { applyKey, Keypad } from '../components/ui/Keypad'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { useToast } from '../components/ui/Toast'
import { patchCache, useSetting } from '../hooks/data'

/**
 * Starting cash: the money you already had (wallet + bank) before you began recording in Arus.
 * Cash balance = starting cash + income − expenses − investment deposits + withdrawals.
 */
export function StartingCashSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const current = useSetting<number>('openingCash', 0)
  const [digits, setDigits] = useState('')
  const toast = useToast()

  useEffect(() => {
    if (open) setDigits(current ? String(Math.round(current)) : '')
  }, [open, current])

  const amount = Number(digits || 0)

  const save = async () => {
    await setSetting('openingCash', amount)
    patchCache<number>('cash', (c) => c - current + amount)
    toast({ message: 'Starting cash saved' })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Starting cash"
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onClose}>Cancel</SheetTextButton>}
          title="Starting cash"
          right={
            <SheetTextButton onClick={save} strong>
              Save
            </SheetTextButton>
          }
        />
      }
    >
      <div className="space-y-4 px-5 pt-2 pb-8">
        <p className="text-[14px] leading-relaxed text-ink-2">
          How much cash and money in your bank accounts did you have <b className="font-semibold text-ink">before</b> you started
          recording? Every expense is taken from this balance, every income is added to it.
        </p>
        <div className="py-2 text-center">
          <p className="num flex items-baseline justify-center gap-2 font-semibold tracking-[-0.02em] text-ink">
            <span className="text-[22px] opacity-60">Rp</span>
            <span className={`text-[44px] leading-none ${amount ? '' : 'opacity-30'}`}>{amount.toLocaleString('en-US')}</span>
          </p>
        </div>
        <Keypad onKey={(k) => setDigits((d) => applyKey(d, k))} />
      </div>
    </Sheet>
  )
}
