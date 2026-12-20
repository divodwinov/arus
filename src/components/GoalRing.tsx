import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

/** Circular progress in the goal's color; children sit in the middle. */
export function GoalRing({ pct, color, size = 120, stroke = 10, children }: { pct: number; color: string; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`color-mix(in srgb, ${color} 18%, transparent)`} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(Math.max(pct, 0), 100) / 100) }}
          transition={{ duration: 0.9, ease: [0.16, 0.84, 0.24, 1] }}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

/** Thin progress bar in the goal's color. */
export function GoalBar({ pct, color, className = '' }: { pct: number; color: string; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full ${className}`} style={{ background: `color-mix(in srgb, ${color} 18%, transparent)` }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }}
        transition={{ duration: 0.8, ease: [0.16, 0.84, 0.24, 1] }}
      />
    </div>
  )
}
