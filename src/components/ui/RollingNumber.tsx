import { animate, useMotionValue, useReducedMotion, useTransform, motion } from 'framer-motion'
import { useEffect, useState } from 'react'

/**
 * Text whose digits roll upward like a slot / code counter.
 * - On mount every digit spins one full turn up into place (staggered left → right).
 * - When the value changes, each digit rolls up to its new figure (never down).
 * Non-digit characters (Rp, commas, %, M, −) render as plain text.
 * Screen readers get the plain text; the moving strips are hidden from them.
 */
export function RollingNumber({ text, className = '' }: { text: string; className?: string }) {
  const chars = [...text]
  let seen = 0
  return (
    // own compositing layer: Safari repaints the whole number when a digit's strip is swapped for text
    <span className={`inline-block ${className}`} style={{ transform: 'translateZ(0)' }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.map((c, i) => {
          // keyed from the right so "5,000" → "15,000" keeps the existing digits in place
          const key = chars.length - i
          if (c < '0' || c > '9') return <span key={key}>{c}</span>
          const order = seen++
          return <Digit key={key} d={Number(c)} delay={0.035 * order} />
        })}
      </span>
    </span>
  )
}

const ROWS = Array.from({ length: 30 }, (_, i) => i % 10)
const EASE = [0.16, 0.84, 0.24, 1] as const

function Digit({ d, delay }: { d: number; delay: number }) {
  const reduce = useReducedMotion()
  // position in the 30-row strip; the resting place is always the middle cycle (10–19)
  const pos = useMotionValue(reduce ? 10 + d : d)
  const y = useTransform(pos, (p) => `${-p * 100}%`)
  // The strip exists only while rolling. At rest the digit is plain text, so it always sits on the
  // baseline — Safari doesn't always repaint transformed children inside clipped (truncate) text.
  const [rolling, setRolling] = useState(!reduce)

  useEffect(() => {
    if (reduce) {
      pos.set(10 + d)
      setRolling(false)
      return
    }
    // still in the first cycle → this is the entrance spin (safe with StrictMode re-runs)
    if (pos.get() < 9.5) {
      setRolling(true)
      const a = animate(pos, 10 + d, { duration: 0.75, delay, ease: EASE, onComplete: () => setRolling(false) })
      return () => a.stop()
    }
    const cur = ((Math.round(pos.get()) % 10) + 10) % 10
    if (cur === d) {
      pos.set(10 + d)
      setRolling(false)
      return
    }
    // always roll upward: if the new digit is smaller, go through the next cycle then wrap
    setRolling(true)
    const target = d > cur ? 10 + d : 20 + d
    const a = animate(pos, target, {
      duration: 0.5,
      delay: delay * 0.5,
      ease: EASE,
      onComplete: () => {
        pos.set(10 + d)
        setRolling(false)
      },
    })
    return () => a.stop()
  }, [d, delay, pos, reduce])

  if (!rolling) return <span>{d}</span>

  return (
    <span className="relative inline-block">
      {/* invisible digit gives the exact width and baseline */}
      <span className="invisible">{d}</span>
      <span
        className="absolute inset-0 overflow-hidden"
        style={{
          maskImage: 'linear-gradient(transparent, #000 18%, #000 82%, transparent)',
          WebkitMaskImage: 'linear-gradient(transparent, #000 18%, #000 82%, transparent)',
        }}
      >
        <motion.span className="absolute inset-x-0 top-0 block h-full" style={{ y }}>
          {ROWS.map((n, i) => (
            <span key={i} className="block h-full text-center">
              {n}
            </span>
          ))}
        </motion.span>
      </span>
    </span>
  )
}
