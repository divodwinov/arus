import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { springSheet } from '../../lib/motion'

interface Props {
  open: boolean
  onClose: () => void
  /** isi header (mis. Batal / judul / Simpan). Header juga jadi pegangan tarik. */
  header?: ReactNode
  children: ReactNode
  /** label aksesibilitas */
  label?: string
}

const CLOSE_OFFSET = 110
const CLOSE_VELOCITY = 600

export function Sheet({ open, onClose, header, children, label }: Props) {
  const controls = useDragControls()

  // kunci scroll halaman di belakang sheet
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) onClose()
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div
            className="absolute inset-0"
            style={{ background: 'var(--scrim)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            className="glass-strong absolute inset-x-0 bottom-0 mx-auto flex max-w-[560px] flex-col rounded-t-[30px] border-b-0"
            style={{
              maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 10px)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={springSheet}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.85 }}
            onDragEnd={onDragEnd}
          >
            <div className="shrink-0 cursor-grab touch-none select-none" onPointerDown={(e) => controls.start(e)}>
              <div className="flex justify-center pt-2 pb-1">
                <span className="h-[5px] w-10 rounded-full bg-ink-3/60" />
              </div>
              {header}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Header standar: aksi kiri · judul · aksi kanan. */
export function SheetHeader({ left, title, right }: { left?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-2">
      <div className="justify-self-start">{left}</div>
      <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
      <div className="justify-self-end">{right}</div>
    </div>
  )
}

export function SheetTextButton({
  children,
  onClick,
  strong,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  strong?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onPointerDown={(e) => e.stopPropagation()}
      className={`min-h-11 rounded-full px-3 text-[16px] text-accent-ink disabled:opacity-40 ${strong ? 'font-semibold' : 'font-normal'}`}
    >
      {children}
    </button>
  )
}
