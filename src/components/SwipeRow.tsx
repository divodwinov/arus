import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { Trash } from 'iconsax-react'
import { useRef } from 'react'
import type { Account, Category, Transaction } from '../db/db'
import { Ico } from '../lib/icons'
import { spring } from '../lib/motion'
import { TxRow } from './TxRow'

const ACTION_W = 88

/** Row that reveals a Delete button when swiped left. */
export function SwipeRow({
  tx,
  category,
  accounts,
  onOpen,
  onDelete,
}: {
  tx: Transaction
  category?: Category
  accounts: Map<number, Account>
  onOpen: () => void
  onDelete: () => void
}) {
  const x = useMotionValue(0)
  const actionW = useTransform(x, (v) => Math.max(0, -v))
  const isOpen = useRef(false)
  const dragged = useRef(false)

  const settle = (open: boolean) => {
    isOpen.current = open
    animate(x, open ? -ACTION_W : 0, spring)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    settle(info.offset.x < -ACTION_W / 2 || info.velocity.x < -400)
    setTimeout(() => (dragged.current = false), 0)
  }

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={onDelete}
        className="absolute inset-y-0 right-0 flex items-center justify-center gap-1 overflow-hidden bg-[#E5484D] text-[13px] font-semibold whitespace-nowrap text-white"
        style={{ width: actionW }}
        tabIndex={-1}
      >
        <Ico icon={Trash} size={18} />
        Delete
      </motion.button>
      <motion.div
        className="relative px-4"
        style={{ x, touchAction: 'pan-y' }}
        drag="x"
        dragConstraints={{ left: -ACTION_W, right: 0 }}
        dragElastic={{ left: 0.2, right: 0 }}
        dragMomentum={false}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (dragged.current) e.stopPropagation()
          else if (isOpen.current) {
            e.stopPropagation()
            settle(false)
          }
        }}
      >
        <TxRow tx={tx} category={category} accounts={accounts} onClick={onOpen} showDay={false} />
      </motion.div>
    </div>
  )
}

