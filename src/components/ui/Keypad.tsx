import { motion } from 'framer-motion'
import { ArrowLeft } from 'iconsax-react'
import { Ico } from '../../lib/icons'
import { spring } from '../../lib/motion'

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'back'

const KEYS: (Key | null)[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back']

/** Number pad. `extraKey=false` hides the "000" key (used for PIN entry). */
export function Keypad({ onKey, extraKey = true, compact }: { onKey: (k: Key) => void; extraKey?: boolean; compact?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k, i) => {
        if (k === '000' && !extraKey) return <span key={i} />
        return (
          <motion.button
            key={i}
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={spring}
            onClick={() => k && onKey(k)}
            aria-label={k === 'back' ? 'Delete digit' : k ?? undefined}
            className={`glass num grid ${compact ? 'h-12' : 'h-[52px]'} place-items-center rounded-[18px] text-[22px] font-medium text-ink`}
          >
            {k === 'back' ? <Ico icon={ArrowLeft} size={22} variant="Linear" /> : k}
          </motion.button>
        )
      })}
    </div>
  )
}

/** Apply a keypad key to a digit string (max 13 digits). */
export function applyKey(digits: string, k: Key, max = 13): string {
  if (k === 'back') return digits.slice(0, -1)
  const next = (digits === '0' ? '' : digits) + k
  return next.replace(/^0+/, '').slice(0, max)
}
