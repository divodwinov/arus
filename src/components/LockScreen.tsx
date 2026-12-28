import { AnimatePresence, motion } from 'framer-motion'
import { Lock1 } from 'iconsax-react'
import { useEffect, useRef, useState } from 'react'
import { getMainSetting } from '../db/db'
import { pushBack } from '../lib/back'
import { Ico } from '../lib/icons'
import { minimizeApp } from '../lib/native'
import { hashPin } from '../lib/pin'
import { PinPad } from './PinPad'
import { lockScroll } from '../lib/scrollLock'

/** Re-lock after the app has been in the background this long. */
const RELOCK_MS = 60_000

export function LockScreen({ initiallyLocked }: { initiallyLocked: boolean }) {
  const [locked, setLocked] = useState(initiallyLocked)
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => {
    const onVis = async () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
        return
      }
      const away = hiddenAt.current ? Date.now() - hiddenAt.current : 0
      hiddenAt.current = null
      if (away > RELOCK_MS && (await getMainSetting<string | null>('pinHash', null))) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (!locked) return
    const unlockScroll = lockScroll()
    // back must not reach what's behind the lock
    const offBack = pushBack(minimizeApp)
    return () => {
      unlockScroll()
      offBack()
    }
  }, [locked])

  return (
    <AnimatePresence>
      {locked && (
        <motion.div
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[var(--bg)] px-6"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.25 }}
        >
          <div className="wash" aria-hidden />
          <span className="hero mb-6 grid h-16 w-16 place-items-center rounded-[14px]">
            <Ico icon={Lock1} size={30} color="var(--accent-ink)" />
          </span>
          <PinPad
            title="Enter PIN"
            subtitle="Arus is locked"
            onComplete={async (pin) => {
              const hash = await getMainSetting<string | null>('pinHash', null)
              if (!hash || hashPin(pin) === hash) {
                setLocked(false)
                return true
              }
              return false
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
