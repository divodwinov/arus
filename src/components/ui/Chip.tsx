import { motion } from 'framer-motion'
import { Ico, type Icon } from '../../lib/icons'
import type { ReactNode } from 'react'
import { spring } from '../../lib/motion'

interface Props {
  label: ReactNode
  icon?: Icon
  /** warna kategori; dipakai sebagai tint saat terpilih */
  color?: string
  selected?: boolean
  onClick?: () => void
  className?: string
}

export function Chip({ label, icon, color = '#22B5C9', selected, onClick, className = '' }: Props) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      transition={spring}
      aria-pressed={selected}
      className={`flex min-h-11 items-center gap-2 rounded-full border-[0.5px] px-3.5 text-[14px] font-medium transition-colors ${
        selected ? 'text-ink' : 'glass border-transparent text-ink-2'
      } ${className}`}
      style={
        selected
          ? { background: `${color}1F`, borderColor: `${color}80` }
          : undefined
      }
    >
      {icon && <Ico icon={icon} size={18} color={color} />}
      <span className="truncate">{label}</span>
    </motion.button>
  )
}
