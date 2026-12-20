import { motion } from 'framer-motion'
import { useId } from 'react'
import { spring } from '../../lib/motion'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** warna teks saat aktif (opsional) */
  activeClass?: string
}

interface Props<T extends string> {
  options: SegmentOption<T>[]
  value: T
  onChange: (v: T) => void
  size?: 'md' | 'sm'
  className?: string
}

export function SegmentedControl<T extends string>({ options, value, onChange, size = 'md', className = '' }: Props<T>) {
  const id = useId()
  const h = size === 'md' ? 'h-11' : 'h-9'
  return (
    <div role="tablist" className={`flex rounded-full bg-card-2 p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(o.value)}
            className={`relative flex-1 ${h} rounded-full px-3 ${size === 'md' ? 'text-[15px]' : 'text-[13px]'} font-medium transition-colors ${
              active ? (o.activeClass ?? 'text-ink') : 'text-ink-2'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring}
                className="absolute inset-0 rounded-full bg-[var(--seg-active-bg)] shadow-[var(--seg-active-shadow)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
