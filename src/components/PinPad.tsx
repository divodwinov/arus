import { motion, useAnimationControls } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Keypad } from './ui/Keypad'

/** Four dots + keypad. Calls onComplete with the 4-digit PIN; returns false to shake & clear. */
export function PinPad({ title, subtitle, onComplete }: { title: string; subtitle?: string; onComplete: (pin: string) => boolean | Promise<boolean> }) {
  const [pin, setPin] = useState('')
  const controls = useAnimationControls()

  useEffect(() => {
    if (pin.length < 4) return
    void (async () => {
      const ok = await onComplete(pin)
      if (!ok) {
        await controls.start({ x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.35 } })
        setPin('')
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin])

  return (
    <div className="flex w-full flex-col items-center">
      <p className="text-[19px] font-semibold text-ink">{title}</p>
      <p className="mt-1 min-h-5 text-center text-[13px] text-ink-2">{subtitle}</p>
      <motion.div animate={controls} className="my-7 flex gap-4">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full transition-colors ${i < pin.length ? 'bg-accent-ink' : 'bg-ink/12 shadow-[inset_0_0_0_1px_var(--hairline)]'}`}
          />
        ))}
      </motion.div>
      <div className="w-full max-w-[300px]">
        <Keypad extraKey={false} onKey={(k) => setPin((p) => (k === 'back' ? p.slice(0, -1) : p.length < 4 ? p + k : p))} />
      </div>
    </div>
  )
}
