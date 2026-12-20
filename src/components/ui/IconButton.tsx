import { motion } from 'framer-motion'
import { Ico, type Icon } from '../../lib/icons'
import { spring } from '../../lib/motion'

interface Props {
  icon: Icon
  label: string
  onClick?: () => void
  disabled?: boolean
  size?: number
  className?: string
}

/** Tombol ikon bundar kaca, target sentuh 44px. */
export function IconButton({ icon, label, onClick, disabled, size = 44, className = '' }: Props) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.9 }}
      transition={spring}
      className={`glass grid shrink-0 place-items-center rounded-full text-ink disabled:opacity-35 ${className}`}
      style={{ width: size, height: size }}
    >
      <Ico icon={icon} size={20} variant="Linear" />
    </motion.button>
  )
}
