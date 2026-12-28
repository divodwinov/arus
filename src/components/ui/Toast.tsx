import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../../lib/motion'

interface ToastData {
  id: number
  message: ReactNode
  action?: { label: string; onClick: () => void }
}

const Ctx = createContext<(t: Omit<ToastData, 'id'>, ms?: number) => void>(() => {})

export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((t: Omit<ToastData, 'id'>, ms = 3200) => {
    window.clearTimeout(timer.current)
    setToast({ ...t, id: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), ms)
  }, [])

  return (
    <Ctx.Provider value={show}>
      {children}
      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
          style={{ top: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top)) + 10px)' }}
        >
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                initial={{ y: -24, opacity: 0, scale: 0.96 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: -16, opacity: 0, scale: 0.97 }}
                transition={spring}
                className="glass-strong pointer-events-auto flex min-h-12 max-w-[420px] items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-[14px] font-medium text-ink"
              >
                <span className="min-w-0 flex-1 truncate py-1.5">{toast.message}</span>
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action!.onClick()
                      setToast(null)
                    }}
                    className="min-h-10 shrink-0 rounded-full bg-accent/15 px-4 font-semibold text-accent-ink"
                  >
                    {toast.action.label}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  )
}
