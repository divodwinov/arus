import type { HTMLAttributes, ReactNode } from 'react'
import { EyeButton } from './Hideable'

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** padding bawaan 20px; set false untuk mengatur sendiri */
  padded?: boolean
  strong?: boolean
  /** bold gradient card with white text */
  hero?: boolean
}

export function GlassCard({ children, padded = true, strong, hero, className = '', ...rest }: Props) {
  return (
    <div className={`${hero ? 'hero' : strong ? 'glass-strong' : 'glass'} rounded-[18px] ${padded ? 'p-5' : ''} ${className}`} {...rest}>
      {children}
    </div>
  )
}

/** `eye`: name for the hide-amounts button; needs a Hideable around the card. */
export function SectionTitle({ children, action, eye }: { children: ReactNode; action?: ReactNode; eye?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{children}</h2>
        {eye && <EyeButton label={eye} />}
      </div>
      {action}
    </div>
  )
}
