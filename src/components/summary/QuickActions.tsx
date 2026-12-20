import { motion } from 'framer-motion'
import { Edit2, Gallery, Scan } from 'iconsax-react'
import { Ico, type Icon } from '../../lib/icons'
import { spring } from '../../lib/motion'

export type QuickAction = 'scan' | 'screenshot' | 'manual'

const ITEMS: { key: QuickAction; label: string; icon: Icon; tint: string }[] = [
  { key: 'scan', label: 'Receipt', icon: Scan, tint: 'var(--accent-ink)' },
  { key: 'screenshot', label: 'Screenshot', icon: Gallery, tint: 'var(--sky-ink)' },
  { key: 'manual', label: 'Manual', icon: Edit2, tint: 'var(--income-ink)' },
]

export function QuickActions({ onAction }: { onAction: (a: QuickAction) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {ITEMS.map(({ key, label, icon, tint }) => (
        <motion.button
          key={key}
          type="button"
          onClick={() => onAction(key)}
          whileTap={{ scale: 0.95 }}
          transition={spring}
          className="glass flex min-h-[92px] flex-col items-start justify-between rounded-[24px] p-3.5 text-left"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)` }}>
            <Ico icon={icon} size={22} color={tint} />
          </span>
          <span className="text-[14px] font-medium text-ink">{label}</span>
        </motion.button>
      ))}
    </div>
  )
}
