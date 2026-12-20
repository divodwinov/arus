import { motion } from 'framer-motion'
import { ArrowUp, MagicStar } from 'iconsax-react'
import { useEditors } from '../editors/context'
import { Ico } from '../lib/icons'
import { spring } from '../lib/motion'

/** Looks like a message box; opens Quick add, where you type "kopi 22rb pake gopay". */
export function ChatBar() {
  const { openChat } = useEditors()
  return (
    <motion.button
      type="button"
      onClick={openChat}
      whileTap={{ scale: 0.98 }}
      transition={spring}
      aria-label="Quick add by typing"
      className="glass flex min-h-[52px] w-full items-center gap-2.5 rounded-full py-1.5 pr-1.5 pl-4 text-left"
    >
      <Ico icon={MagicStar} size={20} color="var(--accent-ink)" className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-[15px] text-ink-3">kopi 22rb pake gopay…</span>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-ink text-on-accent">
        <Ico icon={ArrowUp} size={20} variant="Linear" />
      </span>
    </motion.button>
  )
}
