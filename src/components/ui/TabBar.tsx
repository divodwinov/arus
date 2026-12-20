import { motion } from 'framer-motion'
import { ArrowSwapHorizontal, Category2, Element3, Setting2, Wallet3 } from 'iconsax-react'
import { Ico, type Icon } from '../../lib/icons'
import { spring } from '../../lib/motion'

export type TabKey = 'summary' | 'transactions' | 'assets' | 'categories' | 'settings'

const TABS: { key: TabKey; label: string; icon: Icon }[] = [
  { key: 'summary', label: 'Summary', icon: Element3 },
  { key: 'transactions', label: 'Activity', icon: ArrowSwapHorizontal },
  { key: 'assets', label: 'Assets', icon: Wallet3 },
  { key: 'categories', label: 'Categories', icon: Category2 },
  { key: 'settings', label: 'Settings', icon: Setting2 },
]

export function TabBar({ value, onChange }: { value: TabKey; onChange: (k: TabKey) => void }) {
  return (
    <nav
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
      style={{
        bottom: 'calc(var(--sab) + 10px)',
        paddingLeft: 'calc(var(--sal) + 14px)',
        paddingRight: 'calc(var(--sar) + 14px)',
      }}
    >
      <div className="glass-strong pointer-events-auto flex w-full max-w-[440px] rounded-full p-1.5">
        {TABS.map(({ key, label, icon }) => {
          const active = key === value
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full transition-colors ${
                active ? 'text-[var(--tab-active-ink)]' : 'text-ink-3'
              }`}
            >
              {active && (
                <motion.span layoutId="tab-pill" transition={spring} className="absolute inset-0 rounded-full bg-[var(--tab-active-bg)]" />
              )}
              <Ico icon={icon} className="relative" size={22} variant={active ? 'Bulk' : 'Linear'} />
              <span className="relative max-w-full truncate px-0.5 text-[10.5px] font-medium leading-none">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
