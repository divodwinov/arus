import { motion } from 'framer-motion'
import { ScanBarcode } from 'iconsax-react'
import { Sheet, SheetHeader, SheetTextButton } from '../components/ui/Sheet'
import { Ico } from '../lib/icons'
import type { OcrProgress } from '../lib/ocr'

export interface ScanState {
  open: boolean
  imageUrl: string | null
  kind: 'receipt' | 'screenshot'
  progress: OcrProgress
}

export function ScanSheet({ state, onCancel }: { state: ScanState; onCancel: () => void }) {
  const { stage, progress } = state.progress
  const pct = Math.round(progress * 100)
  const label =
    stage === 'loading'
      ? progress > 0
        ? `Downloading text recognition… ${pct}%`
        : 'Preparing text recognition…'
      : `Reading ${state.kind === 'receipt' ? 'receipt' : 'screenshot'}… ${pct}%`

  return (
    <Sheet
      open={state.open}
      onClose={onCancel}
      label="Scanning"
      header={
        <SheetHeader
          left={<SheetTextButton onClick={onCancel}>Cancel</SheetTextButton>}
          title={state.kind === 'receipt' ? 'Scan receipt' : 'Read screenshot'}
        />
      }
    >
      <div className="px-5 pt-2 pb-10">
        <div className="glass relative mx-auto flex max-h-[46vh] min-h-[200px] items-center justify-center overflow-hidden rounded-[24px] p-2">
          {state.imageUrl && <img src={state.imageUrl} alt="" className="max-h-[44vh] w-auto rounded-[18px] object-contain" />}
          {/* scanning beam */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 h-16"
            style={{ background: 'linear-gradient(180deg, transparent, color-mix(in srgb, var(--accent) 30%, transparent) 70%, var(--accent) 98%, transparent)' }}
            initial={{ top: '-15%' }}
            animate={{ top: ['-15%', '100%'] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', repeatType: 'reverse' }}
          />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <span className="hero grid h-10 w-10 shrink-0 place-items-center rounded-[14px]">
            <Ico icon={ScanBarcode} size={20} color="var(--accent-ink)" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="num text-[15px] font-medium text-ink" aria-live="polite">
              {label}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-accent/15">
              <motion.div
                className="h-full rounded-full bg-accent-ink"
                animate={{ width: `${stage === 'reading' ? Math.max(6, pct) : stage === 'loading' && progress > 0 ? pct / 3 : 4}%` }}
                transition={{ ease: 'easeOut', duration: 0.3 }}
              />
            </div>
          </div>
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-ink-3">
          Everything is read on this phone — the image never leaves your device. The first scan loads the text-recognition data once (about
          8 MB).
        </p>
      </div>
    </Sheet>
  )
}
